const OpenOrder = require("../models/OpenOrder");
const TradeHistory = require("../models/TradeHistory");
const ExecuteHistory = require("../models/ExecuteHistory");
const ChartHistory = require("../models/ChartHistory");
const StopOrder = require("../models/StopOrder");
const {
  getOrCreateBalance,
  updateBalance,
  incrementBalance,
} = require("../services/balanceService");

function makeId(length = 30) {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";

  for (let i = 0; i < length; i += 1) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }

  return result;
}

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

  return `${datePart.join("/") } ${timePart.join(":")}`;
}

function getMinuteTimestamp(date = new Date()) {
  const minuteStart = new Date(date);

  minuteStart.setSeconds(0);
  minuteStart.setMilliseconds(0);

  return Math.floor(minuteStart.getTime() / 1000);
}

async function emitCurrentCandle(io) {
  const now = new Date();

  const minuteStart = new Date(now);
  minuteStart.setSeconds(0);
  minuteStart.setMilliseconds(0);

  const minuteEnd = new Date(minuteStart);
  minuteEnd.setSeconds(59);
  minuteEnd.setMilliseconds(999);

  const trades = await TradeHistory.find({
    createdAt: {
      $gte: minuteStart,
      $lte: minuteEnd,
    },
    type: "1",
  }).sort({ createdAt: 1 });

  if (!trades.length) {
    const lastTrade = await TradeHistory.findOne({ type: "1" }).sort({
      createdAt: -1,
    });

    if (!lastTrade) return;

    const price = Number(lastTrade.price);

    io.emit("KLINE", {
      time: getMinuteTimestamp(now),
      open: price,
      high: price,
      low: price,
      close: price,
    });

    return;
  }

  const prices = trades.map((trade) => Number(trade.price));

  io.emit("KLINE", {
    time: getMinuteTimestamp(now),
    open: prices[0],
    high: Math.max(...prices),
    low: Math.min(...prices),
    close: prices[prices.length - 1],
  });
}

async function emitUserBalance(io, userId) {
  const balance = await getOrCreateBalance(userId);

  io.emit(`outputbalance${userId}`, balance.btc);
  io.emit(`outputbalance2${userId}`, balance.ptx);
}

async function emitOpenOrders(socket) {
  const buyOrders = await OpenOrder.find({ ordertype: 1 })
    .sort({ createdAt: 1 })
    .limit(100);
  const sellOrders = await OpenOrder.find({ ordertype: 2 })
    .sort({ createdAt: 1 })
    .limit(100);

  socket.emit("output", buyOrders);
  socket.emit("output2", sellOrders);
}

async function emitTradeHistory(socket) {
  const trades = await TradeHistory.find({ type: "1" })
    .sort({ createdAt: -1 })
    .limit(100);

  socket.emit("outputorderhistory", trades);
}

async function emitUserOrders(socket, userId) {
  const openOrders = await OpenOrder.find({ userId }).sort({ createdAt: -1 });
  const stopOrders = await StopOrder.find({ userId }).sort({ createdAt: -1 });

  const formattedStopOrders = stopOrders.map((order) => ({
    orderid: order.orderid,
    ordertype: order.ordertype,
    name: order.limitPrice,
    price2: order.stopPrice,
    message: order.amount,
    message2: order.amount,
    userId: order.userId,
    timestamp: order.timestamp,
    status: order.status || "Waiting trigger",
    isStopOrder: true,
    orderType: "stop",
  }));

  const filledOrders = await TradeHistory.find({
    $or: [{ maker_id: userId }, { taker_id: userId }],
  }).sort({ createdAt: -1 });

  socket.emit(`output-oo${userId}`, [...formattedStopOrders, ...openOrders]);
  socket.emit(`output-fo${userId}`, filledOrders);
}

async function showSpread(io) {
  const bestBuy = await OpenOrder.findOne({ ordertype: 1 }).sort({ name: -1 });
  const bestSell = await OpenOrder.findOne({ ordertype: 2 }).sort({ name: 1 });

  if (!bestBuy || !bestSell) {
    io.emit("showSpr", "—");
    return;
  }

  const spread = Number(bestSell.name) - Number(bestBuy.name);
  io.emit("showSpr", spread.toFixed(8));
}

