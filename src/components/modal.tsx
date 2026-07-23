"use client";

import React, { forwardRef, createContext, useContext, useEffect, useRef, useId, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence, HTMLMotionProps } from "framer-motion";
import { motionTokens } from "@/tokens/motion";
import { useControllableState } from "@/hooks/useControllableState";
import { mergeRefs } from "@/utils/mergeRefs";

export type ModalSize = "sm" | "md" | "lg" | "xl" | "full";
export type FooterAlign = "start" | "center" | "end" | "between";

interface ModalContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
  titleId: string;
  descriptionId: string;
  preventClose: boolean;
}

const ModalContext = createContext<ModalContextValue | null>(null);

const useModalContext = () => {
  const context = useContext(ModalContext);
  if (!context) {
    throw new Error("Modal subcomponents must be used within <Modal>");
  }
  return context;
};

// --- 1. Modal Root (Controlled & Uncontrolled State Yönetimi) ---
export interface ModalProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  preventClose?: boolean;
  children: React.ReactNode;
}

const ModalRoot: React.FC<ModalProps> = ({
  open: propOpen,
  defaultOpen = false,
  onOpenChange,
  preventClose = false,
  children,
}) => {
  const [open, setOpen] = useControllableState({
    value: propOpen,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
  });

  const titleId = useId();
  const descriptionId = useId();

  return (
    <ModalContext.Provider value={{ open: !!open, setOpen, titleId, descriptionId, preventClose }}>
      {children}
    </ModalContext.Provider>
  );
};

ModalRoot.displayName = "Modal";

// --- 2. Modal Trigger ---
export interface ModalTriggerProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean;
}

const ModalTrigger = forwardRef<HTMLButtonElement, ModalTriggerProps>(({
  onClick,
  children,
  ...props
}, ref) => {
  const { setOpen } = useModalContext();

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    setOpen(true);
    onClick?.(e);
  };

  return (
    <button ref={ref} type="button" onClick={handleClick} {...props}>
      {children}
    </button>
  );
});

ModalTrigger.displayName = "Modal.Trigger";

// --- 3. Modal Portal ---
export interface ModalPortalProps {
  children: React.ReactNode;
  container?: HTMLElement | null;
}

const ModalPortal: React.FC<ModalPortalProps> = ({ children, container }) => {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || typeof window === "undefined") return null;

  return createPortal(children, container || document.body);
};

ModalPortal.displayName = "Modal.Portal";

// --- 4. Modal Overlay (Backdrop) ---
export interface ModalOverlayProps extends React.HTMLAttributes<HTMLDivElement> {}

const ModalOverlay = forwardRef<HTMLDivElement, ModalOverlayProps>(({
  className = "",
  onClick,
  ...props
}, ref) => {
  const { open, setOpen, preventClose } = useModalContext();

  const handleOverlayClick = (e: React.MouseEvent<HTMLDivElement>) => {
    onClick?.(e);
    if (!preventClose) {
      setOpen(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={ref}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{
            duration: motionTokens.duration.normal,
            ease: motionTokens.ease.standard,
          }}
          onClick={handleOverlayClick}
          className={`fixed inset-0 bg-black/60 will-change-[opacity] ${className}`}
          style={{
            zIndex: "var(--z-backdrop)",
            backdropFilter: `blur(${motionTokens.blur.md})`,
          }}
          {...props}
        />
      )}
    </AnimatePresence>
  );
});

ModalOverlay.displayName = "Modal.Overlay";

// --- 5. Modal Content (Focus Trap & Scroll Lock Entegreli) ---
export interface ModalContentProps extends HTMLMotionProps<"div"> {
  size?: ModalSize;
  closeOnEsc?: boolean;
}

