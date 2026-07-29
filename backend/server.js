const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const passport = require("passport");
const http = require("http");
const { Server } = require("socket.io");
const PTXBTCDemo = require("./pairs/ptxBtc.demo");
const { seedDemoExchangeLiquidity } = require("./services/exchangeSeedService");
const { seedDemoChartHistory } = require("./services/chartSeedService");
const chartRoutes = require("./routes/chart");

require("dotenv").config();

const app = express();

const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:3000";

// ✅ CORS Configuration
const corsOptions = {
  origin: CLIENT_URL,
  methods: ["GET", "POST", "PUT", "DELETE"],
  credentials: true,
};

app.use(cors(corsOptions));
app.use(express.json());

// 🛡️ Passport Middleware
app.use(passport.initialize());
require("./config/passport")(passport);

// 🛢️ Connect to MongoDB
mongoose
  .connect(process.env.MONGO_URI)
  .then(async () => {
    console.log("✅ Connected to MongoDB Atlas");

    await seedDemoExchangeLiquidity();
    //await seedDemoChartHistory();
    
  })
  .catch((err) => console.error("❌ MongoDB connection error:", err));

// 📌 API Routes
const authRoutes = require("./routes/auth");
app.use("/api/auth", authRoutes);

const devRoutes = require("./routes/dev");
app.use("/api/dev", devRoutes);

app.use("/api", chartRoutes);

// ✅ Create HTTP server
const server = http.createServer(app);

// ✅ Attach Socket.io to the same backend server
const io = new Server(server, {
  cors: {
    origin: CLIENT_URL,
    methods: ["GET", "POST"],
    credentials: true,
  },
});

// ✅ Exchange socket handlers
io.on("connection", (socket) => {
  console.log("✅ Exchange socket connected:", socket.id);

  PTXBTCDemo.receiveUserId(socket, io);

  PTXBTCDemo.handleEventsLimitBuy(socket, io);
  PTXBTCDemo.handleEventsLimitSell(socket, io);

  PTXBTCDemo.deleteOrderBuyUserRequest(socket, io);
  PTXBTCDemo.deleteOrderSellUserRequest(socket, io);

  PTXBTCDemo.handleEventsMarketBuy(socket, io);
  PTXBTCDemo.handleEventsMarketSell(socket, io);
  PTXBTCDemo.handleEventsStopLimitBuy(socket, io);
  PTXBTCDemo.handleEventsStopLimitSell(socket, io);

  socket.on("disconnect", () => {
    console.log("❌ Exchange socket disconnected:", socket.id);
  });
});

// ✅ Server Listener
const PORT = process.env.PORT || 5001;

server.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`🔌 Socket.io running on port ${PORT}`);
});
