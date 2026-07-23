"use client";

import React, { forwardRef } from "react";
import { motion, HTMLMotionProps } from "framer-motion";
import { motionTokens } from "@/tokens/motion";

export type BadgeVariant = "default" | "secondary" | "outline" | "success" | "warning" | "error" | "info";
export type BadgeSize = "sm" | "md" | "lg";

export interface BadgeProps extends Omit<HTMLMotionProps<"span">, "size"> {
  variant?: BadgeVariant;
  size?: BadgeSize;
  dot?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  isLoading?: boolean;
  animateOnMount?: boolean;
}

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(({
  children,
  variant = "default",
  size = "md",
  dot = false,
  leftIcon,
  rightIcon,
  isLoading = false,
  animateOnMount = false,
  className = "",
  role,
  ...props
}, ref) => {
  // --- Variant Stil Haritası (Sıfır Hardcoded Renk, %100 Token Tabanlı) ---
  const variantStyles: Record<BadgeVariant, string> = {
    default: `
      bg-[var(--primary)] 
      text-white
    `,
    secondary: `
      bg-[var(--bg-surface-hover)] 
      text-[var(--text-primary)]
      border border-[var(--border-default)]
    `,
    outline: `
      bg-transparent 
      text-[var(--text-primary)]
      border border-[var(--border-default)]
    `,
    success: `
      bg-[var(--success)]/10 
      text-[var(--success)]
      border border-[var(--success)]/20
    `,
    warning: `
      bg-[var(--warning)]/10 
      text-[var(--warning)]
      border border-[var(--warning)]/20
    `,
    error: `
      bg-[var(--error)]/10 
      text-[var(--error)]
      border border-[var(--error)]/20
    `,
    info: `
      bg-[var(--info)]/10 
      text-[var(--info)]
      border border-[var(--info)]/20
    `,
  };

  // --- Dot Renk Haritası ---
  const dotStyles: Record<BadgeVariant, string> = {
    default: "bg-white",
    secondary: "bg-[var(--text-primary)]",
    outline: "bg-[var(--text-primary)]",
    success: "bg-[var(--success)]",
    warning: "bg-[var(--warning)]",
    error: "bg-[var(--error)]",
    info: "bg-[var(--info)]",
  };

  // --- Boyut Haritası ve İkon Ölçeklendirme ---
  const sizeStyles: Record<BadgeSize, { container: string; icon: string }> = {
    sm: { container: "h-[var(--space-5)] px-[var(--space-2)] text-[11px] gap-[var(--space-1)]", icon: "w-3 h-3" },
    md: { container: "h-[var(--space-6)] px-[var(--space-2_5)] text-xs gap-[var(--space-1_5)]", icon: "w-3.5 h-3.5" },
    lg: { container: "h-[var(--space-7)] px-[var(--space-3)] text-sm gap-[var(--space-2)]", icon: "w-4 h-4" },
  };

  const currentSize = sizeStyles[size];

  // Performans Optimizasyonu: Listelerde binlerce render yükünü önlemek için opsiyonel entrance animation
  const motionProps = animateOnMount ? {
    initial: { opacity: 0, scale: 0.95 },
    animate: { opacity: 1, scale: 1 },
    transition: {
      duration: motionTokens.duration.fast,
      ease: motionTokens.ease.standard,
    },
  } : {};

  return (
    <motion.span
      ref={ref}
      role={role}
      aria-busy={isLoading}
      {...motionProps}
      className={`
        inline-flex items-center justify-center font-medium
        rounded-[var(--radius-full)] select-none whitespace-nowrap
        transition-colors will-change-transform min-w-0
        ${variantStyles[variant]}
        ${currentSize.container}
        ${className}
      `}
      {...props}
    >
      {/* Yükleniyor Spinner (Foundation Animation Token SSOT) */}
      {isLoading ? (
        <span 
          className={`shrink-0 text-current inline-block ${currentSize.icon}`} 
          style={{ animation: "var(--animation-spin)" }}
        >
          <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
        </span>
      ) : dot ? (
        <span 
          className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotStyles[variant]}`} 
          aria-hidden="true" 
        />
      ) : null}

      {/* Sol İkon */}
      {leftIcon && !isLoading && (
        <span className={`inline-flex shrink-0 items-center justify-center ${currentSize.icon}`}>
          {leftIcon}
        </span>
      )}

      {/* İçerik (Taşma Güvenliği: truncate ve min-w-0) */}
      <span className="truncate min-w-0">{children}</span>

      {/* Sağ İkon */}
      {rightIcon && !isLoading && (
        <span className={`inline-flex shrink-0 items-center justify-center ${currentSize.icon}`}>
          {rightIcon}
        </span>
      )}
    </motion.span>
  );
});

Badge.displayName = "Badge";
