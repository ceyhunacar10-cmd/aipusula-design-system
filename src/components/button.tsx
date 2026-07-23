"use client";

import React, { forwardRef } from "react";
import { motion, HTMLMotionProps } from "framer-motion";
import { motionTokens } from "@/tokens/motion";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

interface BaseButtonProps extends Omit<HTMLMotionProps<"button">, "size"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  isDisabled?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  loadingLabel?: string;
  type?: "button" | "submit" | "reset";
}

// 👑 Legendary Type Safety: Icon-only butonlar için WCAG gereği aria-label zorunluluğu (Compile-time)
export type ButtonProps = BaseButtonProps & (
  | { isIconOnly?: false; "aria-label"?: string }
  | { isIconOnly: true; "aria-label": string }
);

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(({
  children,
  variant = "primary",
  size = "md",
  isLoading = false,
  isDisabled = false,
  leftIcon,
  rightIcon,
  isIconOnly = false,
  loadingLabel = "Loading...",
  type = "button",
  className = "",
  onClick,
  disabled,
  ...props
}, ref) => {
  
  const effectiveDisabled = isDisabled || isLoading || disabled;

  // --- Variant Stil Haritası (Sıfır Fallback, %100 Token Tabanlı) ---
  const variantStyles: Record<ButtonVariant, string> = {
    primary: `
      bg-[var(--primary)] text-white 
      shadow-[var(--shadow-sm)] 
      hover:opacity-95 
      active:opacity-90
    `,
    secondary: `
      bg-[var(--bg-surface)] text-[var(--text-primary)] 
      border border-[var(--border-default)] 
      shadow-[var(--shadow-2xs)]
      hover:bg-[var(--bg-surface-hover)] 
      dark:bg-[var(--bg-surface)] dark:text-[var(--text-primary)] 
      dark:border-[var(--border-default)] dark:hover:bg-[var(--bg-surface-hover)]
    `,
    ghost: `
      bg-transparent text-[var(--text-primary)] 
      hover:bg-[var(--bg-surface-hover)] 
      dark:text-[var(--text-primary)] dark:hover:bg-[var(--bg-surface-hover)]
    `,
    danger: `
      bg-[var(--error)] text-white 
      shadow-[var(--shadow-sm)] 
      hover:opacity-95 
      active:opacity-90
    `,
  };

  // --- Boyut Haritası (Spacing Token Entegreli) ---
  const sizeStyles: Record<ButtonSize, string> = {
    sm: isIconOnly 
      ? "w-[var(--space-8)] h-[var(--space-8)] p-0 text-xs" 
      : "h-[var(--space-8)] px-[var(--space-3)] text-xs gap-[var(--space-1_5)]",
    md: isIconOnly 
      ? "w-[var(--space-10)] h-[var(--space-10)] p-0 text-sm" 
      : "h-[var(--space-10)] px-[var(--space-4)] text-sm gap-[var(--space-2)]",
    lg: isIconOnly 
      ? "w-[var(--space-12)] h-[var(--space-12)] p-0 text-base" 
      : "h-[var(--space-12)] px-[var(--space-6)] text-base gap-[var(--space-2_5)]",
  };

  return (
    <motion.button
      ref={ref}
      type={type}
      disabled={effectiveDisabled}
      aria-disabled={effectiveDisabled}
      aria-busy={isLoading}
      whileHover={effectiveDisabled ? undefined : { scale: motionTokens.scale.hover }}
      whileTap={effectiveDisabled ? undefined : { scale: motionTokens.scale.press }}
      transition={{
        duration: motionTokens.duration.fast,
        ease: motionTokens.ease.standard,
      }}
      className={`
        relative inline-flex items-center justify-center font-medium 
        rounded-[var(--radius-md)] select-none whitespace-nowrap
        transition-colors
        focus-visible:outline-none 
        focus-visible:ring-[var(--focus-ring-width,2px)] 
        focus-visible:ring-[var(--primary)] 
        focus-visible:ring-offset-[var(--focus-ring-offset,2px)]
        disabled:opacity-[var(--opacity-disabled)] disabled:cursor-not-allowed disabled:pointer-events-none
        will-change-transform
        ${variantStyles[variant]}
        ${sizeStyles[size]}
        ${className}
      `}
      style={{
        transitionDuration: "var(--duration-fast)",
        transitionTimingFunction: "var(--ease-standard)"
      }}
      onClick={effectiveDisabled ? undefined : onClick}
      {...props}
    >
      {/* Loading State & Screen Reader Announcement */}
      {isLoading && (
        <span className="absolute inset-0 flex items-center justify-center bg-inherit rounded-[var(--radius-md)] z-10">
          <span className="sr-only">{loadingLabel}</span>
          <span 
            className="h-4 w-4 text-current inline-block"
            style={{ animation: "var(--animation-spin)" }}
          >
            <svg
              className="w-full h-full"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
          </span>
        </span>
      )}

      {/* Content Layout */}
      <span className={`inline-flex items-center justify-center gap-inherit ${isLoading ? "opacity-0" : "opacity-100"}`}>
        {leftIcon && <span className="inline-flex shrink-0">{leftIcon}</span>}
        {!isIconOnly && children}
        {rightIcon && <span className="inline-flex shrink-0">{rightIcon}</span>}
      </span>
    </motion.button>
  );
});

Button.displayName = "Button";