async function emitLastTradePrice(io) {
  const lastTrade = await TradeHistory.findOne({ type: "1" }).sort({
    createdAt: -1,
  });

  if (lastTrade) {
    io.emit("outputMP", lastTrade.price);
  }
}

async function createTrade(
  io,
  buyOrder,
  sellOrder,
  sizeToFill,
  priceToExecute,
  orderType = "limit"
) {
  const buyerId = buyOrder.userId;
  const sellerId = sellOrder.userId;

  const lastTrade = await TradeHistory.findOne({ type: "1" }).sort({
    createdAt: -1,
  });

  let color = "green";

  if (lastTrade) {
    if (priceToExecute < Number(lastTrade.price)) color = "red";
    if (priceToExecute === Number(lastTrade.price)) color = "black";
  }

  const date = formatDate();
  const fillid = makeId();

  await TradeHistory.create({
    fillid,
    price: priceToExecute,
    size: sizeToFill,
    maker_id: buyerId,
    taker_id: sellerId,
    date,
    color,
    type: "1",
    orderType,
  });

  await ExecuteHistory.create({
    fillid,
    price: priceToExecute,
    size: sizeToFill,
    maker_id: buyerId,
    taker_id: sellerId,
    date,
    type: "1",
    orderType,
  });

  await ChartHistory.create({
    timestamp: Date.now(),
    price: priceToExecute,
  });

  await incrementBalance(buyerId, {
    ptx: sizeToFill,
  });

  await incrementBalance(sellerId, {
    btc: priceToExecute * sizeToFill,
  });

  io.emit(
    "outputorderhistory2",
    [priceToExecute],
    [sizeToFill],
    [date],
    [color],
    [orderType]
  );

  io.emit("outputMP", priceToExecute);

  await emitCurrentCandle(io);
  await processStopOrders(io, priceToExecute);
  await emitMarketStats(io);

  io.emit(
    `ordrFldFotab${buyerId}`,
    [priceToExecute],
    [sizeToFill],
    [date],
    [color],
    [buyerId],
    [orderType]
  );

  io.emit(
    `ordrFldFotab${sellerId}`,
    [priceToExecute],
    [sizeToFill],
    [date],
    [color],
    [buyerId],
    [orderType]
  );

  await emitUserBalance(io, buyerId);
  await emitUserBalance(io, sellerId);
}

