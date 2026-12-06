import { useEffect, useRef } from 'react';
import { IconButton } from './Button';
import Button from './Button';

// Accessible dialog built on <dialog>: Esc closes, focus is trapped by the browser.
export const Modal = ({ open, title, subtitle, onClose, children, footer, width = 520 }) => {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="modal"
      style={{ maxWidth: width }}
      onCancel={(e) => {
        e.preventDefault();
        onClose?.();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose?.();
      }}
    >
      {open && (
        <div className="modal-inner">
          <header className="modal-header">
            <div>
              <h3>{title}</h3>
              {subtitle && <p className="card-subtitle">{subtitle}</p>}
            </div>
            <IconButton icon="close" label="Close" onClick={onClose} />
          </header>
          <div className="modal-body">{children}</div>
          {footer && <footer className="modal-footer">{footer}</footer>}
        </div>
      )}
    </dialog>
  );
};

// Replacement for the mobile Alert.alert(title, msg, [Cancel, Confirm]).
export const ConfirmDialog = ({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  tone = 'primary',
  loading,
  onConfirm,
  onCancel,
}) => (
  <Modal
    open={open}
    title={title}
    onClose={onCancel}
    width={420}
    footer={
      <>
        <Button variant="soft" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant={tone === 'danger' ? 'danger' : 'primary'} loading={loading} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </>
    }
  >
    <p className="text-secondary">{message}</p>
  </Modal>
);

export default Modal;
