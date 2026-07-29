import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import Modal from "../../components/items/Modal";
import styles from "../../styles/Login.module.css";

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [fade, setFade] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetMessage, setResetMessage] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [resetSuccess, setResetSuccess] = useState(false);
  const [resetBounce, setResetBounce] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    document.body.classList.add("background-login");
    return () => document.body.classList.remove("background-login");
  }, []);

  useEffect(() => {
    if (localStorage.getItem("token")) {
      navigate("/dashboard");
    }
  }, [navigate]);

  useEffect(() => {
    if (resetMessage) {
      const timer = setTimeout(() => setResetMessage(""), 8000);
      return () => clearTimeout(timer);
    }
  }, [resetMessage]);

  const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const handleLogin = async (e) => {
    e.preventDefault();
    setMessage("");
    
    if (!email || !password) {
      setMessage("Please fill in all fields.");
      setFade(false);
      setTimeout(() => setFade(true), 3000);
      setTimeout(() => setMessage(""), 7000);
      return;
    }
  
    if (!isValidEmail(email)) {
      setMessage("Please enter a valid email.");
      setFade(false);
      setTimeout(() => setFade(true), 3000);
      setTimeout(() => setMessage(""), 7000);
      return;
    }
  
    setLoading(true);
    setPassword(""); // Clear password field for security
  
    try {
      const { data } = await axios.post("http://localhost:5001/api/auth/login", {
        email,
        password,
      });
  
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      navigate("/dashboard");
    } catch (error) {
      setMessage(error.response?.data?.msg || "Login failed");
      setFade(false);
      setTimeout(() => setFade(true), 3000);
      setTimeout(() => setMessage(""), 7000);
    } finally {
      setLoading(false);
    }
  };
  
  const handleResetRequest = async () => {
    setResetMessage("");
  
    if (!resetEmail.trim()) {
      setResetMessage("Please enter your email.");
      triggerResetBounce();
      return;
    }
  
    if (!isValidEmail(resetEmail)) {
      setResetMessage("Please enter a valid email.");
      triggerResetBounce();
      return;
    }
  
    setResetLoading(true);
  
    try {
      const { data } = await axios.post("http://localhost:5001/api/auth/forgot-password", {
        email: resetEmail,
      });
      setResetMessage(data.msg || "Reset link sent! Check your email");
      setResetSuccess(true);
    } catch (error) {
      setResetMessage(error.response?.data?.msg || "Error sending reset link.");
      triggerResetBounce();
    } finally {
      setResetLoading(false);
    }
  };  

  const triggerResetBounce = () => {
    setResetBounce(true);
    setTimeout(() => setResetBounce(false), 300); // Bounce effect duration
  };

  return (
    <div className={styles.container}>
      {resetMessage && (
        <div className={`${styles.statusMessageContainer} ${styles.show}`}>
          {resetMessage}
        </div>
      )}

      {message && (
        <div className={`${styles.popup} ${fade ? styles.fadeOut : ""}`}>
          {message}
        </div>
      )}

      <h2 className={styles.boxTitle}>Log in</h2>
      <form onSubmit={handleLogin}>
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoFocus
        />
        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <button
          type="submit"
          disabled={loading}
          className={`${loading ? styles.disabledButton : ""} ${message ? styles.bounce : ""}`}
        >
          {loading ? "Wait..." : "Log in"}
        </button>
        <a className={styles.forgotLink} onClick={() => setIsModalOpen(true)} href="#?">
          Forgot password?
        </a>
        <div className={styles.NewAccountBlock}>
          <p>Don't have an account? <a className={styles.NewAccountBlock__link} href="/register">Sign up!</a></p>
        </div>
      </form>

      {/* ✅ Forgot Password Modal */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)}>
        <h2 className={styles.boxTitle}>Reset Password</h2>
        {resetSuccess ? (
          <p className={styles.successMessage}>
          Your password recovery request has been received. 
          You'll receive an email with instructions shortly. 
          If you don't see it, please check your spam folder.
          
          <button className={styles.closeModalButton} onClick={() => setIsModalOpen(false)}>
            OK
          </button>

          </p>
        ) : (
          <>
            <p>Enter your email address to receive a password reset link.</p>
            <input
              type="email"
              placeholder="Your email"
              className={styles.inputField}
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              required
              pattern="[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}"
              title="Please enter a valid email address"
            />
            <button
              className={`${styles.resetButton} ${resetLoading ? styles.disabledButton : ""} ${resetBounce ? styles.bounce : ""}`}
              onClick={handleResetRequest}
              disabled={resetLoading}
            >
              {resetLoading ? "Sending..." : "Send Reset Link"}
            </button>
          </>
        )}
      </Modal>
    </div>
  );
};

export default Login;
