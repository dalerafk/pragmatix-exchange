# Pragmatix Exchange

Pragmatix Exchange is a full-stack crypto exchange demo platform built with React, Node.js, Express, MongoDB, and Socket.io.

The project demonstrates a real-time trading interface with an order book, demo balances, limit orders, market orders, stop-limit orders, trade history, matching engine logic, and live candlestick chart updates.

## Features

- User authentication flow
- Protected dashboard routes
- Real-time exchange interface
- PTX/BTC demo trading pair
- Demo wallet balances
- Limit orders
- Market orders
- Stop-limit orders
- Real-time order book
- Buy and sell depth visualization
- Matching engine logic
- Open orders table
- Filled orders table
- Trade history
- 24h market statistics
- Real-time last price updates
- Real-time candlestick chart
- Chart intervals: 1m, 5m, 15m, 30m, 1h, 6h, 12h, 1d
- Demo exchange reset endpoint
- Responsive trading layout

## Tech Stack

### Frontend

- React
- React Router
- Socket.io Client
- Lightweight Charts
- CSS Modules

### Backend

- Node.js
- Express.js
- MongoDB
- Mongoose
- Socket.io
- JWT authentication

## Project Structure

    pragmatix-exchange/
      backend/
        models/
        routes/
        services/
        pairs/
        server.js

      frontend/
        public/
        src/
          components/
          styles/
          App.js
          index.js

## Exchange Module

The exchange module includes a real-time trading interface and backend matching logic.

Main exchange features:

- Real-time order book
- Buy and sell limit orders
- Market order execution
- Stop-limit order triggering
- Demo liquidity seeding
- User balance updates
- Trade execution history
- Live chart candle generation

The matching engine checks compatible buy and sell orders. When prices cross, the backend creates a trade, updates balances, updates the order book, stores chart data, and emits real-time Socket.io events to the frontend.

## Real-Time Trading Flow

    User places order
    → Frontend emits Socket.io event
    → Backend validates balance and order data
    → Order is stored in MongoDB
    → Matching engine checks opposite side liquidity
    → Trade is executed if prices match
    → Balances are updated
    → Trade history is emitted
    → Order book is updated
    → KLINE candle is emitted
    → Frontend chart updates in real time

## Local Setup

### 1. Clone repository

    git clone https://github.com/dalerafk/pragmatix-exchange.git
    cd pragmatix-exchange

### 2. Install backend dependencies

    cd backend
    npm install

### 3. Install frontend dependencies

    cd ../frontend
    npm install

### 4. Create backend environment file

Create this file:

    backend/.env

Example:

    PORT=5001
    MONGO_URI=your_mongodb_connection_string
    JWT_SECRET=your_jwt_secret
    CLIENT_URL=http://localhost:3000

### 5. Create frontend environment file

Create this file:

    frontend/.env

Example:

    REACT_APP_API_URL=http://localhost:5001
    REACT_APP_EXCHANGE_SOCKET_URL=http://localhost:5001

### 6. Run backend

    cd backend
    npm start

Or for development:

    npm run dev

### 7. Run frontend

    cd frontend
    npm start

Frontend runs on:

    http://localhost:3000

Backend runs on:

    http://localhost:5001

## Demo Exchange Reset

The backend includes a development reset route for clearing and reseeding demo exchange data.

    POST /api/dev/reset-exchange

This can reset:

- Open orders
- Stop orders
- Trade history
- Execute history
- Chart history
- Demo balances
- Demo liquidity

## Security Notes

Environment files are intentionally excluded from Git.

Do not commit:

- .env files
- MongoDB URI
- JWT secrets
- API keys
- Production credentials

## Status

This is a portfolio/demo project focused on demonstrating full-stack engineering, real-time systems, trading UI logic, and exchange-like backend architecture.

## Future Improvements

- Add full test coverage
- Add admin dashboard
- Add production deployment guide
- Add Docker support
- Add better chart history aggregation
- Add WebSocket room-based market subscriptions
- Add order validation improvements
- Add CI/CD pipeline

## Author

Built by Daler Mukhitdinov.

GitHub: https://github.com/dalerafk

## Screenshots

### Exchange Window

![Exchange Window](screenshots/exchange-window.png)

### Open Orders

![Open Orders](screenshots/open-orders.png)

### Filled Orders

![Filled Orders](screenshots/filled-orders.png)

### Email Verification

![Email Verification](screenshots/verify-email.png)
