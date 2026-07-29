import { useEffect, useState, useRef } from "react";
import { useParams } from "react-router-dom";
import styles from "../../styles/Verification.module.css";

const EmailVerification = () => {
  const { token } = useParams();
  const [status, setStatus] = useState({ loading: true, message: "", success: false });

  const hasFetched = useRef(false); // ✅ Prevents multiple fetch calls

  useEffect(() => {
    if (hasFetched.current) return; // ✅ Ensure API is called only once
    hasFetched.current = true; // ✅ Mark as fetched

    const verifyEmail = async () => {
      try {
        const response = await fetch(`http://localhost:5001/api/auth/verify-email/${token}`);
        const data = await response.json();
        setStatus({ loading: false, message: data.message, success: data.success });
      } catch (error) {
        setStatus({ loading: false, message: "Something went wrong! Please try again.", success: false });
      }
    };

    verifyEmail();
  }, [token]); // ✅ No need for extra dependencies

  return (
    <div className={styles.container}>
      {status.loading ? (
        <p className={styles.loading}>Verifying your email...</p>
      ) : (
        <div className={styles.messageBox}>
          <p className={status.success ? styles.success : styles.error}>{status.message}</p>
          <div className={styles.linkContainer}>
            <a onClick={() => window.close()} className={styles.link} href="/">Close Page</a>
            </div>
        </div>
      )}
    </div>
  );
};

export default EmailVerification;