async function processOrders(io) {
  const buyOrders = await OpenOrder.find({ ordertype: 1 }).sort({
    name: -1,
    createdAt: 1,
  });
  const sellOrders = await OpenOrder.find({ ordertype: 2 }).sort({
    name: 1,
    createdAt: 1,
  });

  for (const buyOrder of buyOrders) {
    for (const sellOrder of sellOrders) {
      if (buyOrder.userId === sellOrder.userId) continue;

      const buyPrice = Number(buyOrder.name);
      const sellPrice = Number(sellOrder.name);

      if (buyPrice < sellPrice) continue;

      const buyAmount = Number(buyOrder.message);
      const sellAmount = Number(sellOrder.message);
      const sizeToFill = Math.min(buyAmount, sellAmount);

      const buyCreatedAt = new Date(buyOrder.createdAt).getTime();
      const sellCreatedAt = new Date(sellOrder.createdAt).getTime();

      const priceToExecute = buyCreatedAt <= sellCreatedAt ? buyPrice : sellPrice;

      const tradeOrderType =
        buyOrder.isStopOrder || sellOrder.isStopOrder
          ? "stop"
          : buyOrder.orderType || sellOrder.orderType || "limit";

      await createTrade(
        io,
        buyOrder,
        sellOrder,
        sizeToFill,
        priceToExecute,
        tradeOrderType
      );

      const buyRemaining = buyAmount - sizeToFill;
      const sellRemaining = sellAmount - sizeToFill;

      if (buyRemaining <= 0) {
        await OpenOrder.deleteOne({ orderid: buyOrder.orderid });
        io.emit(`ordrFld${buyOrder.userId}`, buyOrder.orderid);
      } else {
        await OpenOrder.updateOne(
          { orderid: buyOrder.orderid },
          { $set: { message: buyRemaining } }
        );
        io.emit(`ordrFldPF${buyOrder.userId}`, buyOrder.orderid);
      }

      if (sellRemaining <= 0) {
        await OpenOrder.deleteOne({ orderid: sellOrder.orderid });
        io.emit(`ordrFld${sellOrder.userId}`, sellOrder.orderid);
      } else {
        await OpenOrder.updateOne(
          { orderid: sellOrder.orderid },
          { $set: { message: sellRemaining } }
        );
        io.emit(`ordrFldPF${sellOrder.userId}`, sellOrder.orderid);
      }

      if (buyRemaining <= 0 && sellRemaining <= 0) {
        io.emit("removeEntry", buyOrder.orderid, sellOrder.orderid);
      } else if (buyRemaining <= 0) {
        io.emit("removeEntry2", buyOrder.orderid, sellOrder.orderid, sellRemaining);
      } else {
        io.emit("removeEntry2", sellOrder.orderid, buyOrder.orderid, buyRemaining);
      }

      await showSpread(io);
      await emitLastTradePrice(io);

      return processOrders(io);
    }
  }
}

async function executeMarketOrder(io, takerUserId, side, amount) {
  let remainingAmount = Number(amount);

  if (!remainingAmount || remainingAmount <= 0) {
    io.emit(`sendErrStatus${takerUserId}`, "Please enter a valid amount.");
    return;
  }

  const takerBalance = await getOrCreateBalance(takerUserId);

  const availableOrders =
    side === "buy"
      ? await OpenOrder.find({
          ordertype: 2,
          userId: { $ne: takerUserId },
        }).sort({ name: 1, createdAt: 1 })
      : await OpenOrder.find({
          ordertype: 1,
          userId: { $ne: takerUserId },
        }).sort({ name: -1, createdAt: 1 });

  if (!availableOrders.length) {
    io.emit(`sendErrStatus${takerUserId}`, "No liquidity available.");
    return;
  }

  let estimatedBtcCost = 0;

  if (side === "buy") {
    let amountToEstimate = remainingAmount;

    for (const order of availableOrders) {
      const fillSize = Math.min(amountToEstimate, Number(order.message));
      estimatedBtcCost += fillSize * Number(order.name);
      amountToEstimate -= fillSize;

      if (amountToEstimate <= 0) break;
    }

    if (amountToEstimate > 0) {
      io.emit(`sendErrStatus${takerUserId}`, "Not enough sell liquidity.");
      return;
    }

    if (takerBalance.btc < estimatedBtcCost) {
      io.emit(`sendErrStatus${takerUserId}`, "Not enough BTC.");
      return;
    }

    await updateBalance(takerUserId, {
      btc: takerBalance.btc - estimatedBtcCost,
    });
  }

  if (side === "sell") {
    if (takerBalance.ptx < remainingAmount) {
      io.emit(`sendErrStatus${takerUserId}`, "Not enough PTX.");
      return;
    }

    await updateBalance(takerUserId, {
      ptx: takerBalance.ptx - remainingAmount,
    });
  }

  for (const makerOrder of availableOrders) {
    if (remainingAmount <= 0) break;

    const makerAmount = Number(makerOrder.message);
    const sizeToFill = Math.min(remainingAmount, makerAmount);
    const priceToExecute = Number(makerOrder.name);

    let buyOrder;
    let sellOrder;

    if (side === "buy") {
      buyOrder = {
        userId: takerUserId,
        orderid: makeId(),
        name: priceToExecute,
      };

      sellOrder = makerOrder;
    } else {
      buyOrder = makerOrder;

      sellOrder = {
        userId: takerUserId,
        orderid: makeId(),
        name: priceToExecute,
      };
    }

    await createTrade(io, buyOrder, sellOrder, sizeToFill, priceToExecute, "market");

    const makerRemaining = makerAmount - sizeToFill;

    if (makerRemaining <= 0) {
      await OpenOrder.deleteOne({ orderid: makerOrder.orderid });
      io.emit(`ordrFld${makerOrder.userId}`, makerOrder.orderid);

      if (side === "buy") {
        io.emit("removeEntry", buyOrder.orderid, makerOrder.orderid);
      } else {
        io.emit("removeEntry", makerOrder.orderid, sellOrder.orderid);
      }
    } else {
      await OpenOrder.updateOne(
        { orderid: makerOrder.orderid },
        { $set: { message: makerRemaining } }
      );

      io.emit(`ordrFldPF${makerOrder.userId}`, makerOrder.orderid);
      io.emit("removeEntry2", makerOrder.orderid, makerOrder.orderid, makerRemaining);
    }

    remainingAmount -= sizeToFill;
  }

  await emitUserBalance(io, takerUserId);
  await showSpread(io);
  await emitLastTradePrice(io);
  await emitMarketStats(io);

  io.emit(`sendErrStatus${takerUserId}`, "Market order filled.");
}

