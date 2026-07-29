import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import styles from "../../styles/Register.module.css";

const Register = () => {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [fade, setFade] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    document.body.classList.add("background-login");
    return () => {
      document.body.classList.remove("background-login");
    };
  }, []);

  useEffect(() => {
    if (localStorage.getItem("token")) {
      navigate("/dashboard");
    }
  }, [navigate]);

  const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const handleRegister = async (e) => {
    e.preventDefault();
    setMessage("");

    if (!username.trim() || !email.trim() || !password.trim()) {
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

    if (password.length < 8) {
      setMessage("Password must be at least 8 characters.");
      setFade(false);
      setTimeout(() => setFade(true), 3000);
      setTimeout(() => setMessage(""), 7000);
      return;
    }

    setLoading(true);
    setPassword(""); // Clear password field for security

    try {
      const res = await axios.post("http://localhost:5001/api/auth/register", {
        username,
        email,
        password,
      });

      localStorage.setItem("token", res.data.token);
      localStorage.setItem("user", JSON.stringify(res.data.user));
      navigate("/dashboard");
    } catch (error) {
      setMessage(error.response?.data?.msg || "Registration failed");
      setFade(false);
      setTimeout(() => setFade(true), 3000);
      setTimeout(() => setMessage(""), 7000);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      {message && (
        <div className={`${styles.popup} ${fade ? styles.fadeOut : ""}`}>
          {message}
        </div>
      )}
      <h2 className={styles.boxTitle}>Register</h2>
      <form onSubmit={handleRegister}>
        <input
          type="text"
          placeholder="Name"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
          autoFocus
        />
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          type="password"
          placeholder="Password (min 8 characters)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <button
          type="submit"
          disabled={loading}
          className={`${loading ? styles.disabledButton : ""} ${message ? styles.bounce : ""}`}
        >
          {loading ? "Wait..." : "Register"}
        </button>
        <div className={styles.HaveAccountBlock}>
          <p>Already have an account? <a className={styles.HaveAccountBlock__link} href="/login">Log in</a></p>
        </div>
      </form>
    </div>
  );
};

export default Register;
