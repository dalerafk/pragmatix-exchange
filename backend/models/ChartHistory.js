const mongoose = require("mongoose");

const ChartHistorySchema = new mongoose.Schema(
  {
    timestamp: {
      type: Number,
      required: true,
    },

    price: {
      type: Number,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("ChartHistory", ChartHistorySchema);