function receiveUserId(socket, io) {
  socket.on("user-id", async ({ userId }) => {
    try {
      const balance = await getOrCreateBalance(userId);

      socket.emit(`outputbalance${userId}`, balance.btc);
      socket.emit(`outputbalance2${userId}`, balance.ptx);

      await emitUserOrders(socket, userId);
      await emitOpenOrders(socket);
      await emitTradeHistory(socket);
      await showSpread(io);
      await emitLastTradePrice(io);
      await emitMarketStats(io);
      await emitCurrentCandle(io);
    } catch (error) {
      console.error("receiveUserId error:", error);
      socket.emit(`sendErrStatus${userId}`, "Failed to load exchange data.");
    }
  });
}

function handleEventsLimitBuy(socket, io) {
  socket.on("input", async (data) => {
    const userId = data.ui12 || data.userId;
    const price = Number(data.name);
    const amount = Number(data.message);

    try {
      if (!price || !amount || price <= 0 || amount <= 0) {
        socket.emit(`sendErrStatus${userId}`, "Please fill valid price and amount.");
        return;
      }

      if (price < 0.00000001 || amount < 1) {
        socket.emit(
          `sendErrStatus${userId}`,
          "Price cannot be less than 0.00000001 and amount less than 1."
        );
        return;
      }

      const balance = await getOrCreateBalance(userId);
      const totalCost = price * amount;

      if (balance.btc < totalCost) {
        socket.emit(`sendErrStatus${userId}`, "Not enough BTC.");
        return;
      }

      const nextBtcBalance = balance.btc - totalCost;

      await updateBalance(userId, {
        btc: nextBtcBalance,
      });

      const order = await OpenOrder.create({
        orderid: data.orderid,
        ordertype: 1,
        orderType: data.orderType || data.type || "limit",
        name: price,
        price2: Number(data.price2 || price),
        message: amount,
        message2: amount,
        userId,
        timestamp: formatDate(),
      });

      io.emit("output", [order]);
      io.emit(`output-oo${userId}`, [order]);
      io.emit(`outputbalance${userId}`, nextBtcBalance);
      io.emit(`sendErrStatus${userId}`, "Order sent.");

      await processOrders(io);
      await showSpread(io);
    } catch (error) {
      console.error("handleEventsLimitBuy error:", error);
      socket.emit(`sendErrStatus${userId}`, "Failed to place buy order.");
    }
  });
}

