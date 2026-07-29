const mongoose = require("mongoose");

const VerificationTokenSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  token: { type: String, required: true },
  createdAt: { type: Date, default: Date.now, index: { expires: 86400 } }, // ✅ Auto-delete after 24h
});

// Create and export the model
const VerificationToken = mongoose.model("VerificationToken", VerificationTokenSchema);
module.exports = VerificationToken;
