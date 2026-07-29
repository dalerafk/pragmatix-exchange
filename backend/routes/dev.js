const express = require("express");
const router = express.Router();

const OpenOrder = require("../models/OpenOrder");
const TradeHistory = require("../models/TradeHistory");
const ExecuteHistory = require("../models/ExecuteHistory");
const ChartHistory = require("../models/ChartHistory");
const Balance = require("../models/Balance");
const { seedDemoExchangeLiquidity } = require("../services/exchangeSeedService");
const StopOrder = require("../models/StopOrder");


router.post("/reset-exchange", async (req, res) => {
  try {
    if (process.env.NODE_ENV === "production") {
      return res.status(403).json({
        ok: false,
        message: "Reset is disabled in production.",
      });
    }

    await Promise.all([
      OpenOrder.deleteMany({}),
      StopOrder.deleteMany({}),
      TradeHistory.deleteMany({}),
      ExecuteHistory.deleteMany({}),
      ChartHistory.deleteMany({}),
      Balance.deleteMany({}),
    ]);

    await seedDemoExchangeLiquidity();
    //await seedDemoChartHistory();

    return res.json({
      ok: true,
      message: "Demo exchange reset successfully.",
    });
  } catch (error) {
    console.error("Reset exchange error:", error);

    return res.status(500).json({
      ok: false,
      message: "Failed to reset demo exchange.",
    });
  }
});

module.exports = router;