const mongoose = require("mongoose");

const OpenOrderSchema = new mongoose.Schema(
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
      enum: [1, 2], // 1 = buy, 2 = sell
    },

    orderType: {
      type: String,
      enum: ["market", "limit", "stop"],
      default: "limit",
    },

    isStopOrder: {
      type: Boolean,
      default: false,
    },

    name: {
      type: Number,
      required: true, // price
    },

    price2: {
      type: Number,
      required: true, // stop/trigger or same as name for limit
    },

    message: {
      type: Number,
      required: true, // remaining amount
    },

    message2: {
      type: Number,
      required: true, // original amount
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
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("OpenOrder", OpenOrderSchema);