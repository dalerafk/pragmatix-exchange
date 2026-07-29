const express = require("express");
const router = express.Router();
const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const VerificationToken = require("../models/VerificationToken");
const crypto = require("crypto");
const nodemailer = require("nodemailer");
const authMiddleware = require("../middleware/authMiddleware"); 
const resetVTries = require("../middleware/resetVTries");
const ResetToken = require("../models/ResetToken");
require("dotenv").config();

// Nodemailer Config (Use Your Email Service)
const transporter = nodemailer.createTransport({
  service: "gmail", // Change if using another provider
  auth: {
    user: process.env.EMAIL_USER, // Your email
    pass: process.env.EMAIL_PASS, // Your email password or app password
  },
});

// ✅ Register Route
router.post("/register", async (req, res) => {
  const { username, email, password } = req.body;

  // ✅ Validation
  const usernameRegex = /^[a-zA-Z0-9 ]+$/;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!usernameRegex.test(username)) {
    return res.status(400).json({ msg: "Name can only contain letters and numbers" });
  }

  if (!emailRegex.test(email)) {
    return res.status(400).json({ msg: "Enter valid email" });
  }

  if (password.length < 8) {
    return res.status(400).json({ msg: "Password must be at least 8 characters long" });
  }

  try {
    // ✅ Check if user already exists
    let user = await User.findOne({ email });
    if (user) return res.status(400).json({ msg: "Email is already taken" });

    // ✅ Create new user (Initially unverified)
    user = new User({ username, email, password, e_verified: false });
    await user.save();

    // ✅ Generate a verification token
    const verificationToken = crypto.randomBytes(32).toString("hex");

    // ✅ Save token in the database with 24-hour expiration
    await new VerificationToken({
      user: user._id,
      token: verificationToken,
    }).save();

    // ✅ Send verification email
    const verificationLink = `http://localhost:3001/api/auth/verify-email/${verificationToken}`;
    
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: user.email,
      subject: "Verify Your Email",
      html: `
        <h1>Email Verification</h1>
        <p>Click the link below to verify your email:</p>
        <a href="${verificationLink}">Verify Email</a>
        <p>This link will expire in 24 hours.</p>
      `,
    });

    // ✅ Auto-login: Generate JWT token (User can log in but will be prompted for verification)
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "24h" });

    res.status(201).json({
      msg: "User registered successfully. Check your email to verify your account.",
      token,
      user: { id: user._id, 
              username: user.username, 
              email: user.email, 
              e_verified: user.e_verified,
            },
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ msg: "Server error" });
  }
});

// ✅ Verify Email Link Route
router.get("/verify-email/:token", async (req, res) => {
  try {
    const { token } = req.params;

    // Find the verification token
    const verificationToken = await VerificationToken.findOne({ token });

    if (!verificationToken) {
      return res.status(400).json({ success: false, message: "Invalid or expired link" });
    }

    // ✅ 24-hour expiration check
    const twentyFourHours = 24 * 60 * 60 * 1000; // 24 hours in milliseconds
    const tokenAge = Date.now() - verificationToken.createdAt.getTime();

    if (tokenAge > twentyFourHours) {
      // ❌ Expired token: Delete ALL verification tokens for this user
      await VerificationToken.deleteMany({ user: verificationToken.user });
      return res.status(400).json({ success: false, message: "Verification link has expired. Please request a new one." });
    }

    // Find user and update verification status
    const user = await User.findById(verificationToken.user);
    if (!user) {
      return res.status(400).json({ success: false, message: "User not found" });
    }

    if (user.e_verified) {
      // ✅ Cleanup just in case multiple tokens exist
      await VerificationToken.deleteMany({ user: user._id });
      return res.json({ success: true, message: "Email already verified!" });
    }

    // ✅ Update verification status
    user.e_verified = true;
    await user.save();

    // ✅ Delete ALL verification tokens for this user (cleanup)
    await VerificationToken.deleteMany({ user: user._id });

    return res.json({ success: true, message: "Email verified successfully!" });
  } catch (error) {
    console.error("Verification error:", error);
    return res.status(500).json({ success: false, message: "Server error. Please try again later." });
  }
});

// ✅ Resend Verification Email
router.post("/resend-verification", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ msg: "User not found" });

    // ✅ If already verified, stop here
    if (user.e_verified) {
      return res.status(400).json({ msg: "Email is already verified" });
    }

    const now = new Date();
    const lastTry = user.last_v_try ? new Date(user.last_v_try) : null;
    const timeDiff = lastTry ? (now - lastTry) / (1000 * 60 * 60) : null; // Difference in hours

    // ✅ Reset attempts if 24 hours have passed
    if (timeDiff !== null && timeDiff >= 24) {
      user.v_tries = 0;
    }

    // ✅ Check if the user has exceeded 5 attempts within 24 hours
    if (user.v_tries >= 5) {
      return res.status(429).json({ msg: "Too many requests. Please try again later." });
    }

    // ✅ Enforce 60-second cooldown
    if (user.last_v_try) {
      const secondsSinceLastTry = (now - lastTry) / 1000;
      if (secondsSinceLastTry < 60) {
        return res.status(429).json({ msg: `Please wait ${60 - Math.floor(secondsSinceLastTry)} seconds before retrying.` });
      }
    }

    // ✅ Generate new verification token
    const verificationToken = crypto.randomBytes(32).toString("hex");

    await VerificationToken.findOneAndUpdate(
      { user: user._id },
      { token: verificationToken },
      { upsert: true, new: true }
    );

    // ✅ Send email 
    const verificationLink = `http://localhost:3001/api/auth/verify-email/${verificationToken}`;
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: user.email,
      subject: "Verify Your Email",
      html: `
        <h1>Email Verification</h1>
        <p>Click the link below to verify your email:</p>
        <a href="${verificationLink}">Verify Email</a>
        <p>This link will expire in 24 hours.</p>
      `,
    });

    // ✅ Update user's v_tries & timestamp
    user.v_tries += 1;
    user.last_v_try = now;
    await user.save();

    res.json({ msg: "Verification email sent successfully ✨" });
  } catch (error) {
    console.error("Resend verification error:", error);
    res.status(500).json({ msg: "Server error" });
  }
});

