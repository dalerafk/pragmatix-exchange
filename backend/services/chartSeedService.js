const ChartHistory = require("../models/ChartHistory");

function randomBetween(min, max) {
  return Math.random() * (max - min) + min;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

async function seedDemoChartHistory() {
  const existingCount = await ChartHistory.countDocuments();

  if (existingCount > 0) {
    console.log("ℹ️ Demo chart history already exists");
    return;
  }

  const now = Date.now();

  // 2 days of demo chart points
  const hoursBack = 48;

  // One point every 2 minutes
  const stepMs = 2 * 60 * 1000;

  const startTimestamp = now - hoursBack * 60 * 60 * 1000;

  let price = 0.00000012;

  const minPrice = 0.00000008;
  const maxPrice = 0.00000018;

  const entries = [];

  for (
    let timestamp = startTimestamp;
    timestamp <= now;
    timestamp += stepMs
  ) {
    // soft wave + random walk
    const wave =
      Math.sin((timestamp - startTimestamp) / (1000 * 60 * 60 * 5)) *
      0.000000008;

    const noise = randomBetween(-0.000000004, 0.000000004);

    price = clamp(price + noise + wave * 0.08, minPrice, maxPrice);

    entries.push({
      timestamp,
      price: Number(price.toFixed(8)),
    });
  }

  await ChartHistory.insertMany(entries);

  console.log(`✅ Demo chart history seeded: ${entries.length} points`);
}

module.exports = {
  seedDemoChartHistory,
};

if (require.main === module) {
  const path = require("path");
  const mongoose = require("mongoose");

  require("dotenv").config({
    path: path.resolve(__dirname, "../.env"),
  });

  async function run() {
    if (!process.env.MONGO_URI) {
      throw new Error("MONGO_URI is not defined in backend/.env");
    }

    try {
      await mongoose.connect(process.env.MONGO_URI);
      console.log(`✅ Connected to MongoDB database: ${mongoose.connection.name}`);

      await seedDemoChartHistory();
    } finally {
      await mongoose.disconnect();
    }
  }

  run().catch((error) => {
    console.error("❌ Chart history seed failed:", error.message);
    process.exitCode = 1;
  });
}
