const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp.gmail.com",
  port: parseInt(process.env.SMTP_PORT) || 587,
  secure: process.env.SMTP_SECURE === "true",
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

const sendEmail = async ({ to, subject, html, text }) => {
  try {
    const info = await transporter.sendMail({
      from: `"${process.env.SMTP_FROM_NAME || "FlowSync"}" <${process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER}>`,
      to,
      subject,
      text,
      html,
    });
    console.log("✅ Email sent:", info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error("❌ Email error:", error);
    return { success: false, error: error.message };
  }
};

// Template email
const emailTemplates = {
  welcome: (name) => ({
    subject: "Selamat Datang di FlowSync! 🚀",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2 style="color: #6366f1;">Halo ${name}! 👋</h2>
        <p>Selamat datang di <strong>FlowSync</strong> — platform manajemen proyek terbaik untuk tim kamu.</p>
        <p>Dengan FlowSync, kamu bisa:</p>
        <ul>
          <li>📝 Membuat dan mengelola proyek dengan mudah</li>
          <li>👥 Kolaborasi dengan tim secara real-time</li>
          <li>📊 Tracking progress proyek</li>
          <li>🔔 Dapatkan notifikasi update</li>
        </ul>
        <p>Mulai buat proyek pertamamu sekarang!</p>
        <a href="${process.env.FRONTEND_URL || "https://flowsync-six-mocha.vercel.app"}" 
           style="display: inline-block; background: #6366f1; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 10px;">
          Buka Dashboard
        </a>
        <p style="color: #666; font-size: 12px; margin-top: 30px;">FlowSync Team</p>
      </div>
    `,
  }),

  passwordReset: (name, resetUrl) => ({
    subject: "Reset Password FlowSync",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2 style="color: #6366f1;">Reset Password</h2>
        <p>Halo ${name},</p>
        <p>Kamu menerima email ini karena ada permintaan reset password untuk akun FlowSync kamu.</p>
        <p>Klik tombol di bawah untuk reset password:</p>
        <a href="${resetUrl}" 
           style="display: inline-block; background: #6366f1; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 10px 0;">
          Reset Password
        </a>
        <p style="color: #666;">Link ini akan expired dalam 1 jam.</p>
        <p style="color: #666; font-size: 12px;">Jika kamu tidak meminta reset password, abaikan email ini.</p>
      </div>
    `,
  }),

  paymentSuccess: (name, plan, amount) => ({
    subject: "Pembayaran Berhasil! 🎉",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2 style="color: #22c55e;">Pembayaran Berhasil! 🎉</h2>
        <p>Halo ${name},</p>
        <p>Terima kasih telah berlangganan <strong>FlowSync ${plan}</strong>!</p>
        <div style="background: #f3f4f6; padding: 15px; border-radius: 8px; margin: 15px 0;">
          <p><strong>Plan:</strong> ${plan}</p>
          <p><strong>Amount:</strong> Rp ${amount.toLocaleString("id-ID")}</p>
          <p><strong>Status:</strong> ✅ Berhasil</p>
        </div>
        <p>Nikmati semua fitur premium sekarang!</p>
        <a href="${process.env.FRONTEND_URL || "https://flowsync-six-mocha.vercel.app"}/dashboard" 
           style="display: inline-block; background: #6366f1; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px;">
          Buka Dashboard
        </a>
      </div>
    `,
  }),

  invoice: (name, orderId, plan, amount, date) => ({
    subject: `Invoice #${orderId} - FlowSync`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2 style="color: #6366f1;">Invoice</h2>
        <div style="border: 1px solid #e5e7eb; padding: 20px; border-radius: 8px;">
          <p><strong>Invoice #:</strong> ${orderId}</p>
          <p><strong>Tanggal:</strong> ${date}</p>
          <p><strong>Customer:</strong> ${name}</p>
          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 15px 0;">
          <p><strong>Plan:</strong> ${plan}</p>
          <p><strong>Total:</strong> Rp ${amount.toLocaleString("id-ID")}</p>
          <p><strong>Status:</strong> ✅ Paid</p>
        </div>
        <p style="color: #666; font-size: 12px; margin-top: 20px;">Terima kasih telah menggunakan FlowSync!</p>
      </div>
    `,
  }),
};

module.exports = { sendEmail, emailTemplates };
