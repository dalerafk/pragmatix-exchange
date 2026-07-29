import styles from "../../styles/HamburgerModal.module.css";

const HamburgerModal = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const handleOutsideClick = (event) => {
    if (event.currentTarget === event.target) {
      onClose();
    }
  };

  return (
    <div className={styles.wrapper} onClick={handleOutsideClick}>
      <div
        className={styles.modalOverlay}
        onClick={(event) => event.stopPropagation()}
      >
        <div className={styles.modalContent}>
          <nav className={styles.navLinks}>
            <a href="/about" className={styles.modalLink} onClick={onClose}>
              About
            </a>

            <a href="/roadmap" className={styles.modalLink} onClick={onClose}>
              Roadmap
            </a>

            <a href="/questions" className={styles.modalLink} onClick={onClose}>
              Questions
            </a>

            <a href="/help" className={styles.modalLink} onClick={onClose}>
              Help
            </a>
          </nav>
        </div>
      </div>
    </div>
  );
};

export default HamburgerModal;