function handleEventsLimitSell(socket, io) {
  socket.on("inputLimitSell", async (data) => {
    const userId = data.ui12 || data.userId;
    const price = Number(data.name);
    const amount = Number(data.message);

    try {
      if (!price || !amount || price <= 0 || amount <= 0) {
        socket.emit(`sendErrStatus${userId}`, "Please fill valid price and amount.");
        return;
      }

      if (price < 0.00000001 || amount < 1) {
        socket.emit(
          `sendErrStatus${userId}`,
          "Price cannot be less than 0.00000001 and amount less than 1."
        );
        return;
      }

      const balance = await getOrCreateBalance(userId);

      if (balance.ptx < amount) {
        socket.emit(`sendErrStatus${userId}`, "Not enough PTX.");
        return;
      }

      const nextPtxBalance = balance.ptx - amount;

      await updateBalance(userId, {
        ptx: nextPtxBalance,
      });

      const order = await OpenOrder.create({
        orderid: data.orderid,
        ordertype: 2,
        orderType: data.orderType || data.type || "limit",
        name: price,
        price2: Number(data.price2 || price),
        message: amount,
        message2: amount,
        userId,
        timestamp: formatDate(),
      });

      io.emit("output2", [order]);
      io.emit(`output-oo${userId}`, [order]);
      io.emit(`outputbalance2${userId}`, nextPtxBalance);
      io.emit(`sendErrStatus${userId}`, "Order sent.");

      await processOrders(io);
      await showSpread(io);
    } catch (error) {
      console.error("handleEventsLimitSell error:", error);
      socket.emit(`sendErrStatus${userId}`, "Failed to place sell order.");
    }
  });
}

function deleteOrderBuyUserRequest(socket, io) {
  socket.on("delete-order", async (data) => {
    const userId = data.userId;

    try {
      let order = await OpenOrder.findOne({
        orderid: data.orderid,
        userId,
        ordertype: 1,
      });

      let isStopOrder = false;

      if (!order) {
        order = await StopOrder.findOne({
          orderid: data.orderid,
          userId,
          ordertype: 1,
        });

        isStopOrder = Boolean(order);
      }

      if (!order) return;

      const refund = isStopOrder
        ? Number(order.limitPrice) * Number(order.amount)
        : Number(order.name) * Number(order.message);

      if (isStopOrder) {
        await StopOrder.deleteOne({ orderid: order.orderid });
      } else {
        await OpenOrder.deleteOne({ orderid: order.orderid });
      }

      const balance = await incrementBalance(userId, { btc: refund });

      io.emit(`outputbalance${userId}`, balance.btc);
      io.emit(`hideMsg${userId}`, order.orderid);
      io.emit(`sendErrStatus${userId}`, "Order canceled.");

      await showSpread(io);
    } catch (error) {
      console.error("deleteOrderBuyUserRequest error:", error);
      socket.emit(`sendErrStatus${userId}`, "Failed to cancel buy order.");
    }
  });
}

function deleteOrderSellUserRequest(socket, io) {
  socket.on("delete-order2", async (data) => {
    const userId = data.userId;

    try {
      let order = await OpenOrder.findOne({
        orderid: data.orderid,
        userId,
        ordertype: 2,
      });

      let isStopOrder = false;

      if (!order) {
        order = await StopOrder.findOne({
          orderid: data.orderid,
          userId,
          ordertype: 2,
        });

        isStopOrder = Boolean(order);
      }

      if (!order) return;

      const refund = isStopOrder ? Number(order.amount) : Number(order.message);

      if (isStopOrder) {
        await StopOrder.deleteOne({ orderid: order.orderid });
      } else {
        await OpenOrder.deleteOne({ orderid: order.orderid });
      }

      const balance = await incrementBalance(userId, { ptx: refund });

      io.emit(`outputbalance2${userId}`, balance.ptx);
      io.emit(`hideMsg2${userId}`, order.orderid);
      io.emit(`sendErrStatus${userId}`, "Order canceled.");

      await showSpread(io);
    } catch (error) {
      console.error("deleteOrderSellUserRequest error:", error);
      socket.emit(`sendErrStatus${userId}`, "Failed to cancel sell order.");
    }
  });
}

