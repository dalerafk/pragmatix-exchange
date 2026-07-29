import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import Modal from "../../components/items/Modal";
import HamburgerModal from "../../components/items/HamburgerModal";

import styles from "../../styles/Dashboard.module.css";

const Dashboard = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [resendAttempts, setResendAttempts] = useState(0);
  const [countdown, setCountdown] = useState(0);
  const [resendMessage, setResendMessage] = useState("");
  const [isResending, setIsResending] = useState(false);
  const [isHamburgerOpen, setIsHamburgerOpen] = useState(false);

  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    const token = localStorage.getItem("token");

    if (!storedUser || !token) return navigate("/login");

    try {
      const parsedUser = JSON.parse(storedUser);
      if (!parsedUser.id) {
        console.error("Invalid user data.");
        localStorage.clear();
        return navigate("/login");
      }

      (async () => {
        try {
          const res = await fetch(`http://localhost:5001/api/auth/user/${parsedUser.id}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          const data = await res.json();

          if (data.e_verified !== parsedUser.e_verified) {
            parsedUser.e_verified = data.e_verified;
            localStorage.setItem("user", JSON.stringify(parsedUser));
          }

          setUser(parsedUser);
          setIsModalOpen(!data.e_verified);

          let updatedAttempts = data.v_tries;
          let cooldownRemaining = 0;

          if (data.last_v_try) {
            const elapsedSeconds = Math.floor((Date.now() - new Date(data.last_v_try).getTime()) / 1000);

            if (elapsedSeconds >= 86400) {
              updatedAttempts = 0;
            } else {
              cooldownRemaining = Math.max(60 - elapsedSeconds, 0);
            }
          }

          setResendAttempts(updatedAttempts);
          setCountdown(cooldownRemaining);
          localStorage.setItem("resendAttempts", updatedAttempts);
          localStorage.setItem("resendCountdown", cooldownRemaining);
        } catch (error) {
          console.error("Error fetching user data:", error);
        }
      })();
    } catch (error) {
      console.error("Error parsing user data:", error);
      navigate("/login");
    }
  }, [navigate]);

  useEffect(() => {
    if (countdown > 0) {
      const timer = setInterval(() => {
        setCountdown((prev) => {
          if (prev > 1) {
            localStorage.setItem("resendCountdown", prev - 1);
            return prev - 1;
          }
          clearInterval(timer);
          localStorage.removeItem("resendCountdown");
          return 0;
        });
      }, 1000);

      return () => clearInterval(timer);
    }
  }, [countdown]);

  useEffect(() => {
    if (resendMessage) {
      const timer = setTimeout(() => setResendMessage(""), 8000);
      return () => clearTimeout(timer);
    }
  }, [resendMessage]);

  const handleResendVerification = async () => {
    if (resendAttempts >= 5) {
      setResendMessage("You've reached the maximum resend attempts. Please try again later.");
      return;
    }

    if (countdown > 0) {
      setResendMessage(`Please wait ${countdown} seconds before resending.`);
      return;
    }

    setIsResending(true);
    setCountdown(60);

    try {
      const token = localStorage.getItem("token");
      const response = await fetch("http://localhost:5001/api/auth/resend-verification", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ email: user?.email }),
      });

      const data = await response.json();
      setResendMessage(data.msg || "Verification email resent! Check your inbox.");

      const userRes = await fetch(`http://localhost:5001/api/auth/user/${user.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const userData = await userRes.json();
      setResendAttempts(userData.v_tries);
      localStorage.setItem("resendAttempts", userData.v_tries);
    } catch (error) {
      console.error("Error resending verification email:", error);
      setResendMessage("Failed to resend verification email. Please try again.");
    } finally {
      setIsResending(false);
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate("/");
  };

  return (
    <div className={styles.container}>
      {resendMessage && <div className={`${styles.statusMessageContainer} ${styles.show}`}>{resendMessage}</div>}

       {/* Left Section */}
       <div className={styles.leftSection}>
        <h2 className={styles.logo}>Pragmatix</h2>
      </div>

      {/* Right Section */}
      <div className={styles.rightSection}>
        {/* Navbar */}
        <nav className={styles.navbar}>
        {/* Hamburger Button */}
        <div 
         className={`${styles.hamburgerWrapper} ${isHamburgerOpen ? styles.active : ""}`} 
         onClick={() => setIsHamburgerOpen(!isHamburgerOpen)}
        >
          <div className={styles.hamburger}></div>
        </div>
        {/* Hamburger Modal */}
        <HamburgerModal isOpen={isHamburgerOpen} onClose={() => setIsHamburgerOpen(false)} />
          {user ? (
            <span className={styles.username}>Hi, {user?.username}</span>
          ) : (
            <div className={styles.loader}></div>
          )}
          <button className={styles.logoutButton} onClick={handleLogout}>
            Log out
          </button>
        </nav>

        {/* Main Content */}
        <div className={styles.content}>
          <h1>Dashboard</h1>

          {user ? (
            <>
              <p>Welcome, {user.username}!</p>

              <Link to="/exchange/ptx-btc" className={styles.dashboardLink}>
                Go to exchange
              </Link>
            </>
          ) : (
            <div className={styles.loader}></div>
          )}
        </div>
      </div>

      {/* ✅ Use the reusable Modal */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Email Verification Required 📨">
        <p className={styles.boxText}>
          We've sent a verification email to <b>{user?.email}</b>. 
          Please check your inbox to verify your account. 
          If you don’t see it, be sure to check your spam folder!
        </p>

        <p className={styles.resendText}>
          Didn't get a verification link?  
          {isResending ? (
            <span className={styles.disabledResend}>Wait...</span>
          ) : countdown > 0 ? (
            <span className={styles.disabledResend}>Resend in {countdown}s</span>
          ) : resendAttempts < 5 ? (
            <span className={styles.resendLink} onClick={handleResendVerification}>
              Resend Link
            </span>
          ) : (
            <span className={styles.disabledResend}>Too many requests. Please, try again later.</span>
          )}
        </p>
        
      </Modal>
    </div>
  );
};

export default Dashboard;
