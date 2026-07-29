const express = require("express");
const router = express.Router();

const ChartHistory = require("../models/ChartHistory");

const intervals = {
  "1m": 60_000,
  "5m": 300_000,
  "15m": 900_000,
  "30m": 1_800_000,
  "1h": 3_600_000,
  "6h": 21_600_000,
  "12h": 43_200_000,
  "1d": 86_400_000,
};

router.get("/chartdata/:version", async (req, res) => {
  try {
    const intervalDuration = intervals[req.params.version];

    if (!intervalDuration) {
      return res.status(400).json({
        ok: false,
        message: "Unsupported chart interval.",
      });
    }

    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

    const chartEntries = await ChartHistory.find({
      timestamp: { $gte: sevenDaysAgo },
    }).sort({ timestamp: 1 });

    const tradeHistory = chartEntries.map((entry) => ({
      timestamp: Number(entry.timestamp),
      price: Number(entry.price),
    }));

    const candlesticks = [];

    if (tradeHistory.length > 0) {
      let currentCandlestick = null;

      tradeHistory.forEach((trade) => {
        const { timestamp, price } = trade;

        const openTimestamp = timestamp - (timestamp % intervalDuration);
        const closeTimestamp = openTimestamp + intervalDuration - 1000;

        if (!currentCandlestick || timestamp > currentCandlestick.closeTimestamp) {
          if (currentCandlestick) {
            candlesticks.push({
              time: Math.floor(currentCandlestick.openTimestamp / 1000),
              open: currentCandlestick.open,
              high: currentCandlestick.high,
              low: currentCandlestick.low,
              close: currentCandlestick.close,
            });
          }

          currentCandlestick = {
            open: price,
            high: price,
            low: price,
            close: price,
            openTimestamp,
            closeTimestamp,
          };

          return;
        }

        currentCandlestick.high = Math.max(currentCandlestick.high, price);
        currentCandlestick.low = Math.min(currentCandlestick.low, price);
        currentCandlestick.close = price;
      });

      if (currentCandlestick) {
        candlesticks.push({
          time: Math.floor(currentCandlestick.openTimestamp / 1000),
          open: currentCandlestick.open,
          high: currentCandlestick.high,
          low: currentCandlestick.low,
          close: currentCandlestick.close,
        });
      }
    }

    return res.json({
      ok: true,
      interval: req.params.version,
      candles: candlesticks,
    });
  } catch (error) {
    console.error("Chart data error:", error);

    return res.status(500).json({
      ok: false,
      message: "Error retrieving chart data.",
    });
  }
});

module.exports = router;