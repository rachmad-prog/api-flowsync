const express = require("express");
const { body, validationResult } = require("express-validator");
const { v4: uuidv4 } = require("uuid");
const { snap, coreApi } = require("../config/midtrans");
const { sendEmail, emailTemplates } = require("../config/mailer");
const { authMiddleware } = require("../middleware/auth");
const User = require("../models/User");
const Payment = require("../models/Payment");
const router = express.Router();

// ============================================
// HARGA PLAN
// ============================================
const PLAN_PRICES = {
  starter: 0,
  pro: 99000, // Rp 99.000
  enterprise: 299000, // Rp 299.000
};

// ============================================
// CREATE PAYMENT (generate Snap token)
// ============================================
router.post(
  "/create",
  authMiddleware,
  [body("plan").isIn(["pro", "enterprise"])],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty())
        return res.status(400).json({ errors: errors.array() });

      const { plan } = req.body;
      const user = await User.findByPk(req.user.id);

      if (!user) return res.status(404).json({ message: "User not found" });
      if (user.plan === plan)
        return res
          .status(400)
          .json({ message: "Already subscribed to this plan" });

      const amount = PLAN_PRICES[plan];
      const orderId = `FLOW-${uuidv4()}`;

      // Simpan payment record
      const payment = await Payment.create({
        orderId,
        userId: user.id,
        plan,
        amount,
        status: "pending",
      });

      // Parameter untuk Midtrans Snap
      const parameter = {
        transaction_details: {
          order_id: orderId,
          gross_amount: amount,
        },
        customer_details: {
          first_name: user.name,
          email: user.email,
        },
        item_details: [
          {
            id: plan,
            price: amount,
            quantity: 1,
            name: `FlowSync ${plan.charAt(0).toUpperCase() + plan.slice(1)} Plan`,
          },
        ],
        callbacks: {
          finish: `${process.env.FRONTEND_URL || "https://flowsync-six-mocha.vercel.app"}/payment/success`,
          error: `${process.env.FRONTEND_URL || "https://flowsync-six-mocha.vercel.app"}/payment/failed`,
          pending: `${process.env.FRONTEND_URL || "https://flowsync-six-mocha.vercel.app"}/payment/pending`,
        },
      };

      // Generate Snap token
      const transaction = await snap.createTransaction(parameter);

      // Update payment dengan snap token
      await payment.update({
        snapToken: transaction.token,
        snapRedirectUrl: transaction.redirect_url,
      });

      res.json({
        token: transaction.token,
        redirectUrl: transaction.redirect_url,
        orderId,
      });
    } catch (error) {
      console.error("Create payment error:", error);
      res
        .status(500)
        .json({ message: "Failed to create payment", error: error.message });
    }
  },
);

// ============================================
// CHECK PAYMENT STATUS
// ============================================
router.get("/status/:orderId", authMiddleware, async (req, res) => {
  try {
    const { orderId } = req.params;
    const payment = await Payment.findOne({
      where: { orderId, userId: req.user.id },
    });

    if (!payment) return res.status(404).json({ message: "Payment not found" });

    // Cek status dari Midtrans (opsional, untuk update real-time)
    let midtransStatus = null;
    try {
      midtransStatus = await coreApi.transaction.status(orderId);
    } catch (e) {
      // Midtrans belum punya record (masih pending)
    }

    res.json({
      payment,
      midtransStatus,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
});

// ============================================
// WEBHOOK / NOTIFICATION HANDLER (Midtrans)
// ============================================
router.post("/notification", async (req, res) => {
  try {
    const notification = req.body;

    // Verifikasi signature (security)
    // Midtrans mengirim signature_key untuk verifikasi
    const crypto = require("crypto");
    const { order_id, status_code, gross_amount, signature_key } = notification;

    const hash = crypto
      .createHash("sha512")
      .update(
        `${order_id}${status_code}${gross_amount}${process.env.MIDTRANS_SERVER_KEY}`,
      )
      .digest("hex");

    if (hash !== signature_key) {
      return res.status(403).json({ message: "Invalid signature" });
    }

    const payment = await Payment.findOne({ where: { orderId: order_id } });
    if (!payment) return res.status(404).json({ message: "Payment not found" });

    const user = await User.findByPk(payment.userId);

    // Map Midtrans status ke status kita
    const transactionStatus = notification.transaction_status;
    const fraudStatus = notification.fraud_status;

    let newStatus = "pending";
    if (transactionStatus === "capture" || transactionStatus === "settlement") {
      newStatus = "success";
    } else if (
      transactionStatus === "deny" ||
      transactionStatus === "cancel" ||
      transactionStatus === "expire"
    ) {
      newStatus = transactionStatus === "expire" ? "expired" : "cancelled";
    } else if (transactionStatus === "pending") {
      newStatus = "pending";
    }

    // Update payment record
    await payment.update({
      status: newStatus,
      paymentType: notification.payment_type,
      transactionId: notification.transaction_id,
      transactionTime: notification.transaction_time,
      settlementTime: notification.settlement_time,
      fraudStatus: fraudStatus,
    });

    // Jika pembayaran sukses, update plan user & kirim email
    if (newStatus === "success") {
      await user.update({ plan: payment.plan });

      // Kirim email konfirmasi pembayaran
      const successEmail = emailTemplates.paymentSuccess(
        user.name,
        payment.plan,
        payment.amount,
      );
      await sendEmail({ to: user.email, ...successEmail });

      // Kirim invoice
      const invoiceEmail = emailTemplates.invoice(
        user.name,
        payment.orderId,
        payment.plan,
        payment.amount,
        new Date().toLocaleDateString("id-ID"),
      );
      await sendEmail({ to: user.email, ...invoiceEmail });
    }

    // Respon ke Midtrans (harus 200)
    res.status(200).json({ message: "OK" });
  } catch (error) {
    console.error("Webhook error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// ============================================
// GET ALL PAYMENTS (admin only - contoh)
// ============================================
router.get("/history", authMiddleware, async (req, res) => {
  try {
    const payments = await Payment.findAll({
      where: { userId: req.user.id },
      order: [["createdAt", "DESC"]],
    });
    res.json(payments);
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
