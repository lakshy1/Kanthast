// server.js
import "./config/env.js";
import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import fileUpload from "express-fileupload";
import dotenv from "dotenv";

import mongoose from "mongoose";
import { connectDB } from "./config/database.js";
import { cloudinaryConnect } from "./config/cloudinary.js";

// Route imports
import userRoutes from "./routes/User.js";
import profileRoutes from "./routes/Profile.js";
import paymentRoutes from "./routes/Payments.js";
import playbackRoutes from "./routes/Playback.js";
import playbackAdminRoutes from "./routes/PlaybackAdmin.js";
import courseRoutes from "./routes/Course.js";
import chatRoutes from "./routes/Chat.js";
import medicineUsmleRoutes from "./routes/MedicineUSMLE.js";
import contactRoutes from "./routes/Contact.js";

dotenv.config();

const app = express();
// Behind Vercel/Render proxies: use the real protocol and client IP.
app.set("trust proxy", 1);
const PORT = process.env.PORT || 4010;

// Database connection: start early, and make every request wait for it.
connectDB().catch(() => {});
app.disable("x-powered-by");

// Middlewares
app.use(
  express.json({
    limit: "15mb",
    // Razorpay signs the exact bytes it sends, so keep them for that one route.
    verify: (req, _res, buf) => {
      if (req.originalUrl.startsWith("/api/v1/payments/webhook")) req.rawBody = buf;
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: "15mb" }));
app.use(cookieParser());
// Express 5 leaves req.body undefined when no body is sent; controllers destructure it.
app.use((req, _res, next) => {
  req.body ??= {};
  next();
});


const allowedOrigins = [
  process.env.CLIENT_URL,
  process.env.FRONTEND_URL,
  ...(process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(",").map((origin) => origin.trim())
    : []),
  "http://localhost:5170",
  "http://localhost:5173",
  // The Android and iOS apps. Sign-in is a token sent in a header, never a cookie.
  "https://localhost",
  "capacitor://localhost",
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);
app.use(
  fileUpload({
    useTempFiles: true,
    tempFileDir: "/tmp/",
    limits: { fileSize: 10 * 1024 * 1024 },
    abortOnLimit: true,
  })
);

// Cloudinary connection
cloudinaryConnect();

app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch {
    res.status(503).json({ success: false, message: "Database unavailable" });
  }
});

// Routes
app.use("/api/v1/auth", userRoutes);
app.use("/api/v1/profile", profileRoutes);
app.use("/api/v1/payments", paymentRoutes);
app.use("/api/v1/playback", playbackRoutes);
app.use("/api/v1/admin/playback", playbackAdminRoutes);
app.use("/api/v1/courses", courseRoutes);
app.use("/api/v1/chat", chatRoutes);
app.use("/api/v1/medicine-usmle", medicineUsmleRoutes);
app.use("/api/v1/contact", contactRoutes);

// Health check — DB ping included, used by Render and frontend
app.get(["/health", "/api/v1/health"], async (req, res) => {
  const dbState = mongoose.connection.readyState; // 1 = connected
  if (dbState !== 1) {
    return res.status(503).json({ status: "error", db: "disconnected" });
  }
  try {
    await mongoose.connection.db.admin().ping();
    res.status(200).json({ status: "ok", db: "connected" });
  } catch {
    res.status(503).json({ status: "error", db: "unreachable" });
  }
});

// Default route
app.get("/", (req, res) => {
  res.send("🚀 Server is running successfully!");
});

// Unknown API paths and any error that escapes a route answer in JSON, never an HTML page with a stack.
app.use((req, res) => {
  res.status(404).json({ success: false, message: "Not found" });
});
app.use((err, req, res, _next) => {
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error(`${req.method} ${req.originalUrl}`, err);
  const message =
    err.type === "entity.parse.failed" ? "The request body is not valid JSON."
    : err.type === "entity.too.large" ? "The request is too large."
    : status < 500 && err.expose ? err.message
    : "Something went wrong. Please try again.";
  res.status(status).json({ success: false, message });
});

// Start server. On Vercel the platform runs the exported app instead.
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`✅ Server running on port ${PORT}`);
  });
}

export default app;