// Login Route
router.post("/login", async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ msg: "User not found" });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ msg: "Email or password is incorrect" });

    // ✅ Generate JWT token
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "24h" });

    res.json({
      token,
      user: { id: user._id, 
              username: user.username, 
              email: user.email,
              e_verified: user.e_verified,
            },
    });
  } catch (error) {
    res.status(500).json({ msg: "Server error" });
  }
});

router.get("/user/:id", authMiddleware, async (req, res) => {
  try {
    // ✅ Ensure the logged-in user can only access their own data
    if (req.user.id !== req.params.id) {
      return res.status(403).json({ msg: "Unauthorized access" });
    }

    const user = await User.findById(req.params.id).select("-password");
    if (!user) return res.status(404).json({ msg: "User not found" });

    res.json({
      email: user.email,
      e_verified: user.e_verified,
      v_tries: user.v_tries,
      last_v_try: user.last_v_try, 
    });
  } catch (error) {
    console.error("Error fetching user:", error);
    res.status(500).json({ msg: "Server error" });
  }
});

// ✅ Forgot Password Route (Step 1: Generate & Send Reset Link)
router.post("/forgot-password", async (req, res) => {
  const { email } = req.body;

  try {
    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ msg: "User not found" });

    // ✅ Check reset attempt limit
    const now = Date.now();
    const lastReset = user.last_reset_attempt || 0;
    let resetAttempts = user.reset_attempts || 0;

    if (now - lastReset >= 24 * 60 * 60 * 1000) {
      // ✅ Reset count if 24h passed
      resetAttempts = 0;
    }

    if (resetAttempts >= 5) {
      return res.status(429).json({ msg: "Too many reset attempts. Try again in 24 hours." });
    }

    // ✅ Generate reset token
    const resetToken = crypto.randomBytes(32).toString("hex");
    await ResetToken.findOneAndUpdate(
      { user: user._id },
      { token: resetToken, expiresAt: now + 3600000 }, // Expires in 1 hour
      { upsert: true, new: true }
    );

    // ✅ Send email
    const resetLink = `http://localhost:3001/reset-password/${resetToken}`;
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: user.email,
      subject: "Password Reset Request",
      html: `<h1>Reset Your Password</h1><p>Click the link below:</p><a href="${resetLink}">Reset Password</a>
      <p>This link expires in 1 hour.</p>`,
    });

    // ✅ Update attempt count & timestamp
    user.reset_attempts = resetAttempts + 1;
    user.last_reset_attempt = now;
    await user.save();

    res.json({ msg: "Password reset link sent. Check your email! ✨" });
  } catch (error) {
    console.error("Forgot password error:", error);
    res.status(500).json({ msg: "Server error" });
  }
});

// ✅ Forgot Password Route (Step 2: Check token & Create a new password)
router.post("/reset-password/:token", async (req, res) => {
  const { token } = req.params;
  const { newPassword } = req.body;

  try {
    if (!newPassword || newPassword.length < 8) {
      return res.status(400).json({ msg: "Password must be at least 8 characters" });
    }

    // ✅ Check if token exists (expired tokens are auto-deleted)
    const resetToken = await ResetToken.findOne({ token });
    if (!resetToken) {
      return res.status(400).json({ msg: "Invalid or expired reset link" });
    }

    // ✅ Check if 1 hour has passed since token creation
    const oneHour = 60 * 60 * 1000; // 1 hour in milliseconds
    const tokenAge = Date.now() - resetToken.createdAt.getTime();

    if (tokenAge > oneHour) {
      // ❌ Expired token: Delete all reset tokens for this user
      await ResetToken.deleteMany({ user: resetToken.user });
      return res.status(400).json({ msg: "Reset link has expired." });
    }

    // ✅ Find user linked to the token
    const user = await User.findById(resetToken.user);
    if (!user) {
      return res.status(404).json({ msg: "User not found" });
    }

    // ✅ Save the new password (MongoDB will hash it automatically)
    user.password = newPassword;
    await user.save();

    // ✅ Delete all reset tokens for this user (cleanup)
    await ResetToken.deleteMany({ user: user._id });

    res.json({ msg: "Password reset successful. You can now log in!" });
  } catch (error) {
    console.error("Reset password error:", error);
    res.status(500).json({ msg: "Server error" });
  }
});




module.exports = router;
