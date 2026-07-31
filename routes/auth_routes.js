const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { body, validationResult } = require("express-validator");
const { v4: uuidv4 } = require("uuid");
const User = require("../models/User");
const Payment = require("../models/Payment");
const { authMiddleware } = require("../middleware/auth");
const { sendEmail, emailTemplates } = require("../config/mailer");
const passport = require("../config/passport");
const router = express.Router();

// ============================================
// REGISTER (dengan email welcome)
// ============================================
router.post(
  "/register",
  [
    body("name").trim().isLength({ min: 2 }),
    body("email").isEmail().normalizeEmail(),
    body("password").isLength({ min: 6 }),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty())
        return res.status(400).json({ errors: errors.array() });

      const { name, email, password } = req.body;
      const existing = await User.findOne({ where: { email } });
      if (existing) return res.status(400).json({ message: "User exists" });

      const salt = await bcrypt.genSalt(10);
      const hashed = await bcrypt.hash(password, salt);
      const user = await User.create({ name, email, password: hashed });

      const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, {
        expiresIn: "7d",
      });

      // Kirim email welcome
      const welcomeEmail = emailTemplates.welcome(name);
      await sendEmail({ to: email, ...welcomeEmail });

      res.status(201).json({
        token,
        user: { id: user.id, name, email, role: user.role, plan: user.plan },
      });
    } catch (error) {
      console.error("Register error:", error);
      res.status(500).json({ message: "Server error" });
    }
  },
);

// ============================================
// LOGIN
// ============================================
router.post(
  "/login",
  [body("email").isEmail().normalizeEmail(), body("password").exists()],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty())
        return res.status(400).json({ errors: errors.array() });

      const { email, password } = req.body;
      const user = await User.findOne({ where: { email } });
      if (!user)
        return res.status(400).json({ message: "Invalid credentials" });

      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch)
        return res.status(400).json({ message: "Invalid credentials" });

      const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, {
        expiresIn: "7d",
      });
      res.json({
        token,
        user: {
          id: user.id,
          name: user.name,
          email,
          role: user.role,
          plan: user.plan,
          avatar: user.avatar,
        },
      });
    } catch (error) {
      res.status(500).json({ message: "Server error" });
    }
  },
);

// ============================================
// GET CURRENT USER
// ============================================
router.get("/me", authMiddleware, async (req, res) => {
  res.json({
    user: {
      id: req.user.id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
      plan: req.user.plan,
      avatar: req.user.avatar,
    },
  });
});

// ============================================
// FORGOT PASSWORD (kirim email reset)
// ============================================
router.post(
  "/forgot-password",
  [body("email").isEmail().normalizeEmail()],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty())
        return res.status(400).json({ errors: errors.array() });

      const { email } = req.body;
      const user = await User.findOne({ where: { email } });

      if (!user) {
        // Jangan kasih tahu kalau email tidak ada (security)
        return res.json({
          message: "If email exists, reset link has been sent",
        });
      }

      // Generate reset token (1 jam expired)
      const resetToken = jwt.sign(
        { id: user.id, type: "password-reset" },
        process.env.JWT_SECRET,
        { expiresIn: "1h" },
      );

      const resetUrl = `${process.env.FRONTEND_URL || "https://flowsync-six-mocha.vercel.app"}/reset-password?token=${resetToken}`;

      // Kirim email reset password
      const resetEmail = emailTemplates.passwordReset(user.name, resetUrl);
      await sendEmail({ to: email, ...resetEmail });

      res.json({ message: "If email exists, reset link has been sent" });
    } catch (error) {
      console.error("Forgot password error:", error);
      res.status(500).json({ message: "Server error" });
    }
  },
);

// ============================================
// RESET PASSWORD
// ============================================
router.post(
  "/reset-password",
  [body("token").exists(), body("password").isLength({ min: 6 })],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty())
        return res.status(400).json({ errors: errors.array() });

      const { token, password } = req.body;

      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (decoded.type !== "password-reset") {
        return res.status(400).json({ message: "Invalid token" });
      }

      const user = await User.findByPk(decoded.id);
      if (!user) return res.status(400).json({ message: "User not found" });

      // Hash password baru
      const salt = await bcrypt.genSalt(10);
      const hashed = await bcrypt.hash(password, salt);
      await user.update({ password: hashed });

      res.json({ message: "Password reset successful" });
    } catch (error) {
      if (error.name === "TokenExpiredError") {
        return res.status(400).json({ message: "Token expired" });
      }
      res.status(500).json({ message: "Server error" });
    }
  },
);

// ============================================
// GOOGLE OAUTH - Step 1: Redirect ke Google
// ============================================
router.get(
  "/google",
  passport.authenticate("google", {
    scope: ["profile", "email"],
    session: false,
  }),
);

// ============================================
// GOOGLE OAUTH - Step 2: Callback dari Google
// ============================================
router.get(
  "/google/callback",
  passport.authenticate("google", {
    failureRedirect: "/api/auth/google/failed",
    session: false,
  }),
  async (req, res) => {
    try {
      const { user, token } = req.user;

      // Kirim email welcome untuk user baru (cek dari createdAt)
      const isNewUser = new Date() - new Date(user.createdAt) < 60000; // < 1 menit = baru
      if (isNewUser) {
        const welcomeEmail = emailTemplates.welcome(user.name);
        await sendEmail({ to: user.email, ...welcomeEmail });
      }

      // Redirect ke frontend dengan token
      const redirectUrl = `${process.env.FRONTEND_URL || "https://flowsync-six-mocha.vercel.app"}/auth/callback?token=${token}`;
      res.redirect(redirectUrl);
    } catch (error) {
      console.error("Google callback error:", error);
      res.redirect(
        `${process.env.FRONTEND_URL || "https://flowsync-six-mocha.vercel.app"}/login?error=auth_failed`,
      );
    }
  },
);

// ============================================
// GOOGLE OAUTH - Failed
// ============================================
router.get("/google/failed", (req, res) => {
  res.status(401).json({ message: "Google authentication failed" });
});

// ============================================
// UPDATE PROFILE (tambahan)
// ============================================
router.put(
  "/profile",
  authMiddleware,
  [
    body("name").optional().trim().isLength({ min: 2 }),
    body("avatar").optional().isURL(),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty())
        return res.status(400).json({ errors: errors.array() });

      const { name, avatar } = req.body;
      const user = await User.findByPk(req.user.id);

      await user.update({
        name: name || user.name,
        avatar: avatar !== undefined ? avatar : user.avatar,
      });

      res.json({
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          plan: user.plan,
          avatar: user.avatar,
        },
      });
    } catch (error) {
      res.status(500).json({ message: "Server error" });
    }
  },
);

// ============================================
// GET PAYMENT HISTORY
// ============================================
router.get("/payments", authMiddleware, async (req, res) => {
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
