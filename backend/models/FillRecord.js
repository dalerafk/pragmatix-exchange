const mongoose = require("mongoose");

const FillRecordSchema = new mongoose.Schema(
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
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("FillRecord", FillRecordSchema);