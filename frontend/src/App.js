import { BrowserRouter as Router, Routes, Route, Link, useLocation, useNavigate } from "react-router-dom";
import { useEffect } from "react";
import Login from "./components/pages/Login";
import Register from "./components/pages/Register";
import Dashboard from "./components/pages/Dashboard";
import Exchange from "./components/pages/Exchange/Exchange";
import EmailVerification from "./components/pages/EmailVerification";
import NewPassword from "./components/pages/NewPassword";
import ProtectedRoute from "./components/ProtectedRoute";
import styles from "./styles/App.module.css";

function Home() {
  const navigate = useNavigate();
  const isLoggedIn = localStorage.getItem("token");

  useEffect(() => {
    if (isLoggedIn) {
      navigate("/dashboard");
    }
  }, [isLoggedIn, navigate]);

  return (
    <div className={styles.box}>
      <h1>Welcome to InfoSwap</h1>
      <h2>Please Login or Register</h2>
      <div className={styles.buttonContainer}>
        <Link to="/login" className={styles.button}>Login</Link>
        <Link to="/register" className={styles.button}>Register</Link>
      </div>
    </div>
  );
}

function App() {
  const location = useLocation();
  const isLoggedIn = localStorage.getItem("token");

  const hiddenNavbarPages = ["/dashboard", "/exchange"];
  const isExchangePage = location.pathname.startsWith("/exchange");

  const showNavbar =
    isLoggedIn &&
    !hiddenNavbarPages.some((path) => location.pathname.startsWith(path)) &&
    !location.pathname.includes("/verify-email");

  return (
    <div className={isExchangePage ? styles.exchangeAppContainer : styles.container}>
      {showNavbar && (
        <nav className={styles.navbar}>
          <Link to="/dashboard" className={styles.navLink}>Dashboard</Link>
          <button 
            className={styles.logoutButton}
            onClick={() => {
              localStorage.removeItem("token");
              localStorage.removeItem("user");
              window.location.href = "/";
            }}
          >
            Logout
          </button>
        </nav>
      )}

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/api/auth/verify-email/:token" element={<EmailVerification />} />
        <Route path="/login" element={<Login />} />
        <Route path="/reset-password/:token" element={<NewPassword />} />
        <Route path="/register" element={<Register />} />
        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route
          path="/exchange/:pair"
          element={
            <ProtectedRoute>
              <Exchange />
            </ProtectedRoute>
          }
        />
      </Routes>
    </div>
  );
}

export default function WrappedApp() {
  return (
    <Router>
      <App />
    </Router>
  );
}
