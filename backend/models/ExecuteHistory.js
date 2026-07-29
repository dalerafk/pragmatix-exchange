const mongoose = require("mongoose");

const ExecuteHistorySchema = new mongoose.Schema(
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

    type: {
      type: String,
      default: "1",
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("ExecuteHistory", ExecuteHistorySchema);