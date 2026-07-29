import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import axios from "axios";
import styles from "../../styles/NewPassword.module.css"; // Import styles

const NewPassword = () => {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState(""); // ❌ Error message
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false); // ✅ Track success state
  const [bounce, setBounce] = useState(false); // 🔹 Bounce state for error
  const { token } = useParams(); // Get the token from URL

  useEffect(() => {
    document.body.classList.add("background-login");
    return () => {
      document.body.classList.remove("background-login");
    };
  }, []);

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage(""); // Clear previous errors

    if (newPassword !== confirmPassword) {
      setErrorMessage("Passwords do not match!");
      triggerBounce(); // 🔹 Trigger bounce effect
      setLoading(false);
      setTimeout(() => setErrorMessage(""), 5000); // Auto-hide error after 5s
      return;
    }

    try {
      await axios.post(
        `http://localhost:5001/api/auth/reset-password/${token}`,
        { newPassword },
        { headers: { "Content-Type": "application/json" } }
      );

      setSuccess(true); // ✅ Hide form and show success message
    } catch (error) {
      setErrorMessage(error.response?.data?.msg || "Something went wrong"); // ❌ Red error message
      triggerBounce(); // 🔹 Trigger bounce effect
      setTimeout(() => setErrorMessage(""), 5000); // Auto-hide error after 5s
    } finally {
      setLoading(false);
    }
  };

  // 🔹 Bounce Effect Trigger
  const triggerBounce = () => {
    setBounce(true);
    setTimeout(() => setBounce(false), 300); // Reset bounce after 300ms
  };

  return (
    <div className={styles.container}>
      {/* ❌ Error Message (Red Box) */}
      {errorMessage && <div className={styles.popup}>{errorMessage}</div>}

      {success ? (
        // ✅ Success Message (Shown after reset)
        <div className={styles.successBox}>
          <h2>Password Reset Successfully 🎉</h2>
          <p>You can now log in with your new password.</p>
          <a className={styles.loginLink} href="/login">Go to login</a>
        </div>
      ) : (
        // ✅ Show Form if password reset isn't completed
        <>
          <h2 className={styles.boxTitle}>Reset Password</h2>
          <form onSubmit={handleResetPassword}>
            <input
              type="password"
              placeholder="New Password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              autoFocus
            />
            <input
              type="password"
              placeholder="Confirm New Password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
            <button
              type="submit"
              disabled={loading}
              className={`${styles.bounceButton} ${loading ? styles.disabledButton : ""} ${bounce ? styles.bounce : ""}`}
            >
              {loading ? "Updating..." : "Reset Password"}
            </button>
          </form>
        </>
      )}
    </div>
  );
};

export default NewPassword;
