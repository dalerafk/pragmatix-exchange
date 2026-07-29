const mongoose = require("mongoose");

const ResetTokenSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  token: { type: String, required: true },
  createdAt: { type: Date, default: Date.now, index: { expires: 3600 } } // ✅ Auto-delete after 1 minute
});

// Create and export the model
const ResetToken = mongoose.model("ResetToken", ResetTokenSchema);
module.exports = ResetToken;
