import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import compression from "compression";
import mongoose from "mongoose";
import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import User from "./model/user.model.js";

const app = express();
app.set("trust proxy", 1);
const PORT = process.env.PORT || 9005;

// Middleware
app.use(compression());
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(cors({
    origin: true,
    credentials: true
}));

// MongoDB Connections
import { authConnection, examConnection } from "./config/db.js";

// Passport Setup
passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: `${process.env.SERVER_URL || `http://localhost:${process.env.PORT || 9005}`}/api/auth/google/callback`
}, async (accessToken, refreshToken, profile, done) => {
    try {
        const email = (profile.emails?.[0]?.value || "").toLowerCase().trim();
        if (!email) {
            return done(null, false, { message: "No email associated with this Google account." });
        }

        let user = await User.findOne({ email });

        if (!user) {
            // Auto-register user with student role if not already in database
            const randomPassword = await bcrypt.hash(Math.random().toString(36), 6);
            user = await User.create({
                name: profile.displayName || email.split("@")[0] || "Student",
                email,
                password: randomPassword,
                role: "user",
                googleId: profile.id
            });
        } else if (!user.googleId) {
            user.googleId = profile.id;
            await user.save();
        }

        return done(null, user);
    } catch (err) {
        return done(err, null);
    }
}));

// Routes
import authRoutes from "./routes/auth.routes.js";
import userRoutes from "./routes/user.routes.js";
import examRoutes from "./routes/exam.routes.js";

app.use("/api/auth", authRoutes);
app.use("/api/user", userRoutes);
app.use("/api/exam", examRoutes);

app.get("/", (req, res) => {
    res.send("SpruceExam Backend is running.");
});

app.get("/ping", (req, res) => {
    res.status(200).json({ status: "ok", serverTime: new Date().toISOString() });
});

// Global Error Handler
app.use((err, req, res, next) => {
    console.error("Unhandled Error:", err);
    res.status(500).json({ success: false, message: "Internal server error" });
});

const server = app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});

// Graceful Shutdown
let isShuttingDown = false;
const shutdown = async (signal) => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    console.log(`\n${signal} received. Shutting down gracefully...`);

    const forceExitTimer = setTimeout(() => process.exit(1), 10000);
    forceExitTimer.unref();

    server.close(async () => {
        try {
            const closeTasks = [examConnection.close(false)];
            if (authConnection !== examConnection && typeof authConnection.close === "function") {
                closeTasks.push(authConnection.close(false));
            }
            await Promise.allSettled(closeTasks);
            console.log("MongoDB connections closed.");
            clearTimeout(forceExitTimer);
            process.exit(0);
        } catch (err) {
            console.error("Error closing MongoDB connections:", err);
            clearTimeout(forceExitTimer);
            process.exit(1);
        }
    });
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("uncaughtException", (err) => {
    console.error("Uncaught Exception:", err);
    shutdown("uncaughtException");
});
process.on("unhandledRejection", (reason) => {
    console.error("Unhandled Rejection:", reason);
});