const ModalContent = forwardRef<HTMLDivElement, ModalContentProps>(({
  size = "md",
  closeOnEsc = true,
  className = "",
  children,
  ...props
}, ref) => {
  const { open, setOpen, titleId, descriptionId, preventClose } = useModalContext();
  const contentRef = useRef<HTMLDivElement>(null);
  const previousActiveElement = useRef<HTMLElement | null>(null);

  // 1. Scroll Lock & Focus Management
  useEffect(() => {
    if (open) {
      previousActiveElement.current = document.activeElement as HTMLElement;
      document.body.style.overflow = "hidden";
      
      const timer = setTimeout(() => {
        contentRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    } else {
      document.body.style.overflow = "";
      previousActiveElement.current?.focus();
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  // 2. ESC Tuşu Dinleyicisi
  useEffect(() => {
    if (!open || !closeOnEsc) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !preventClose) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, closeOnEsc, preventClose, setOpen]);

  // 3. Focus Trap (Tab & Shift+Tab Döngüsü)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Tab" || !contentRef.current) return;

    const focusableElements = contentRef.current.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    if (focusableElements.length === 0) return;

    const firstElement = focusableElements[0] as HTMLElement;
    const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;

    if (e.shiftKey) {
      if (document.activeElement === firstElement) {
        lastElement.focus();
        e.preventDefault();
      }
    } else {
      if (document.activeElement === lastElement) {
        firstElement.focus();
        e.preventDefault();
      }
    }
  };

  const sizeStyles: Record<ModalSize, string> = {
    sm: "max-w-md",
    md: "max-w-lg",
    lg: "max-w-2xl",
    xl: "max-w-4xl",
    full: "max-w-[95vw] h-[95vh]",
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 flex items-center justify-center p-[var(--space-4)] select-none pointer-events-none">
          <motion.div
            ref={mergeRefs(ref, contentRef)}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={descriptionId}
            tabIndex={-1}
            onKeyDown={handleKeyDown}
            initial={{ opacity: 0, scale: 0.95, y: motionTokens.translate?.yExit || 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: motionTokens.translate?.yExit || 8 }}
            transition={{
              duration: motionTokens.duration.normal,
              ease: motionTokens.ease.emphasized,
            }}
            className={`
              pointer-events-auto relative w-full ${sizeStyles[size]}
              bg-[var(--bg-surface)] text-[var(--text-primary)]
              border border-[var(--border-default)]
              rounded-[var(--radius-xl)] shadow-[var(--shadow-xl)]
              flex flex-col overflow-hidden focus:outline-none will-change-transform
              ${className}
            `}
            style={{ zIndex: "var(--z-modal)" }}
            {...props}
          >
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
});

ModalContent.displayName = "Modal.Content";

// --- 6. Modal Header & Actions ---
export interface ModalHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
  actions?: React.ReactNode;
}

const ModalHeader = forwardRef<HTMLDivElement, ModalHeaderProps>(({
  className = "",
  children,
  actions,
  ...props
}, ref) => (
  <div
    ref={ref}
    className={`flex items-center justify-between px-[var(--space-6)] py-[var(--space-4)] border-b border-[var(--border-default)] ${className}`}
    {...props}
  >
    <div className="flex flex-col gap-[var(--space-1)]">{children}</div>
    {actions && <div className="flex items-center gap-[var(--space-2)]">{actions}</div>}
  </div>
));
ModalHeader.displayName = "Modal.Header";

// --- 7. Modal Title ---
export interface ModalTitleProps extends React.HTMLAttributes<HTMLHeadingElement> {}

const ModalTitle = forwardRef<HTMLHeadingElement, ModalTitleProps>(({
  className = "",
  children,
  ...props
}, ref) => {
  const { titleId } = useModalContext();
  return (
    <h2
      ref={ref}
      id={titleId}
      className={`text-lg font-semibold tracking-tight text-[var(--text-primary)] ${className}`}
      {...props}
    >
      {children}
    </h2>
  );
});
ModalTitle.displayName = "Modal.Title";

// --- 8. Modal Description ---
export interface ModalDescriptionProps extends React.HTMLAttributes<HTMLParagraphElement> {}

const ModalDescription = forwardRef<HTMLParagraphElement, ModalDescriptionProps>(({
  className = "",
  children,
  ...props
}, ref) => {
  const { descriptionId } = useModalContext();
  return (
    <p
      ref={ref}
      id={descriptionId}
      className={`text-xs text-[var(--text-muted)] ${className}`}
      {...props}
    >
      {children}
    </p>
  );
});
ModalDescription.displayName = "Modal.Description";

// --- 9. Modal Close Button ---
export const ModalClose = forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement>>(({
  className = "",
  onClick,
  ...props
}, ref) => {
  const { setOpen, preventClose } = useModalContext();
  
  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    onClick?.(e);
    if (!preventClose) {
      setOpen(false);
    }
  };

  return (
    <button
      ref={ref}
      type="button"
      onClick={handleClick}
      aria-label="Close modal"
      className={`
        p-[var(--space-2)] rounded-[var(--radius-md)]
        text-[var(--text-muted)] hover:text-[var(--text-primary)]
        hover:bg-[var(--bg-surface-hover)] transition-colors
        focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]
        ${className}
      `}
      {...props}
    >
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
      </svg>
    </button>
  );
});
ModalClose.displayName = "Modal.Close";

// --- 10. Modal Body ---
export interface ModalBodyProps extends React.HTMLAttributes<HTMLDivElement> {}

const ModalBody = forwardRef<HTMLDivElement, ModalBodyProps>(({
  className = "",
  children,
  ...props
}, ref) => (
  <div
    ref={ref}
    className={`p-[var(--space-6)] overflow-y-auto max-h-[70vh] text-sm text-[var(--text-primary)] ${className}`}
    {...props}
  >
    {children}
  </div>
));
ModalBody.displayName = "Modal.Body";

// --- 11. Modal Footer (Hizalama Seçenekleri ile) ---
export interface ModalFooterProps extends React.HTMLAttributes<HTMLDivElement> {
  align?: FooterAlign;
}

const ModalFooter = forwardRef<HTMLDivElement, ModalFooterProps>(({
  align = "end",
  className = "",
  children,
  ...props
}, ref) => {
  const alignStyles: Record<FooterAlign, string> = {
    start: "justify-start",
    center: "justify-center",
    end: "justify-end",
    between: "justify-between",
  };

  return (
    <div
      ref={ref}
      className={`flex items-center ${alignStyles[align]} gap-[var(--space-3)] px-[var(--space-6)] py-[var(--space-4)] border-t border-[var(--border-default)] bg-[var(--bg-surface-hover)]/50 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
});
ModalFooter.displayName = "Modal.Footer";

// --- Namespace Assignment (Radix Style API) ---
export const Modal = Object.assign(ModalRoot, {
  Trigger: ModalTrigger,
  Portal: ModalPortal,
  Overlay: ModalOverlay,
  Content: ModalContent,
  Header: ModalHeader,
  Title: ModalTitle,
  Description: ModalDescription,
  Close: ModalClose,
  Body: ModalBody,
  Footer: ModalFooter,
});
