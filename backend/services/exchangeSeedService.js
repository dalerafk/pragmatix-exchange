const OpenOrder = require("../models/OpenOrder");
const Balance = require("../models/Balance");

function formatDate(date = new Date()) {
  const pad = (value) => String(value).padStart(2, "0");

  const datePart = [
    date.getFullYear(),
    date.getMonth() + 1,
    date.getDate(),
  ].map(pad);

  const timePart = [
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
  ].map(pad);

  return `${datePart.join("/")} ${timePart.join(":")}`;
}

function makeSeedOrderId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

async function seedDemoExchangeLiquidity() {
  const existingOrdersCount = await OpenOrder.countDocuments();

  if (existingOrdersCount > 0) {
    console.log("ℹ️ Demo exchange liquidity already exists");
    return;
  }

  const marketMakerUserId = "demo-market-maker";

  await Balance.findOneAndUpdate(
    { userId: marketMakerUserId },
    {
      $setOnInsert: {
        userId: marketMakerUserId,
        ptx: 10000000,
        btc: 10,
      },
    },
    {
      upsert: true,
      new: true,
    }
  );

  const now = formatDate();

  const seedOrders = [
    {
      orderid: makeSeedOrderId("seed_buy_1"),
      ordertype: 1,
      name: 0.00000011,
      price2: 0.00000011,
      message: 2500,
      message2: 2500,
      userId: marketMakerUserId,
      timestamp: now,
    },
    {
      orderid: makeSeedOrderId("seed_buy_2"),
      ordertype: 1,
      name: 0.0000001,
      price2: 0.0000001,
      message: 12000,
      message2: 12000,
      userId: marketMakerUserId,
      timestamp: now,
    },
    {
      orderid: makeSeedOrderId("seed_buy_3"),
      ordertype: 1,
      name: 0.00000009,
      price2: 0.00000009,
      message: 85000,
      message2: 85000,
      userId: marketMakerUserId,
      timestamp: now,
    },
    {
      orderid: makeSeedOrderId("seed_sell_1"),
      ordertype: 2,
      name: 0.00000013,
      price2: 0.00000013,
      message: 4000,
      message2: 4000,
      userId: marketMakerUserId,
      timestamp: now,
    },
    {
      orderid: makeSeedOrderId("seed_sell_2"),
      ordertype: 2,
      name: 0.00000014,
      price2: 0.00000014,
      message: 22000,
      message2: 22000,
      userId: marketMakerUserId,
      timestamp: now,
    },
    {
      orderid: makeSeedOrderId("seed_sell_3"),
      ordertype: 2,
      name: 0.00000015,
      price2: 0.00000015,
      message: 65000,
      message2: 65000,
      userId: marketMakerUserId,
      timestamp: now,
    },
  ];

  await OpenOrder.insertMany(seedOrders);

  console.log("✅ Demo exchange liquidity seeded");
}

module.exports = {
  seedDemoExchangeLiquidity,
};