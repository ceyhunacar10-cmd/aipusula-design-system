"use client";

import React, { forwardRef } from "react";
import { motion } from "framer-motion";
import { motionTokens } from "@/tokens/motion";
import { mergeRefs } from "@/utils/mergeRefs";
import { useControllableState } from "@/hooks/useControllableState";
import { useFormField, ValidationState } from "@/hooks/useFormField";

export type SelectVariant = "default" | "filled" | "ghost";
export type SelectSize = "sm" | "md" | "lg";

export interface SelectOption {
  label: string;
  value: string | number;
  disabled?: boolean;
}

export interface SelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "size"> {
  variant?: SelectVariant;
  size?: SelectSize;
  validationState?: ValidationState;
  label?: React.ReactNode;
  helperText?: React.ReactNode;
  errorMessage?: React.ReactNode;
  successMessage?: React.ReactNode;
  warningMessage?: React.ReactNode;
  isRequired?: boolean;
  optionalText?: React.ReactNode;
  options: SelectOption[];
  leftIcon?: React.ReactNode;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(({
  id: userProvidedId,
  variant = "default",
  size = "md",
  validationState = "default",
  label,
  helperText,
  errorMessage,
  successMessage,
  warningMessage,
  isRequired = false,
  optionalText = "(optional)",
  options,
  leftIcon,
  disabled = false,
  className = "",
  value,
  defaultValue,
  onChange,
  ...props
}, ref) => {
  // --- Gerçek React Event Akışına Uyumlu State Yönetimi ---
  const [currentValue, setCurrentValue] = useControllableState({
    value,
    defaultValue: defaultValue ?? "",
    onChange: (val) => {
      // Değer dışarıdan state olarak değiştiğinde tetiklenir (Gerekirse)
    },
  });

  const {
    fieldId,
    helperId,
    errorId,
    successId,
    warningId,
    describedBy,
    isInvalid,
    isSuccess,
    isWarning,
  } = useFormField({
    id: userProvidedId,
    helperText,
    errorMessage,
    successMessage,
    warningMessage,
    validationState,
  });

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setCurrentValue(e.target.value);
    onChange?.(e);
  };

  // --- Boyut Haritası ---
  const sizeStyles: Record<SelectSize, string> = {
    sm: "h-[var(--space-8)] px-[var(--space-3)] text-xs",
    md: "h-[var(--space-10)] px-[var(--space-3_5)] text-sm",
    lg: "h-[var(--space-12)] px-[var(--space-4)] text-base",
  };

  const paddingLeftStyles = leftIcon ? "pl-[var(--space-9)]" : "";
  const paddingRightStyles = "pr-[var(--space-10)]";

  // --- Variant Stil Haritası (Saf Token Tabanlı) ---
  const variantStyles: Record<SelectVariant, string> = {
    default: `
      bg-[var(--bg-surface)] 
      border border-[var(--border-default)]
      hover:border-[var(--primary)]
      shadow-[var(--shadow-2xs)]
    `,
    filled: `
      bg-[var(--bg-surface-hover)] 
      border border-transparent
      hover:bg-[var(--bg-surface-active)]
    `,
    ghost: `
      bg-transparent 
      border border-transparent 
      hover:bg-[var(--bg-surface-hover)]
    `,
  };

  return (
    <div className="w-full flex flex-col gap-[var(--space-1_5)] select-none">
      {/* 1. Label Alanı */}
      {label && (
        <div className="flex items-center justify-between">
          <label
            htmlFor={fieldId}
            className="text-xs font-medium text-[var(--text-primary)] cursor-pointer"
          >
            {label}
            {isRequired && <span className="text-[var(--error)] ml-0.5">*</span>}
          </label>
          {!isRequired && optionalText && (
            <span className="text-[var(--text-muted)] text-[11px]">{optionalText}</span>
          )}
        </div>
      )}

      {/* 2. Select Konteyner Katmanı */}
      <div className="relative flex items-center w-full">
        {leftIcon && (
          <span className="absolute left-[var(--space-3)] text-[var(--text-muted)] pointer-events-none flex items-center justify-center z-10">
            {leftIcon}
          </span>
        )}

        <motion.select
          ref={mergeRefs(ref)}
          id={fieldId}
          disabled={disabled}
          required={isRequired}
          aria-invalid={isInvalid}
          aria-required={isRequired}
          aria-disabled={disabled}
          aria-describedby={describedBy || undefined}
          aria-errormessage={isInvalid ? errorId : undefined}
          value={currentValue ?? ""}
          onChange={handleChange}
          whileFocus={{ scale: motionTokens.scale.focus }}
          transition={{
            duration: motionTokens.duration.fast,
            ease: motionTokens.ease.standard,
          }}
          className={`
            w-full font-normal rounded-[var(--radius-md)] text-[var(--text-primary)]
            appearance-none cursor-pointer
            focus-visible:outline-none 
            focus-visible:ring-[var(--focus-ring-width)] 
            focus-visible:ring-[var(--primary)] 
            focus-visible:ring-offset-[var(--focus-ring-offset)]
            disabled:opacity-[var(--opacity-disabled)] disabled:cursor-not-allowed
            transition-colors will-change-transform
            ${isInvalid ? "!border-[var(--error)] focus-visible:ring-[var(--error)]" : ""}
            ${isSuccess ? "!border-[var(--success)] focus-visible:ring-[var(--success)]" : ""}
            ${isWarning ? "!border-[var(--warning)] focus-visible:ring-[var(--warning)]" : ""}
            ${variantStyles[variant]}
            ${sizeStyles[size]}
            ${paddingLeftStyles}
            ${paddingRightStyles}
            ${className}
          `}
          style={{
            transitionDuration: "var(--duration-fast)",
            transitionTimingFunction: "var(--ease-standard)",
          }}
          {...props}
        >
          {options.map((option) => (
            <option 
              key={option.value} 
              value={option.value} 
              disabled={option.disabled}
              className="bg-[var(--bg-surface)] text-[var(--text-primary)]"
            >
              {option.label}
            </option>
          ))}
        </motion.select>

        {/* Özel Sağ Ok İkonu (Chevron) */}
        <span className="absolute right-[var(--space-3)] text-[var(--text-muted)] pointer-events-none flex items-center justify-center">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </span>
      </div>

      {/* 3. Helper, Error, Warning, Success Mesajları */}
      {(helperText || errorMessage || successMessage || warningMessage) && (
        <div className="flex items-center text-xs">
          {errorMessage && (
            <span id={errorId} className="text-[var(--error)] font-medium">
              {errorMessage}
            </span>
          )}
          {warningMessage && !errorMessage && (
            <span id={warningId} className="text-[var(--warning)] font-medium">
              {warningMessage}
            </span>
          )}
          {successMessage && !errorMessage && !warningMessage && (
            <span id={successId} className="text-[var(--success)] font-medium">
              {successMessage}
            </span>
          )}
          {helperText && !errorMessage && !warningMessage && !successMessage && (
            <span id={helperId} className="text-[var(--text-muted)]">
              {helperText}
            </span>
          )}
        </div>
      )}
    </div>
  );
});

Select.displayName = "Select";
