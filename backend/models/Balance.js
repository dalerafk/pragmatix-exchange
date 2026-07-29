const mongoose = require("mongoose");

const BalanceSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },

    ptx: {
      type: Number,
      default: 100000,
      min: 0,
    },

    btc: {
      type: Number,
      default: 0.5,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Balance", BalanceSchema);