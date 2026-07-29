import { useEffect, useMemo, useState } from "react";
import { io } from "socket.io-client";

const SOCKET_URL = "http://localhost:3000";

export function useExchangeSocket(userId) {
  const socket = useMemo(() => {
    return io(SOCKET_URL, {
      transports: ["websocket"],
      withCredentials: true,
    });
  }, []);

  const [buyOrders, setBuyOrders] = useState([]);
  const [sellOrders, setSellOrders] = useState([]);
  const [tradeHistory, setTradeHistory] = useState([]);
  const [userOrders, setUserOrders] = useState([]);
  const [filledOrders, setFilledOrders] = useState([]);
  const [lastPrice, setLastPrice] = useState(null);
  const [spread, setSpread] = useState(null);
  const [statusMessage, setStatusMessage] = useState("");
  const [balances, setBalances] = useState({
    btc: 0,
    ptx: 0,
  });

  useEffect(() => {
    if (!userId) return;

    socket.emit("user-id", { userId });

    socket.on("output", (data) => {
      setBuyOrders((prev) => mergeOrders(prev, data));
    });

    socket.on("output2", (data) => {
      setSellOrders((prev) => mergeOrders(prev, data));
    });

    socket.on("outputorderhistory", (data) => {
      setTradeHistory(Array.isArray(data) ? data : []);
    });

    socket.on("outputorderhistory2", (price, size, time, color) => {
      const nextTrades = price.map((p, index) => ({
        price: p,
        size: size[index],
        date: time[index],
        color: color[index],
      }));

      setTradeHistory((prev) => [...nextTrades, ...prev]);
    });

    socket.on("outputMP", (data) => {
      setLastPrice(Number(data));
    });

    socket.on("showSpr", (data) => {
      setSpread(data);
    });

    socket.on(`output-oo${userId}`, (data) => {
      setUserOrders(Array.isArray(data) ? data : []);
    });

    socket.on(`output-fo${userId}`, (data) => {
      setFilledOrders(Array.isArray(data) ? data : []);
    });

    socket.on(`outputbalance${userId}`, (data) => {
      setBalances((prev) => ({
        ...prev,
        btc: Number(data),
      }));
    });

    socket.on(`outputbalance2${userId}`, (data) => {
      setBalances((prev) => ({
        ...prev,
        ptx: Number(data),
      }));
    });

    socket.on(`sendErrStatus${userId}`, (htmlMessage) => {
      setStatusMessage(stripHtml(htmlMessage));
    });

    socket.on("removeEntry", (buyOrderId, sellOrderId) => {
      setBuyOrders((prev) => prev.filter((order) => order.orderid !== buyOrderId));
      setSellOrders((prev) => prev.filter((order) => order.orderid !== sellOrderId));
      setUserOrders((prev) =>
        prev.filter((order) => order.orderid !== buyOrderId && order.orderid !== sellOrderId)
      );
    });

    socket.on("removeEntry2", (removedOrderId, partialOrderId, remainingSize) => {
      setBuyOrders((prev) => updatePartialOrRemove(prev, removedOrderId, partialOrderId, remainingSize));
      setSellOrders((prev) => updatePartialOrRemove(prev, removedOrderId, partialOrderId, remainingSize));
      setUserOrders((prev) => updatePartialOrRemove(prev, removedOrderId, partialOrderId, remainingSize));
    });

    socket.on(`hideMsg${userId}`, (orderId) => {
      setUserOrders((prev) => prev.filter((order) => order.orderid !== orderId));
      setBuyOrders((prev) => prev.filter((order) => order.orderid !== orderId));
    });

    socket.on(`hideMsg2${userId}`, (orderId) => {
      setUserOrders((prev) => prev.filter((order) => order.orderid !== orderId));
      setSellOrders((prev) => prev.filter((order) => order.orderid !== orderId));
    });

    return () => {
      socket.off();
      socket.disconnect();
    };
  }, [socket, userId]);

  const placeLimitBuy = (payload) => {
    socket.emit("input", payload);
  };

  const placeLimitSell = (payload) => {
    socket.emit("inputLimitSell", payload);
  };

  const cancelBuyOrder = (payload) => {
    socket.emit("delete-order", payload);
  };

  const cancelSellOrder = (payload) => {
    socket.emit("delete-order2", payload);
  };

  return {
    buyOrders,
    sellOrders,
    tradeHistory,
    userOrders,
    filledOrders,
    lastPrice,
    spread,
    balances,
    statusMessage,
    placeLimitBuy,
    placeLimitSell,
    cancelBuyOrder,
    cancelSellOrder,
  };
}

function mergeOrders(prev, incoming) {
  const list = Array.isArray(incoming) ? incoming : [incoming];
  const map = new Map(prev.map((order) => [order.orderid, order]));

  for (const order of list) {
    if (order?.orderid) {
      map.set(order.orderid, order);
    }
  }

  return Array.from(map.values());
}

function updatePartialOrRemove(prev, removedOrderId, partialOrderId, remainingSize) {
  return prev
    .filter((order) => order.orderid !== removedOrderId)
    .map((order) => {
      if (order.orderid === partialOrderId) {
        return {
          ...order,
          message: remainingSize,
        };
      }

      return order;
    });
}

function stripHtml(value) {
  if (!value) return "";

  return String(value)
    .replace(/<[^>]*>/g, "")
    .replace("×", "")
    .trim();
}