function handleEventsMarketBuy(socket, io) {
  socket.on("inputMB", async (data) => {
    const userId = data.ui12 || data.userId;

    try {
      await executeMarketOrder(io, userId, "buy", data.message);
    } catch (error) {
      console.error("handleEventsMarketBuy error:", error);
      socket.emit(`sendErrStatus${userId}`, "Failed to execute market buy.");
    }
  });
}

function handleEventsMarketSell(socket, io) {
  socket.on("inputMS", async (data) => {
    const userId = data.ui12 || data.userId;

    try {
      await executeMarketOrder(io, userId, "sell", data.message);
    } catch (error) {
      console.error("handleEventsMarketSell error:", error);
      socket.emit(`sendErrStatus${userId}`, "Failed to execute market sell.");
    }
  });
}

function handleEventsStopLimitBuy(socket, io) {
  socket.on("inputSB", async (data) => {
    const userId = data.ui12 || data.userId;
    const limitPrice = Number(data.name);
    const stopPrice = Number(data.price2);
    const amount = Number(data.message);

    try {
      if (
        !limitPrice ||
        !stopPrice ||
        !amount ||
        limitPrice <= 0 ||
        stopPrice <= 0 ||
        amount <= 0
      ) {
        socket.emit(
          `sendErrStatus${userId}`,
          "Please fill valid stop price, limit price and amount."
        );
        return;
      }

      const balance = await getOrCreateBalance(userId);
      const totalCost = limitPrice * amount;

      if (balance.btc < totalCost) {
        socket.emit(`sendErrStatus${userId}`, "Not enough BTC.");
        return;
      }

      await updateBalance(userId, {
        btc: balance.btc - totalCost,
      });

      const stopOrder = await StopOrder.create({
        orderid: data.orderid,
        ordertype: 1,
        orderType: "stop",
        limitPrice,
        stopPrice,
        amount,
        userId,
        timestamp: formatDate(),
      });

      io.emit(`output-oo${userId}`, [
        {
          orderid: stopOrder.orderid,
          ordertype: 1,
          name: stopOrder.limitPrice,
          price2: stopOrder.stopPrice,
          message: stopOrder.amount,
          message2: stopOrder.amount,
          userId,
          timestamp: stopOrder.timestamp,
          status: "Waiting trigger",
          isStopOrder: true,
          orderType: "stop",
        },
      ]);

      io.emit(`outputbalance${userId}`, balance.btc - totalCost);
      io.emit(`sendErrStatus${userId}`, "Stop buy order created.");
    } catch (error) {
      console.error("handleEventsStopLimitBuy error:", error);
      socket.emit(`sendErrStatus${userId}`, "Failed to create stop buy order.");
    }
  });
}

function handleEventsStopLimitSell(socket, io) {
  socket.on("inputSLS", async (data) => {
    const userId = data.ui12 || data.userId;
    const limitPrice = Number(data.name);
    const stopPrice = Number(data.price2);
    const amount = Number(data.message);

    try {
      if (
        !limitPrice ||
        !stopPrice ||
        !amount ||
        limitPrice <= 0 ||
        stopPrice <= 0 ||
        amount <= 0
      ) {
        socket.emit(
          `sendErrStatus${userId}`,
          "Please fill valid stop price, limit price and amount."
        );
        return;
      }

      const balance = await getOrCreateBalance(userId);

      if (balance.ptx < amount) {
        socket.emit(`sendErrStatus${userId}`, "Not enough PTX.");
        return;
      }

      await updateBalance(userId, {
        ptx: balance.ptx - amount,
      });

      const stopOrder = await StopOrder.create({
        orderid: data.orderid,
        ordertype: 2,
        orderType: "stop",
        limitPrice,
        stopPrice,
        amount,
        userId,
        timestamp: formatDate(),
      });

      io.emit(`output-oo${userId}`, [
        {
          orderid: stopOrder.orderid,
          ordertype: 2,
          name: stopOrder.limitPrice,
          price2: stopOrder.stopPrice,
          message: stopOrder.amount,
          message2: stopOrder.amount,
          userId,
          timestamp: stopOrder.timestamp,
          status: "Waiting trigger",
          isStopOrder: true,
          orderType: "stop",
        },
      ]);

      io.emit(`outputbalance2${userId}`, balance.ptx - amount);
      io.emit(`sendErrStatus${userId}`, "Stop sell order created.");
    } catch (error) {
      console.error("handleEventsStopLimitSell error:", error);
      socket.emit(`sendErrStatus${userId}`, "Failed to create stop sell order.");
    }
  });
}

