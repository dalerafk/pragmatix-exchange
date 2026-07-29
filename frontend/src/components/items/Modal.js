import { useState, useEffect } from "react";
import styles from "../../styles/Modal.module.css"; 

const Modal = ({ isOpen, onClose, title, children }) => {
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (!isOpen) setClosing(false);
  }, [isOpen]);

  const handleClose = () => {
    setClosing(true);
    setTimeout(onClose, 500); // Wait for animation to complete before removing modal
  };

  return isOpen ? (
    <div className={`${styles.overlay} ${closing ? styles.fadeOut : styles.fadeIn}`} onClick={handleClose}>
      <div className={`${styles.modal} ${closing ? styles.dropBack : styles.dropIn}`} onClick={(e) => e.stopPropagation()}>
        <button className={styles.closeButton} onClick={handleClose}></button>
        {title && <h2>{title}</h2>}
        {children}
      </div>
    </div>
  ) : null;
};

export default Modal;
