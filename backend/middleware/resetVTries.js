const User = require("../models/User");

const resetVTries = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user) return res.status(404).json({ msg: "User not found" });

    // ✅ If last_v_try exists, check if 24 hours have passed
    if (user.last_v_try) {
      const hoursSinceLastTry = (Date.now() - new Date(user.last_v_try)) / (1000 * 60 * 60);

      if (hoursSinceLastTry >= 24) {
        // ✅ Reset v_tries if more than 24 hours have passed
        user.v_tries = 0;
        user.last_v_try = null;
        await user.save();
      }
    }

    next(); // ✅ Continue with the next middleware/controller
  } catch (error) {
    console.error("Error in resetVTries middleware:", error);
    res.status(500).json({ msg: "Server error" });
  }
};

module.exports = resetVTries;
