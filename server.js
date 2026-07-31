const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const session = require("express-session");
const passport = require("./config/passport");
const { connectDB } = require("./config/db");

dotenv.config();

const authRoutes = require("./routes/auth");
const projectRoutes = require("./routes/projects");
const taskRoutes = require("./routes/tasks");
const paymentRoutes = require("./routes/payments");

const User = require("./models/User");
const Project = require("./models/Project");
const Task = require("./models/Task");
const Payment = require("./models/Payment");

// ============================================
// RELATIONSHIPS
// ============================================
User.hasMany(Project, { foreignKey: "userId", as: "projects" });
Project.belongsTo(User, { foreignKey: "userId", as: "user" });
Project.hasMany(Task, { foreignKey: "projectId", as: "tasks" });
Task.belongsTo(Project, { foreignKey: "projectId", as: "project" });
User.hasMany(Task, { foreignKey: "assigneeId", as: "assignedTasks" });
Task.belongsTo(User, { foreignKey: "assigneeId", as: "assignee" });
User.hasMany(Payment, { foreignKey: "userId", as: "payments" });
Payment.belongsTo(User, { foreignKey: "userId", as: "user" });

const app = express();

// ============================================
// MIDDLEWARE
// ============================================
app.use(
  cors({
    origin: process.env.FRONTEND_URL || "https://flowsync-six-mocha.vercel.app",
    credentials: true,
  }),
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Session untuk Passport Google OAuth
app.use(
  session({
    secret: process.env.SESSION_SECRET || "default_session_secret",
    resave: false,
    saveUninitialized: false,
    cookie: { secure: process.env.NODE_ENV === "production" },
  }),
);

// Initialize Passport
app.use(passport.initialize());
app.use(passport.session());

// Logging di development
if (process.env.NODE_ENV === "development") {
  app.use((req, res, next) => {
    console.log(`${req.method} ${req.path}`);
    next();
  });
}

// ============================================
// ROUTES
// ============================================
app.use("/api/auth", authRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/payments", paymentRoutes);

// ============================================
// HEALTH CHECK
// ============================================
app.get("/api/health", (req, res) => {
  res.json({
    status: "OK",
    message: "FlowSync API running",
    timestamp: new Date().toISOString(),
    features: ["auth", "google-oauth", "nodemailer", "midtrans"],
  });
});

// ============================================
// ERROR HANDLING
// ============================================
app.use((req, res) => res.status(404).json({ message: "Route not found" }));
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: "Server error" });
});

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();
    app.listen(PORT, () => {
      console.log(`\n🚀 Server running on port ${PORT}`);
      console.log(`📡 API: https://flowsync-six-mocha.vercel.app:${PORT}/api`);
      console.log(
        `🔐 Auth: https://flowsync-six-mocha.vercel.app:${PORT}/api/auth`,
      );
      console.log(
        `💳 Payments: https://flowsync-six-mocha.vercel.app:${PORT}/api/payments`,
      );
      console.log(`📧 Nodemailer: Ready`);
      console.log(`🔑 Google OAuth: Ready\n`);
    });
  } catch (error) {
    console.error("Failed to start:", error);
    process.exit(1);
  }
};

if (process.env.VERCEL) {
  // Running as a Vercel serverless function: don't call app.listen(),
  // Vercel's Node runtime handles the HTTP server itself and just needs
  // the Express app exported below. We still need the DB connected,
  // so we kick it off here and let requests await pool readiness lazily
  // inside connectDB() (idempotent on warm invocations).
  connectDB().catch((error) => {
    console.error("Failed to connect DB on Vercel cold start:", error);
  });
} else {
  // Local / traditional Node hosting: run a real long-lived server.
  startServer();
}

module.exports = app;
