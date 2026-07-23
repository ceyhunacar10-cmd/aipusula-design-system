"use client";

import React, { forwardRef, useId, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { motionTokens } from "@/tokens/motion";

export type ValidationState = "default" | "error" | "success" | "warning";
export type SwitchSize = "sm" | "md" | "lg";

export interface SwitchProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "size"> {
  label?: React.ReactNode;
  description?: React.ReactNode;
  errorMessage?: React.ReactNode;
  successMessage?: React.ReactNode;
  validationState?: ValidationState;
  size?: SwitchSize;
}

export const Switch = forwardRef<HTMLInputElement, SwitchProps>(({
  id: userProvidedId,
  label,
  description,
  errorMessage,
  successMessage,
  validationState = "default",
  size = "md",
  disabled = false,
  className = "",
  checked,
  defaultChecked,
  onChange,
  ...props
}, ref) => {
  const generatedId = useId();
  const switchId = userProvidedId || generatedId;
  const descriptionId = `${switchId}-description`;
  const errorId = `${switchId}-error`;
  const successId = `${switchId}-success`;

  const inputRef = useRef<HTMLInputElement>(null);

  // Ref Yönetimi (Internal + External)
  const handleRef = (node: HTMLInputElement | null) => {
    inputRef.current = node;
    if (typeof ref === "function") {
      ref(node);
    } else if (ref) {
      (ref as React.MutableRefObject<HTMLInputElement | null>).current = node;
    }
  };

  // Controlled / Uncontrolled Mod Güvenlik Kontrolü (useEffect içinde - Render Hijyeni)
  const isControlled = checked !== undefined;
  const initialIsControlled = useRef(isControlled).current;

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") {
      if (initialIsControlled !== isControlled) {
        console.warn("[AIPUSULA Design System]: Switch component changed from controlled to uncontrolled or vice-versa.");
      }
    }
  }, [isControlled, initialIsControlled]);

  const isInvalid = validationState === "error" || Boolean(errorMessage);
  const isSuccess = validationState === "success" || Boolean(successMessage);
  const isWarning = validationState === "warning";

  const describedBy = [
    description ? descriptionId : undefined,
    errorMessage ? errorId : undefined,
    successMessage ? successId : undefined,
  ]
    .filter(Boolean)
    .join(" ");

  // Boyutlandırma Haritası (Spacing & Dimension Tokens)
  const sizeStyles: Record<SwitchSize, { track: string; thumb: string; translate: string }> = {
    sm: { track: "w-[var(--space-8)] h-[var(--space-4)]", thumb: "w-[var(--space-3)] h-[var(--space-3)]", translate: "16px" },
    md: { track: "w-[var(--space-11)] h-[var(--space-6)]", thumb: "w-[var(--space-5)] h-[var(--space-5)]", translate: "20px" },
    lg: { track: "w-[var(--space-14)] h-[var(--space-7)]", thumb: "w-[var(--space-6)] h-[var(--space-6)]", translate: "28px" },
  };

  const currentSize = sizeStyles[size];

  return (
    <label 
      htmlFor={switchId}
      className={`
        relative inline-flex items-start gap-[var(--space-3)] select-none group
        ${disabled ? "opacity-[var(--opacity-disabled)] cursor-not-allowed" : "cursor-pointer"}
        ${className}
      `}
    >
      {/* Gizli Native Checkbox (WCAG & Form Validation) */}
      <input
        ref={handleRef}
        id={switchId}
        type="checkbox"
        role="switch"
        disabled={disabled}
        checked={checked}
        defaultChecked={defaultChecked}
        onChange={onChange}
        aria-describedby={describedBy || undefined}
        aria-invalid={isInvalid}
        aria-errormessage={isInvalid ? errorId : undefined}
        className="sr-only peer"
        {...props}
      />

      {/* Switch Track (Kanal) */}
      <div 
        className={`
          relative inline-flex items-center shrink-0 
          ${currentSize.track} 
          rounded-full 
          bg-[var(--border-default)]
          transition-colors duration-200
          peer-focus-visible:outline-none 
          peer-focus-visible:ring-[var(--focus-ring-width)] 
          peer-focus-visible:ring-[var(--primary)] 
          peer-focus-visible:ring-offset-[var(--focus-ring-offset)]
          peer-checked:bg-[var(--primary)]
          ${isInvalid ? "!bg-[var(--error)]/30 peer-checked:!bg-[var(--error)]" : ""}
          ${isSuccess ? "!bg-[var(--success)]/30 peer-checked:!bg-[var(--success)]" : ""}
        `}
        style={{
          transitionDuration: "var(--duration-fast)",
          transitionTimingFunction: "var(--ease-standard)",
        }}
      >
        {/* Switch Thumb (Topuz / Hareketli Parça) */}
        <motion.div
          layout
          transition={{
            type: "spring",
            stiffness: 500,
            damping: 35,
          }}
          className={`
            absolute left-[2px] 
            ${currentSize.thumb} 
            rounded-full 
            bg-white 
            shadow-[var(--shadow-xs)]
          `}
          animate={{
            x: checked || defaultChecked ? currentSize.translate : 0,
          }}
        />
      </div>

      {/* Label, Description ve Validation Mesajları */}
      {(label || description || errorMessage || successMessage) && (
        <div className="flex flex-col gap-[var(--space-0_5)] pt-0.5">
          {label && (
            <span className="text-sm font-medium text-[var(--text-primary)] leading-none">
              {label}
            </span>
          )}
          {description && !errorMessage && !successMessage && (
            <span id={descriptionId} className="text-xs text-[var(--text-muted)]">
              {description}
            </span>
          )}
          {errorMessage && (
            <span id={errorId} className="text-xs text-[var(--error)] font-medium">
              {errorMessage}
            </span>
          )}
          {successMessage && !errorMessage && (
            <span id={successId} className="text-xs text-[var(--success)] font-medium">
              {successMessage}
            </span>
          )}
        </div>
      )}
    </label>
  );
});

Switch.displayName = "Switch";
