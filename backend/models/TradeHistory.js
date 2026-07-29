const mongoose = require("mongoose");

const TradeHistorySchema = new mongoose.Schema(
  {
    fillid: {
      type: String,
      required: true,
      index: true,
    },

    price: {
      type: Number,
      required: true,
    },

    size: {
      type: Number,
      required: true,
    },

    maker_id: {
      type: String,
      required: true,
    },

    taker_id: {
      type: String,
      required: true,
    },

    date: {
      type: String,
      required: true,
    },

    color: {
      type: String,
      default: "green",
    },

    type: {
      type: String,
      default: "1",
    },

    orderType: {
      type: String,
      enum: ["market", "limit", "stop"],
      default: "limit",
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("TradeHistory", TradeHistorySchema);