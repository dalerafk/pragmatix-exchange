const mongoose = require("mongoose");

const StopOrderSchema = new mongoose.Schema(
  {
    orderid: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },

    ordertype: {
      type: Number,
      required: true,
      enum: [1, 2], // 1 = stop buy, 2 = stop sell
    },

    orderType: {
      type: String,
      default: "stop",
    },

    limitPrice: {
      type: Number,
      required: true,
    },

    stopPrice: {
      type: Number,
      required: true,
    },

    amount: {
      type: Number,
      required: true,
    },

    userId: {
      type: String,
      required: true,
      index: true,
    },

    timestamp: {
      type: String,
      required: true,
    },

    status: {
      type: String,
      default: "Waiting trigger",
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("StopOrder", StopOrderSchema);