const Balance = require("../models/Balance");

async function getOrCreateBalance(userId) {
  let balance = await Balance.findOne({ userId });

  if (!balance) {
    balance = await Balance.create({
      userId,
      ptx: 100000,
      btc: 0.5,
    });
  }

  return balance;
}

async function updateBalance(userId, updates) {
  const balance = await getOrCreateBalance(userId);

  Object.entries(updates).forEach(([key, value]) => {
    balance[key] = value;
  });

  await balance.save();

  return balance;
}

async function incrementBalance(userId, increments) {
  const balance = await getOrCreateBalance(userId);

  Object.entries(increments).forEach(([key, value]) => {
    balance[key] = Number(balance[key] || 0) + Number(value || 0);
  });

  await balance.save();

  return balance;
}

module.exports = {
  getOrCreateBalance,
  updateBalance,
  incrementBalance,
};