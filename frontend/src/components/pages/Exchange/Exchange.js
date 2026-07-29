import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { io } from "socket.io-client";
import HamburgerModal from "../../items/HamburgerModal";
import ExchangeChart from "./ExchangeChart";

import styles from "../../../styles/Exchange.module.css";

const SOCKET_URL = process.env.REACT_APP_EXCHANGE_SOCKET_URL || "http://localhost:5001";
const API_URL = process.env.REACT_APP_API_URL || "http://localhost:5001";
const FALLBACK_USER_ID = "demo-user";

const formatPrice = (value) => Number(value || 0).toFixed(8);
const formatAmount = (value) => Number(value || 0).toLocaleString();
const getOrderPrice = (order) => Number(order?.name ?? order?.price ?? 0);
const makeOrderId = () => `ord_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

const stripHtml = (value) => {
  if (!value) return "";

  return String(value)
    .replace(/<[^>]*>/g, "")
    .replace("×", "")
    .trim();
};

const mergeOrders = (previousOrders, incomingOrders) => {
  const nextOrders = Array.isArray(incomingOrders) ? incomingOrders : [incomingOrders];
  const orderMap = new Map(previousOrders.map((order) => [order.orderid, order]));

  nextOrders.forEach((order) => {
    if (order?.orderid) {
      orderMap.set(order.orderid, order);
    }
  });

  return Array.from(orderMap.values());
};

const removeOrderById = (orders, orderId) => {
  return orders.filter((order) => order.orderid !== orderId);
};

const updatePartialOrder = (orders, removedOrderId, partialOrderId, remainingSize) => {
  return orders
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
};

const getOrderStatus = (order) => {
  if (order.cancelled) return "Order cancelled";
  if (order.status) return order.status;
  if (order.filled === "Partial") return "Partially filled";
  return "Open";
};

const getOrderType = (order) => {
  const type = order.orderType || order.type;

  if (order.isStopOrder || type === "stop") return "Stop-loss";
  if (type === "market") return "Market";
  return "Limit";
};

const formatTimeOnly = (value) => {
  if (!value) return "—";

  const text = String(value);

  if (text.includes(" ")) {
    return text.split(" ").pop();
  }

  const date = new Date(text);
  if (!Number.isNaN(date.getTime())) {
    return date.toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  }

  return text;
};

const Exchange = () => {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [isHamburgerOpen, setIsHamburgerOpen] = useState(false);

  const [socket, setSocket] = useState(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [statusType, setStatusType] = useState("info");
  const [isStatusVisible, setIsStatusVisible] = useState(false);

  const [tradeSide, setTradeSide] = useState("buy");
  const [orderType, setOrderType] = useState("limit");
  const [userOrdersTab, setUserOrdersTab] = useState("open");

  const [amount, setAmount] = useState("");
  const [limitPrice, setLimitPrice] = useState("");
  const [stopPrice, setStopPrice] = useState("");

  const [chartInterval, setChartInterval] = useState("5m");
  const chartIntervalRef = useRef("5m");
  const [candles, setCandles] = useState([]);

  const [marketPrice, setMarketPrice] = useState(0.00000012);
  const [spread, setSpread] = useState("0.00000002");
  const [priceChange24h, setPriceChange24h] = useState({
    sign: "+",
    changeAmount: "0.00000001",
    change: "2.14",
    color: "green",
  });
  const [ptxVolume24h, setPtxVolume24h] = useState(125430);
  const [btcVolume24h, setBtcVolume24h] = useState(0.8421);
  const [balances, setBalances] = useState({
    ptx: 100000,
    btc: 0.5,
  });
  const [buyOrders, setBuyOrders] = useState([
    { orderid: "demo-buy-1", name: 0.00000011, message: 2500, ordertype: 1, orderType: "limit" },
    { orderid: "demo-buy-2", name: 0.0000001, message: 12000, ordertype: 1, orderType: "limit" },
    { orderid: "demo-buy-3", name: 0.00000009, message: 85000, ordertype: 1, orderType: "limit" },
  ]);
  const [sellOrders, setSellOrders] = useState([
    { orderid: "demo-sell-1", name: 0.00000013, message: 4000, ordertype: 2, orderType: "limit" },
    { orderid: "demo-sell-2", name: 0.00000014, message: 22000, ordertype: 2, orderType: "limit" },
    { orderid: "demo-sell-3", name: 0.00000015, message: 65000, ordertype: 2, orderType: "limit" },
  ]);
  const [orderHistory, setOrderHistory] = useState([
    { price: 0.00000012, size: 3000, date: "12:45:22", color: "green", orderType: "limit" },
    { price: 0.00000011, size: 1500, date: "12:44:03", color: "red", orderType: "limit" },
    { price: 0.00000013, size: 9000, date: "12:42:18", color: "green", orderType: "limit" },
  ]);
  const [openOrders, setOpenOrders] = useState([]);
  const [filledOrders, setFilledOrders] = useState([]);

  const sortedSellOrders = useMemo(
    () => [...sellOrders].sort((first, second) => getOrderPrice(first) - getOrderPrice(second)),
    [sellOrders]
  );

  const sortedBuyOrders = useMemo(
    () => [...buyOrders].sort((first, second) => getOrderPrice(second) - getOrderPrice(first)),
    [buyOrders]
  );

  useEffect(() => {
    chartIntervalRef.current = chartInterval;
  }, [chartInterval]);

  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    const token = localStorage.getItem("token");

    if (!storedUser || !token) {
      navigate("/login");
      return;
    }

    try {
      setUser(JSON.parse(storedUser));
    } catch (error) {
      console.error("Error parsing user data:", error);
      localStorage.clear();
      navigate("/login");
    }
  }, [navigate]);

  const showStatus = (message, type = "info") => {
    if (!message) return;

    setStatusMessage(message);
    setStatusType(type);
    setIsStatusVisible(true);

    window.clearTimeout(window.exchangeStatusTimer);

    window.exchangeStatusTimer = window.setTimeout(() => {
      setIsStatusVisible(false);

      window.setTimeout(() => {
        setStatusMessage("");
        setStatusType("info");
      }, 350);
    }, 3500);
  };

  useEffect(() => {
    const loadChartData = async () => {
      try {
        const response = await fetch(`${API_URL}/api/chartdata/${chartInterval}`);
        const data = await response.json();

        if (!data.ok) {
          showStatus(data.message || "Failed to load chart data.", "error");
          return;
        }

        setCandles(data.candles || []);
      } catch (error) {
        console.error("Load chart data error:", error);
        showStatus("Failed to load chart data.", "error");
      }
    };

    loadChartData();
  }, [chartInterval]);

  useEffect(() => {
    const nextSocket = io(SOCKET_URL, {
      withCredentials: true,
    });

    setSocket(nextSocket);

    nextSocket.on("connect", () => {
      setSocketConnected(true);
    });

    nextSocket.on("disconnect", () => {
      setSocketConnected(false);
    });

    nextSocket.on("output", (data) => {
      setBuyOrders((previousOrders) => mergeOrders(previousOrders, data));
    });

    nextSocket.on("output2", (data) => {
      setSellOrders((previousOrders) => mergeOrders(previousOrders, data));
    });

    nextSocket.on("outputorderhistory", (data) => {
      if (Array.isArray(data) && data.length) {
        setOrderHistory(data);
      }
    });

    nextSocket.on("outputorderhistory2", (prices, sizes, dates, colors, orderTypes) => {
      const nextTrades = (Array.isArray(prices) ? prices : [prices]).map((price, index) => ({
        price,
        size: Array.isArray(sizes) ? sizes[index] : sizes,
        date: Array.isArray(dates) ? dates[index] : dates,
        color: Array.isArray(colors) ? colors[index] : colors,
        orderType: Array.isArray(orderTypes) ? orderTypes[index] : orderTypes || "limit",
        type: Array.isArray(orderTypes) ? orderTypes[index] : orderTypes || "limit",
      }));

      setOrderHistory((previousHistory) => [...nextTrades, ...previousHistory].slice(0, 100));
    });

    nextSocket.on("outputMP", (price) => {
      setMarketPrice(Number(price));
    });

    nextSocket.on("showSpr", (nextSpread) => {
      setSpread(nextSpread);
    });

    nextSocket.on("priceChange", (payload) => {
      setPriceChange24h(payload);
    });

    nextSocket.on("ptxVolume", (volume) => {
      setPtxVolume24h(Number(volume));
    });

    nextSocket.on("btcVolume", (volume) => {
      setBtcVolume24h(Number(volume));
    });

    nextSocket.on("KLINE", (candle) => {
      if (!candle) return;

      const intervalMsMap = {
        "1m": 60_000,
        "5m": 300_000,
        "15m": 900_000,
        "30m": 1_800_000,
        "1h": 3_600_000,
        "6h": 21_600_000,
        "12h": 43_200_000,
        "1d": 86_400_000,
      };

      const intervalMs = intervalMsMap[chartIntervalRef.current] || 60_000;
      const candleMs = Number(candle.time) * 1000;
      const bucketTime = Math.floor(candleMs / intervalMs) * intervalMs;
      const tradePrice = Number(candle.close);

      const nextCandle = {
        time: Math.floor(bucketTime / 1000),
        open: tradePrice,
        high: tradePrice,
        low: tradePrice,
        close: tradePrice,
      };

      setCandles((previousCandles) => {
        const lastCandle = previousCandles[previousCandles.length - 1];

        if (lastCandle && lastCandle.time === nextCandle.time) {
          return [
            ...previousCandles.slice(0, -1),
            {
              ...lastCandle,
              high: Math.max(Number(lastCandle.high), tradePrice),
              low: Math.min(Number(lastCandle.low), tradePrice),
              close: tradePrice,
            },
          ];
        }

        return [...previousCandles, nextCandle].slice(-300);
      });
    });

    nextSocket.on("removeEntry", (buyOrderId, sellOrderId) => {
      setBuyOrders((previousOrders) => removeOrderById(previousOrders, buyOrderId));
      setSellOrders((previousOrders) => removeOrderById(previousOrders, sellOrderId));
      setOpenOrders((previousOrders) =>
        previousOrders.filter(
          (order) => order.orderid !== buyOrderId && order.orderid !== sellOrderId
        )
      );
    });

    nextSocket.on("removeEntry2", (removedOrderId, partialOrderId, remainingSize) => {
      setBuyOrders((previousOrders) =>
        updatePartialOrder(previousOrders, removedOrderId, partialOrderId, remainingSize)
      );

      setSellOrders((previousOrders) =>
        updatePartialOrder(previousOrders, removedOrderId, partialOrderId, remainingSize)
      );

      setOpenOrders((previousOrders) =>
        updatePartialOrder(previousOrders, removedOrderId, partialOrderId, remainingSize).map((order) => {
          if (order.orderid !== partialOrderId) return order;

          const originalAmount = Number(order.message2 || order.amount || 0);
          const remainingAmount = Number(remainingSize || 0);
          const filledPercent =
            originalAmount > 0
              ? Math.min(100, Math.max(0, ((originalAmount - remainingAmount) / originalAmount) * 100))
              : 0;

          return {
            ...order,
            message: remainingSize,
            filled: `${filledPercent.toFixed(0)}%`,
            status: "Partially filled",
          };
        })
      );
    });

    return () => {
      nextSocket.removeAllListeners();
      nextSocket.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!socket || !user) return;

    const userId = user.userId || user.id || FALLBACK_USER_ID;

    socket.emit("user-id", { userId });

    socket.on(`output-oo${userId}`, (data) => {
      setOpenOrders((previousOrders) => mergeOrders(previousOrders, data));
    });

    socket.on(`output-fo${userId}`, (data) => {
      setFilledOrders(Array.isArray(data) ? data : []);
    });

    socket.on(`outputbalance${userId}`, (btcBalance) => {
      setBalances((previousBalances) => ({
        ...previousBalances,
        btc: Number(btcBalance),
      }));
    });

    socket.on(`outputbalance2${userId}`, (ptxBalance) => {
      setBalances((previousBalances) => ({
        ...previousBalances,
        ptx: Number(ptxBalance),
      }));
    });

    socket.on(`sendErrStatus${userId}`, (message) => {
      const cleanMessage = stripHtml(message);
      const lowerMessage = cleanMessage.toLowerCase();

      showStatus(
        cleanMessage,
        lowerMessage.includes("failed") ||
          lowerMessage.includes("not enough") ||
          lowerMessage.includes("error") ||
          lowerMessage.includes("invalid")
          ? "error"
          : "success"
      );
    });

    socket.on(`hideMsg${userId}`, (orderId) => {
      setBuyOrders((previousOrders) => removeOrderById(previousOrders, orderId));

      setOpenOrders((previousOrders) =>
        previousOrders.map((order) => {
          if (order.orderid === orderId) {
            return {
              ...order,
              status: "Order cancelled",
              cancelled: true,
            };
          }

          return order;
        })
      );
    });

    socket.on(`hideMsg2${userId}`, (orderId) => {
      setSellOrders((previousOrders) => removeOrderById(previousOrders, orderId));

      setOpenOrders((previousOrders) =>
        previousOrders.map((order) => {
          if (order.orderid === orderId) {
            return {
              ...order,
              status: "Order cancelled",
              cancelled: true,
            };
          }

          return order;
        })
      );
    });

    socket.on(`ordrFldFotab${userId}`, (prices, sizes, dates, colors, buyerIds, orderTypes) => {
      const nextFilledOrders = (Array.isArray(prices) ? prices : [prices]).map((price, index) => ({
        price,
        size: Array.isArray(sizes) ? sizes[index] : sizes,
        date: Array.isArray(dates) ? dates[index] : dates,
        color: Array.isArray(colors) ? colors[index] : colors,
        orderType: Array.isArray(orderTypes) ? orderTypes[index] : orderTypes || "limit",
        type: Array.isArray(orderTypes) ? orderTypes[index] : orderTypes || "limit",
        status: "Filled",
      }));

      setFilledOrders((previousOrders) => [...nextFilledOrders, ...previousOrders]);
    });

    socket.on(`ordrFld${userId}`, (orderId) => {
      setOpenOrders((previousOrders) => removeOrderById(previousOrders, orderId));
    });

    socket.on(`ordrFldPF${userId}`, (orderId) => {
      setOpenOrders((previousOrders) =>
        previousOrders.map((order) => {
          if (order.orderid === orderId) {
            const originalAmount = Number(order.message2 || order.amount || order.message || 0);
            const remainingAmount = Number(order.message || 0);
            const filledPercent =
              originalAmount > 0
                ? Math.min(100, Math.max(0, ((originalAmount - remainingAmount) / originalAmount) * 100))
                : 0;

            return {
              ...order,
              filled: `${filledPercent.toFixed(0)}%`,
              status: "Partially filled",
            };
          }

          return order;
        })
      );
    });

    return () => {
      socket.off(`output-oo${userId}`);
      socket.off(`output-fo${userId}`);
      socket.off(`outputbalance${userId}`);
      socket.off(`outputbalance2${userId}`);
      socket.off(`sendErrStatus${userId}`);
      socket.off(`hideMsg${userId}`);
      socket.off(`hideMsg2${userId}`);
      socket.off(`ordrFldFotab${userId}`);
      socket.off(`ordrFld${userId}`);
      socket.off(`ordrFldPF${userId}`);
    };
  }, [socket, user]);

  const cleanNumberInput = (value) => {
    return value
      .replace(/[^0-9.]/g, "")
      .replace(/\.{2,}/g, ".")
      .replace(/^(\d*\.\d*)\./g, "$1");
  };

  const activePrice = orderType === "market" ? marketPrice : Number(limitPrice || 0);

  const total = useMemo(() => {
    const calculated = Number(amount || 0) * Number(activePrice || 0);

    if (!calculated) return "0.00000000";

    return calculated.toFixed(12).replace(/0+$/, "").replace(/\.$/, "");
  }, [amount, activePrice]);

  const handleSubmitOrder = () => {
    if (!socket || !user) {
      showStatus("Socket is not connected yet.", "error");
      return;
    }

    const userId = user.userId || user.id || FALLBACK_USER_ID;
    const numericAmount = Number(amount);
    const numericLimitPrice = orderType === "market" ? Number(marketPrice) : Number(limitPrice);
    const numericStopPrice = Number(stopPrice);

    if (!numericAmount || numericAmount <= 0) {
      showStatus("Please enter a valid amount.", "error");
      return;
    }

    if (orderType !== "market" && (!numericLimitPrice || numericLimitPrice <= 0)) {
      showStatus("Please enter a valid limit price.", "error");
      return;
    }

    if (orderType === "stop" && (!numericStopPrice || numericStopPrice <= 0)) {
      showStatus("Please enter a valid stop price.", "error");
      return;
    }

    const orderid = makeOrderId();
    const ordertype = tradeSide === "buy" ? 1 : 2;
    const payload = {
      orderid,
      ordertype,
      name: numericLimitPrice,
      price2: orderType === "stop" ? numericStopPrice : numericLimitPrice,
      message: numericAmount,
      message2: numericAmount,
      b12: balances.btc,
      p12: balances.ptx,
      ui12: userId,
      userId,
      user_id: userId,
      orderType,
      type: orderType,
    };

    if (tradeSide === "buy" && orderType === "market") {
      socket.emit("inputMB", payload);
    } else if (tradeSide === "buy" && orderType === "stop") {
      socket.emit("inputSB", payload);
    } else if (tradeSide === "buy") {
      socket.emit("input", payload);
    } else if (tradeSide === "sell" && orderType === "market") {
      socket.emit("inputMS", payload);
    } else if (tradeSide === "sell" && orderType === "stop") {
      socket.emit("inputSLS", payload);
    } else {
      socket.emit("inputLimitSell", payload);
    }

    setAmount("");
    setLimitPrice("");
    setStopPrice("");
  };

  const handleCancelOrder = (order) => {
    if (!socket || !user) return;

    const userId = user.userId || user.id || FALLBACK_USER_ID;
    const orderPrice = Number(order.name || order.price || 0);
    const orderAmount = Number(order.message || order.amount || 0);
    const totalToRefund =
      order.ordertype === 1 ? balances.btc + orderPrice * orderAmount : balances.ptx + orderAmount;

    const payload = {
      orderid: order.orderid,
      userId,
      user_id: userId,
      totalToUpd: totalToRefund,
    };

    if (order.ordertype === 1) {
      socket.emit("delete-order", payload);
    } else {
      socket.emit("delete-order2", payload);
    }
  };

  const handleRemoveCancelledOrder = (orderId) => {
    setOpenOrders((previousOrders) =>
      previousOrders.filter((order) => order.orderid !== orderId)
    );
  };

  const handleResetExchange = async () => {
    try {
      const response = await fetch(`${API_URL}/api/dev/reset-exchange`, {
        method: "POST",
      });

      const data = await response.json();

      if (!data.ok) {
        showStatus(data.message || "Failed to reset demo exchange.", "error");
        return;
      }

      showStatus("Demo exchange reset successfully.", "success");

      setBuyOrders([]);
      setSellOrders([]);
      setOrderHistory([]);
      setOpenOrders([]);
      setFilledOrders([]);
      setCandles([]);
      setMarketPrice(0.00000012);
      setSpread("—");

      if (socket && user) {
        const userId = user.userId || user.id || FALLBACK_USER_ID;
        socket.emit("user-id", { userId });
      }
    } catch (error) {
      console.error("Reset exchange error:", error);
      showStatus("Failed to reset demo exchange.", "error");
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate("/");
  };

  return (
    <div className={styles.exchangePage}>
      {statusMessage && (
        <div
          className={`${styles.toastStatus} ${styles[statusType]} ${
            isStatusVisible ? styles.toastShow : styles.toastHide
          }`}
        >
          <div className={styles.toastIcon}>{statusType === "error" ? "!" : "✓"}</div>

          <div className={styles.toastContent}>
            <strong>{statusType === "error" ? "Error" : "Success"}</strong>
            <span>{statusMessage}</span>
          </div>
        </div>
      )}

      <header className={styles.topNav}>
        <div className={styles.logo}>Pragmatix</div>

        <nav className={styles.desktopLinks}>
          <Link to="/">Home</Link>
          <Link to="/dashboard">Dashboard</Link>
          <Link to="/exchange/ptx-btc">Exchange</Link>

          {process.env.NODE_ENV !== "production" && (
            <button onClick={handleResetExchange}>Reset Demo</button>
          )}

          <button onClick={handleLogout}>Log out</button>
        </nav>

        <div
          className={`${styles.hamburgerWrapper} ${isHamburgerOpen ? styles.active : ""}`}
          onClick={() => setIsHamburgerOpen(!isHamburgerOpen)}
        >
          <div className={styles.hamburger}></div>
        </div>

        <HamburgerModal
          isOpen={isHamburgerOpen}
          onClose={() => setIsHamburgerOpen(false)}
        />
      </header>

      <section className={styles.marketHeader}>
        <div className={styles.marketPair}>
          <h1>PTX-BTC</h1>
          <p>Select Market</p>
        </div>

        <div className={styles.marketStats}>
          <div>
            <strong>{formatPrice(marketPrice)}</strong>
            <span>Last trade price</span>
          </div>

          <div>
            <strong
              className={`${styles.priceChangeValue} ${
                priceChange24h.color === "red" ? styles.negative : styles.positive
              }`}
            >
              <span>{priceChange24h.sign}{priceChange24h.changeAmount}</span>
              <span>({priceChange24h.sign}{priceChange24h.change}%)</span>
            </strong>
            <span>24h price</span>
          </div>

          <div>
            <strong>{formatAmount(ptxVolume24h)}</strong>
            <span>24h PTX volume</span>
          </div>

          <div>
            <strong>{Number(btcVolume24h || 0).toFixed(8)}</strong>
            <span>24h BTC volume</span>
          </div>
        </div>
      </section>

      <main className={styles.exchangeGrid}>
        <aside className={styles.leftPanel}>
          <section className={styles.card}>
            <div className={styles.cardHeader}>Wallet Balance</div>

            <div className={styles.walletContent}>
              <div className={styles.walletRow}>
                <span>PTX</span>
                <strong>{formatAmount(balances.ptx)}</strong>
              </div>

              <div className={styles.walletRow}>
                <span>BTC</span>
                <strong>{Number(balances.btc || 0).toFixed(8)}</strong>
              </div>

              <div className={styles.walletActions}>
                <button>Deposit ⏏</button>
                <button>Withdraw ⬇</button>
              </div>
            </div>
          </section>

          <section className={styles.card}>
            <div className={styles.cardHeader}>Order Form</div>

            <div className={styles.sideTabs}>
              <button
                className={tradeSide === "buy" ? styles.buyActive : ""}
                onClick={() => setTradeSide("buy")}
              >
                Buy
              </button>

              <button
                className={tradeSide === "sell" ? styles.sellActive : ""}
                onClick={() => setTradeSide("sell")}
              >
                Sell
              </button>
            </div>

            <div className={styles.typeTabs}>
              <button
                className={orderType === "market" ? styles.activeTab : ""}
                onClick={() => setOrderType("market")}
              >
                Market
              </button>

              <button
                className={orderType === "limit" ? styles.activeTab : ""}
                onClick={() => setOrderType("limit")}
              >
                Limit
              </button>

              <button
                className={orderType === "stop" ? styles.activeTab : ""}
                onClick={() => setOrderType("stop")}
              >
                Stop
              </button>
            </div>

            <div className={styles.formBox}>
              {orderType === "stop" && (
                <label>
                  Stop Price
                  <input
                    value={stopPrice}
                    onChange={(event) => setStopPrice(cleanNumberInput(event.target.value))}
                    placeholder="0.00000000"
                  />
                </label>
              )}

              <label>
                Amount
                <input
                  value={amount}
                  onChange={(event) => setAmount(cleanNumberInput(event.target.value))}
                  placeholder="0"
                />
              </label>

              {orderType !== "market" && (
                <label>
                  Limit Price
                  <input
                    value={limitPrice}
                    onChange={(event) => setLimitPrice(cleanNumberInput(event.target.value))}
                    placeholder="0.00000000"
                  />
                </label>
              )}

              <div className={styles.totalRow}>
                <span>
                  Total
                  <small>
                    {tradeSide === "buy" ? "BTC to spend" : "BTC to receive"}
                  </small>
                </span>

                <strong>{orderType === "market" ? "Market" : total}</strong>
              </div>

              <button
                className={tradeSide === "buy" ? styles.buyButton : styles.sellButton}
                onClick={handleSubmitOrder}
              >
                {socketConnected ? "PLACE ORDER" : "CONNECTING..."}
              </button>
            </div>
          </section>
        </aside>

        <section className={styles.orderBookPanel}>
          <div className={styles.cardHeader}>Order Book</div>

          <div className={styles.orderBookHeader}>
            <span>Price</span>
            <span>Size</span>
          </div>

          <div className={styles.orderBookList}>
            {sortedSellOrders.map((order, index) => (
              <button
                key={order.orderid || `sell-${index}`}
                className={styles.orderBookRow}
                onClick={() => setLimitPrice(formatPrice(order.name))}
              >
                <div
                  className={styles.sellDepth}
                  style={{ width: `${Math.min(Number(order.message || 0) / 1000, 100)}%` }}
                />
                <span className={styles.sellPrice}>{formatPrice(order.name)}</span>
                <span>{formatAmount(order.message)}</span>
              </button>
            ))}
          </div>

          <div className={styles.spread}>
            Spread <strong>{spread || "—"}</strong>
          </div>

          <div className={styles.orderBookList}>
            {sortedBuyOrders.map((order, index) => (
              <button
                key={order.orderid || `buy-${index}`}
                className={styles.orderBookRow}
                onClick={() => setLimitPrice(formatPrice(order.name))}
              >
                <div
                  className={styles.buyDepth}
                  style={{ width: `${Math.min(Number(order.message || 0) / 1000, 100)}%` }}
                />
                <span className={styles.buyPrice}>{formatPrice(order.name)}</span>
                <span>{formatAmount(order.message)}</span>
              </button>
            ))}
          </div>
        </section>

        <section className={styles.chartPanel}>
          <div className={styles.chartHeader}>
            <strong>Price Chart</strong>

            <div className={styles.chartButtons}>
              {["1m", "5m", "15m", "30m", "1h", "6h", "12h", "1d"].map((item) => (
                <button
                  key={item}
                  className={chartInterval === item ? styles.activeChartButton : ""}
                  onClick={() => setChartInterval(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.candleInfo}>
            <span>Open: {candles.length ? formatPrice(candles[candles.length - 1].open) : "—"}</span>
            <span>High: {candles.length ? formatPrice(candles[candles.length - 1].high) : "—"}</span>
            <span>Low: {candles.length ? formatPrice(candles[candles.length - 1].low) : "—"}</span>
            <span>Close: {candles.length ? formatPrice(candles[candles.length - 1].close) : "—"}</span>
          </div>

          <ExchangeChart candles={candles} />
        </section>

        <section className={styles.historyPanel}>
          <div className={styles.cardHeader}>Order History</div>

          <div className={styles.tableHeader}>
            <span>Price</span>
            <span>Size</span>
            <span>Time</span>
          </div>

          {orderHistory.map((order, index) => (
            <div className={styles.historyRow} key={order.fillid || index}>
              <span className={order.color === "green" ? styles.positive : styles.negative}>
                {formatPrice(order.price)}
              </span>
              <span>{formatAmount(order.size)}</span>
              <span>{formatTimeOnly(order.date || order.time)}</span>
            </div>
          ))}

          {orderHistory.length === 0 && (
            <div className={styles.statusPost}>No order history yet.</div>
          )}
        </section>

        <section className={styles.userOrdersPanel}>
          <div className={styles.sideTabs}>
            <button
              className={userOrdersTab === "open" ? styles.activeTab : ""}
              onClick={() => setUserOrdersTab("open")}
            >
              Open Orders
            </button>

            <button
              className={userOrdersTab === "filled" ? styles.activeTab : ""}
              onClick={() => setUserOrdersTab("filled")}
            >
              Filled Orders
            </button>
          </div>

          {userOrdersTab === "open" ? (
            <>
              <div className={styles.userOrderHeader}>
                <span>Side</span>
                <span>Type</span>
                <span>Price</span>
                <span>Amount</span>
                <span>Time</span>
                <span>Status</span>
                <span>Action</span>
              </div>

              {openOrders.map((order, index) => (
                <div className={styles.userOrderRow} key={order.orderid || index}>
                  <span className={order.ordertype === 1 ? styles.positive : styles.negative}>
                    {order.ordertype === 1 ? "BUY" : "SELL"}
                  </span>
                  <span>{getOrderType(order)}</span>
                  <span>{formatPrice(order.name || order.price)}</span>
                  <span>{formatAmount(order.message || order.amount)}</span>
                  <span>{formatTimeOnly(order.timestamp || order.time)}</span>
                  <span>{getOrderStatus(order)}</span>
                  <span>
                    {order.cancelled ? (
                      <button
                        className={styles.deleteOrderButton}
                        onClick={() => handleRemoveCancelledOrder(order.orderid)}
                        title="Remove from list"
                      >
                        ×
                      </button>
                    ) : (
                      <button
                        className={styles.deleteOrderButton}
                        onClick={() => handleCancelOrder(order)}
                      >
                        Cancel
                      </button>
                    )}
                  </span>
                </div>
              ))}

              {openOrders.length === 0 && (
                <div className={styles.statusPost}>No open orders yet.</div>
              )}
            </>
          ) : (
            <>
              <div className={styles.userOrderHeader}>
                <span>Side</span>
                <span>Type</span>
                <span>Price</span>
                <span>Amount</span>
                <span>Time</span>
                <span>Status</span>
                <span></span>
              </div>

              {filledOrders.map((order, index) => (
                <div className={styles.userOrderRow} key={order.fillid || index}>
                  <span className={order.color === "green" ? styles.positive : styles.negative}>
                    {order.color === "green" ? "BUY" : "SELL"}
                  </span>
                  <span>{getOrderType(order)}</span>
                  <span>{formatPrice(order.price)}</span>
                  <span>{formatAmount(order.size || order.amount)}</span>
                  <span>{formatTimeOnly(order.date || order.time)}</span>
                  <span>{order.status || "Filled"}</span>
                  <span></span>
                </div>
              ))}

              {filledOrders.length === 0 && (
                <div className={styles.statusPost}>No filled orders yet.</div>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
};

export default Exchange;