async function emitMarketStats(io) {
  const now = Date.now();
  const dayAgo = new Date(now - 24 * 60 * 60 * 1000);

  const trades24h = await TradeHistory.find({
    createdAt: { $gte: dayAgo },
    type: "1",
  }).sort({ createdAt: 1 });

  const latestTrade = await TradeHistory.findOne({ type: "1" }).sort({
    createdAt: -1,
  });

  if (!latestTrade) {
    io.emit("priceChange", {
      changeAmount: "0.00000000",
      change: "0.00",
      sign: "",
      color: "white",
    });

    io.emit("ptxVolume", 0);
    io.emit("btcVolume", 0);
    return;
  }

  const firstTrade24h = trades24h[0] || latestTrade;

  const priceDiff = Number(latestTrade.price) - Number(firstTrade24h.price);
  const percentDiff =
    Number(firstTrade24h.price) > 0
      ? (priceDiff / Number(firstTrade24h.price)) * 100
      : 0;

  const ptxVolume = trades24h.reduce(
    (sum, trade) => sum + Number(trade.size || 0),
    0
  );

  const btcVolume = trades24h.reduce(
    (sum, trade) => sum + Number(trade.size || 0) * Number(trade.price || 0),
    0
  );

  io.emit("priceChange", {
    changeAmount: Math.abs(priceDiff).toFixed(8),
    change: Math.abs(percentDiff).toFixed(2),
    sign: priceDiff > 0 ? "+" : priceDiff < 0 ? "-" : "",
    color: priceDiff > 0 ? "green" : priceDiff < 0 ? "red" : "white",
  });

  io.emit("ptxVolume", ptxVolume);
  io.emit("btcVolume", btcVolume);
}

async function processStopOrders(io, lastPrice) {
  const stopOrders = await StopOrder.find().sort({ createdAt: 1 });

  console.log("📌 Stop orders found:", stopOrders.length);

  for (const stopOrder of stopOrders) {
    const shouldTriggerBuy =
      stopOrder.ordertype === 1 && Number(lastPrice) >= Number(stopOrder.stopPrice);

    const shouldTriggerSell =
      stopOrder.ordertype === 2 && Number(lastPrice) <= Number(stopOrder.stopPrice);

    if (!shouldTriggerBuy && !shouldTriggerSell) continue;

    console.log("⚡ Stop order triggered:", stopOrder.orderid);

    const order = await OpenOrder.create({
      orderid: stopOrder.orderid,
      ordertype: stopOrder.ordertype,
      name: stopOrder.limitPrice,
      price2: stopOrder.limitPrice,
      message: stopOrder.amount,
      message2: stopOrder.amount,
      userId: stopOrder.userId,
      timestamp: formatDate(),
      orderType: "stop",
      isStopOrder: true,
    });

    await StopOrder.deleteOne({ orderid: stopOrder.orderid });

    if (stopOrder.ordertype === 1) {
      io.emit("output", [order]);
    } else {
      io.emit("output2", [order]);
    }

    io.emit(`output-oo${stopOrder.userId}`, [order]);
    io.emit(`sendErrStatus${stopOrder.userId}`, "Stop order triggered.");

    await processOrders(io);
  }
}

module.exports = {
  receiveUserId,
  handleEventsLimitBuy,
  handleEventsLimitSell,
  deleteOrderBuyUserRequest,
  deleteOrderSellUserRequest,
  handleEventsMarketBuy,
  handleEventsMarketSell,
  handleEventsStopLimitBuy,
  handleEventsStopLimitSell,
  showSpread,
  emitMarketStats,
  emitCurrentCandle,
};
