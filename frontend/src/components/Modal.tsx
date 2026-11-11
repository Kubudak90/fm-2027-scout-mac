import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface ModalProps {
  onClose: () => void;
  /** Tailwind classes for the panel (width, background, border...). */
  panelClassName?: string;
  /** Close when the dimmed backdrop is clicked (default: true). */
  closeOnBackdrop?: boolean;
  children: React.ReactNode;
}

/**
 * Viewport-level dialog. Rendered through a portal into <body> so that an
 * ancestor with backdrop-filter/transform (e.g. the blurred header) can never
 * become the containing block and push the dialog outside the window.
 * The panel never grows taller than the window; callers scroll their body.
 */
export const Modal: React.FC<ModalProps> = ({
  onClose,
  panelClassName = 'max-w-lg bg-slate-900 border border-slate-700',
  closeOnBackdrop = true,
  children,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (closeOnBackdrop && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={`w-full max-h-[calc(100vh-2rem)] flex flex-col rounded-2xl shadow-2xl overflow-hidden ${panelClassName}`}
      >
        {children}
      </div>
    </div>,
    document.body
  );
};

interface ModalHeaderProps {
  icon?: React.ReactNode;
  title: React.ReactNode;
  onClose: () => void;
}

export const ModalHeader: React.FC<ModalHeaderProps> = ({ icon, title, onClose }) => (
  <div className="flex items-center justify-between gap-3 px-5 h-14 border-b border-slate-800 shrink-0">
    <h3 className="font-bold text-sm flex items-center gap-2 text-white min-w-0">
      {icon}
      <span className="truncate">{title}</span>
    </h3>
    <ModalCloseButton onClose={onClose} />
  </div>
);

export const ModalCloseButton: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <button
    onClick={onClose}
    title="Kapat (Esc)"
    aria-label="Kapat"
    className="w-8 h-8 rounded-lg bg-slate-800/80 text-slate-400 hover:text-white hover:bg-slate-700 flex items-center justify-center shrink-0 transition"
  >
    <X className="w-4 h-4" />
  </button>
);
