const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const UserSchema = new mongoose.Schema({
  username: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },

  // ✅ Email verification fields
  e_verified: { type: Boolean, default: false }, // Email verification status
  v_tries: { type: Number, default: 0 }, // Verification attempts
  last_v_try: { type: Date, default: null }, // Timestamp of last verification attempt

  // ✅ Password reset fields
  reset_attempts: { type: Number, default: 0 }, // Reset attempts in last 24h
  last_reset_attempt: { type: Date, default: null }, // Last reset request timestamp

  // ✅ Account status
  status: { type: Boolean, default: true }, // Active/inactive account
});

// 🔹 Hash password before saving to DB
UserSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

const User = mongoose.model("User", UserSchema);
module.exports = User;
