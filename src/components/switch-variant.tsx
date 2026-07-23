"use client";

import React, { forwardRef } from "react";
import { motion } from "framer-motion";
import { motionTokens } from "@/tokens/motion";
import { mergeRefs } from "@/utils/mergeRefs";
import { useControllableState } from "@/hooks/useControllableState";
import { useFormField, ValidationState } from "@/hooks/useFormField";

export type SwitchSize = "sm" | "md" | "lg";
export type SwitchLabelPosition = "left" | "right";

export interface SwitchProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "size"> {
  size?: SwitchSize;
  label?: React.ReactNode;
  description?: React.ReactNode;
  errorMessage?: React.ReactNode;
  successMessage?: React.ReactNode;
  warningMessage?: React.ReactNode;
  validationState?: ValidationState;
  checkedIcon?: React.ReactNode;
  uncheckedIcon?: React.ReactNode;
  isLoading?: boolean;
  readOnly?: boolean;
  labelPosition?: SwitchLabelPosition;
}

export const Switch = forwardRef<HTMLInputElement, SwitchProps>({
  id: userProvidedId,
  size = "md",
  label,
  description,
  errorMessage,
  successMessage,
  warningMessage,
  validationState = "default",
  checkedIcon,
  uncheckedIcon,
  isLoading = false,
  readOnly = false,
  labelPosition = "right",
  disabled = false,
  className = "",
  checked: propChecked,
  defaultChecked,
  onChange,
  ...props
}, ref) => {
  const [isChecked, setIsChecked] = useControllableState({
    value: propChecked,
    defaultValue: defaultChecked ?? false,
  });

  const {
    fieldId,
    helperId: descriptionId,
    errorId,
    successId,
    warningId,
    describedBy,
    isInvalid,
    isSuccess,
    isWarning,
  } = useFormField({
    id: userProvidedId,
    helperText: description,
    errorMessage,
    successMessage,
    warningMessage,
    validationState,
  });

  const effectiveDisabled = disabled || isLoading || readOnly;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (readOnly || isLoading) return;
    const nextState = e.target.checked;
    setIsChecked(nextState);
    onChange?.(e);
  };

  // --- Boyut Haritası (Spacing Token & Token-Driven Offset) ---
  const sizeStyles: Record<SwitchSize, { track: string; thumb: string; translate: string }> = {
    sm: { track: "w-8 h-4.5 p-0.5", thumb: "w-3.5 h-3.5", translate: "16px" },
    md: { track: "w-11 h-6 p-0.5", thumb: "w-5 h-5", translate: "20px" },
    lg: { track: "w-14 h-7.5 p-1", thumb: "w-5.5 h-5.5", translate: "24px" },
  };

  const currentSize = sizeStyles[size];

  return (
    <label 
      htmlFor={fieldId}
      className={`
        relative inline-flex items-start gap-[var(--space-3)] select-none group
        ${disabled || readOnly ? "cursor-not-allowed" : "cursor-pointer"}
        ${readOnly ? "opacity-80" : ""}
        ${disabled ? "opacity-[var(--opacity-disabled)]" : ""}
        ${labelPosition === "left" ? "flex-row-reverse justify-between w-full" : ""}
        ${className}
      `}
    >
      {/* Gizli Native Checkbox (WCAG & Form Validation) */}
      <input
        ref={mergeRefs(ref)}
        id={fieldId}
        type="checkbox"
        role="switch"
        disabled={effectiveDisabled}
        readOnly={readOnly}
        checked={isChecked}
        onChange={handleChange}
        aria-checked={isChecked}
        aria-describedby={describedBy || undefined}
        aria-invalid={isInvalid}
        aria-errormessage={isInvalid ? errorId : undefined}
        className="sr-only peer"
        {...props}
      />

      {/* Switch Track (Token Tabanlı Renk Yönetimi) */}
      <motion.div
        whileTap={effectiveDisabled ? undefined : { scale: motionTokens.scale.press }}
        className={`
          relative inline-flex items-center shrink-0 
          rounded-full bg-[var(--switch-track,var(--border-default))]
          peer-focus-visible:outline-none 
          peer-focus-visible:ring-[var(--focus-ring-width)] 
          peer-focus-visible:ring-[var(--primary)] 
          peer-focus-visible:ring-offset-[var(--focus-ring-offset)]
          peer-checked:bg-[var(--switch-track-active,var(--primary))]
          ${isInvalid ? "!border-[var(--error)] peer-focus-visible:ring-[var(--error)]" : ""}
          ${isSuccess ? "!border-[var(--success)] peer-focus-visible:ring-[var(--success)]" : ""}
          ${isWarning ? "!border-[var(--warning)] peer-focus-visible:ring-[var(--warning)]" : ""}
          ${currentSize.track}
        `}
        style={{
          transitionDuration: "var(--duration-fast)",
          transitionTimingFunction: "var(--ease-standard)",
        }}
      >
        {/* Switch Thumb (Spring Physics & SSOT) */}
        <motion.div
          animate={{
            x: isChecked ? currentSize.translate : "0px",
          }}
          transition={{
            type: "spring",
            stiffness: 500,
            damping: 35,
          }}
          className={`
            relative flex items-center justify-center
            rounded-full bg-[var(--switch-thumb,var(--bg-base))] shadow-[var(--shadow-sm)]
            ${currentSize.thumb}
          `}
        >
          {isLoading ? (
            <span 
              className="w-3 h-3 text-[var(--text-muted)] inline-block" 
              style={{ animation: "var(--animation-spin)" }}
            >
              <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
            </span>
          ) : isChecked && checkedIcon ? (
            <span className="text-[var(--text-primary)] flex items-center justify-center scale-75">
              {checkedIcon}
            </span>
          ) : !isChecked && uncheckedIcon ? (
            <span className="text-[var(--text-primary)] flex items-center justify-center scale-75">
              {uncheckedIcon}
            </span>
          ) : null}
        </motion.div>
      </motion.div>

      {/* Label, Description ve Validation Mesajları */}
      {(label || description || errorMessage || successMessage || warningMessage) && (
        <div className="flex flex-col gap-[var(--space-0_5)] pt-0.5">
          {label && (
            <span className="text-sm font-medium text-[var(--text-primary)] leading-none">
              {label}
            </span>
          )}
          {description && !errorMessage && !successMessage && !warningMessage && (
            <span id={descriptionId} className="text-xs text-[var(--text-muted)]">
              {description}
            </span>
          )}
          {errorMessage && (
            <span id={errorId} className="text-xs text-[var(--error)] font-medium">
              {errorMessage}
            </span>
          )}
          {warningMessage && !errorMessage && (
            <span id={warningId} className="text-xs text-[var(--warning)] font-medium">
              {warningMessage}
            </span>
          )}
          {successMessage && !errorMessage && !warningMessage && (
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
