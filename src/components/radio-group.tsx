"use client";

import React, { forwardRef, createContext, useContext, useId, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import { motionTokens } from "@/tokens/motion";
import { mergeRefs } from "@/utils/mergeRefs";
import { useControllableState } from "@/hooks/useControllableState";
import { useFormField, ValidationState } from "@/hooks/useFormField";

export type RadioOrientation = "vertical" | "horizontal";

// --- Radio Group Context & Registry ---
interface RadioItemRegistryEntry {
  value: string;
  element: HTMLInputElement;
}

interface RadioGroupContextValue {
  value: string | undefined;
  onChange: (value: string) => void;
  name: string;
  disabled?: boolean;
  validationState?: ValidationState;
  registerItem: (entry: RadioItemRegistryEntry) => void;
  unregisterItem: (value: string) => void;
}

const RadioGroupContext = createContext<RadioGroupContextValue | null>(null);

export interface RadioGroupProps {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  name?: string;
  disabled?: boolean;
  validationState?: ValidationState;
  label?: React.ReactNode;
  description?: React.ReactNode;
  errorMessage?: React.ReactNode;
  successMessage?: React.ReactNode;
  warningMessage?: React.ReactNode;
  orientation?: RadioOrientation;
  loop?: boolean;
  children: React.ReactNode;
  className?: string;
}

const RadioGroupRoot = forwardRef<HTMLFieldSetElement, RadioGroupProps>({
  value: propValue,
  defaultValue,
  onChange: propOnChange,
  name: propName,
  disabled = false,
  validationState = "default",
  label,
  description,
  errorMessage,
  successMessage,
  warningMessage,
  orientation = "vertical",
  loop = true,
  children,
  className = "",
}, ref) => {
  const generatedName = useId();
  const name = propName || generatedName;

  const [value, setValue] = useControllableState({
    value: propValue,
    defaultValue,
    onChange: propOnChange,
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
    helperText: description,
    errorMessage,
    successMessage,
    warningMessage,
    validationState,
  });

  // --- DOM Taramasını Ortadan Kaldıran Item Registry (Ref Tabanlı) ---
  const itemsRef = useRef<RadioItemRegistryEntry[]>([]);
  const groupRef = useRef<HTMLFieldSetElement>(null);

  const registerItem = (entry: RadioItemRegistryEntry) => {
    if (!itemsRef.current.some((item) => item.value === entry.value)) {
      itemsRef.current.push(entry);
    }
  };

  const unregisterItem = (itemValue: string) => {
    itemsRef.current = itemsRef.current.filter((item) => item.value !== itemValue);
  };

  // WAI-ARIA Klavye Navigasyonu (Ok tuşları ile DOM taramasız seçim)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLFieldSetElement>) => {
    const activeItems = itemsRef.current.filter((item) => !item.element.disabled);
    if (activeItems.length === 0) return;

    const currentIndex = activeItems.findIndex((item) => item.element === document.activeElement);
    if (currentIndex === -1) return;

    let nextIndex = currentIndex;
    const isHorizontal = orientation === "horizontal";

    const nextKey = isHorizontal ? "ArrowRight" : "ArrowDown";
    const prevKey = isHorizontal ? "ArrowLeft" : "ArrowUp";

    if (e.key === nextKey) {
      nextIndex = currentIndex + 1;
      if (nextIndex >= activeItems.length) {
        nextIndex = loop ? 0 : activeItems.length - 1;
      }
    } else if (e.key === prevKey) {
      nextIndex = currentIndex - 1;
      if (nextIndex < 0) {
        nextIndex = loop ? activeItems.length - 1 : 0;
      }
    } else {
      return;
    }

    e.preventDefault();
    const targetItem = activeItems[nextIndex];
    if (targetItem) {
      targetItem.element.focus();
      setValue(targetItem.value);
    }
  };

  return (
    <fieldset
      ref={mergeRefs(ref, groupRef)}
      role="radiogroup"
      aria-labelledby={label ? `${fieldId}-label` : undefined}
      aria-describedby={describedBy || undefined}
      aria-invalid={isInvalid}
      aria-orientation={orientation}
      disabled={disabled}
      onKeyDown={handleKeyDown}
      className={`w-full flex flex-col gap-[var(--space-2)] border-0 p-0 m-0 select-none ${className}`}
    >
      {/* Semantik Form Legend Etiketi */}
      {label && (
        <legend id={`${fieldId}-label`} className="text-xs font-semibold text-[var(--text-primary)] mb-[var(--space-1)]">
          {label}
        </legend>
      )}

      {/* Radio Öğeleri Konteyneri */}
      <div className={`flex ${orientation === "horizontal" ? "flex-row flex-wrap gap-[var(--space-4)]" : "flex-col gap-[var(--space-2_5)]"}`}>
        <RadioGroupContext.Provider value={{ value, onChange: setValue, name, disabled, validationState, registerItem, unregisterItem }}>
          {children}
        </RadioGroupContext.Provider>
      </div>

      {/* Grup Düzeyi Mesajlar */}
      {(description || errorMessage || successMessage || warningMessage) && (
        <div className="flex items-center text-xs mt-[var(--space-1)]">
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
          {description && !errorMessage && !warningMessage && !successMessage && (
            <span id={descriptionId} className="text-[var(--text-muted)]">
              {description}
            </span>
          )}
        </div>
      )}
    </fieldset>
  );
});

RadioGroupRoot.displayName = "RadioGroup";

// --- Bireysel Radio Bileşeni ---
export interface RadioProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "size"> {
  value: string;
  label?: React.ReactNode;
  description?: React.ReactNode;
}

export const RadioItem = forwardRef<HTMLInputElement, RadioProps>(({
  id: userProvidedId,
  value: itemValue,
  label,
  description,
  disabled: itemDisabled,
  className = "",
  onChange: itemOnChange,
  ...props
}, ref) => {
  const context = useContext(RadioGroupContext);
  const generatedId = useId();
  const radioId = userProvidedId || generatedId;
  const descriptionId = `${radioId}-description`;

  const inputRef = useRef<HTMLInputElement>(null);

  const isSelected = context ? context.value === itemValue : props.checked;
  const isDisabled = itemDisabled || context?.disabled;
  const validationState = context?.validationState || "default";
  const name = context?.name || props.name;

  const isInvalid = validationState === "error";
  const isSuccess = validationState === "success";
  const isWarning = validationState === "warning";

  // Mount/Unmount anında Context Registry'ye kayıt
  useEffect(() => {
    const node = inputRef.current;
    if (node && context) {
      context.registerItem({ value: itemValue, element: node });
      return () => {
        context.unregisterItem(itemValue);
      };
    }
  }, [itemValue, context]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    context?.onChange(itemValue);
    itemOnChange?.(e);
  };

  return (
    <label 
      htmlFor={radioId}
      className={`
        relative inline-flex items-start gap-[var(--space-3)] select-none group
        ${isDisabled ? "opacity-[var(--opacity-disabled)] cursor-not-allowed" : "cursor-pointer"}
        ${className}
      `}
    >
      {/* Gizli Native Radio (WCAG & Keyboard Navigation) */}
      <input
        ref={mergeRefs(ref, inputRef)}
        id={radioId}
        type="radio"
        name={name}
        value={itemValue}
        disabled={isDisabled}
        checked={isSelected}
        onChange={handleChange}
        aria-describedby={description ? descriptionId : undefined}
        aria-invalid={isInvalid}
        aria-checked={isSelected}
        className="sr-only peer"
        {...props}
      />

      {/* Özel Tasarım Radio Çemberi */}
      <motion.div
        whileTap={isDisabled ? undefined : { scale: motionTokens.scale.press }}
        className={`
          relative flex items-center justify-center shrink-0
          w-[var(--space-5)] h-[var(--space-5)] 
          rounded-full 
          border border-[var(--border-default)]
          bg-[var(--bg-surface)]
          peer-focus-visible:outline-none 
          peer-focus-visible:ring-[var(--focus-ring-width)] 
          peer-focus-visible:ring-[var(--primary)] 
          peer-focus-visible:ring-offset-[var(--focus-ring-offset)]
          peer-checked:border-[var(--primary)]
          ${isInvalid ? "!border-[var(--error)] peer-focus-visible:ring-[var(--error)]" : ""}
          ${isSuccess ? "!border-[var(--success)] peer-focus-visible:ring-[var(--success)]" : ""}
          ${isWarning ? "!border-[var(--warning)] peer-focus-visible:ring-[var(--warning)]" : ""}
        `}
        style={{
          transitionDuration: "var(--duration-fast)",
          transitionTimingFunction: "var(--ease-standard)",
        }}
      >
        {/* Seçili İç Daire (Spring Physics Animasyonu) */}
        <motion.div
          initial={false}
          animate={
            isSelected
              ? { scale: 1, opacity: 1 }
              : { scale: 0, opacity: 0 }
          }
          transition={{
            type: "spring",
            stiffness: 500,
            damping: 30,
          }}
          className="w-2.5 h-2.5 rounded-full bg-[var(--primary)]"
        />
      </motion.div>

      {/* Label ve Açıklama Metni */}
      {(label || description) && (
        <div className="flex flex-col gap-[var(--space-0_5)] pt-0.5">
          {label && (
            <span className="text-sm font-medium text-[var(--text-primary)] leading-none">
              {label}
            </span>
          )}
          {description && (
            <span id={descriptionId} className="text-xs text-[var(--text-muted)]">
              {description}
            </span>
          )}
        </div>
      )}
    </label>
  );
});

RadioItem.displayName = "Radio.Item";

// --- Namespace Export ---
export const RadioGroup = Object.assign(RadioGroupRoot, {
  Item: RadioItem,
});

export const Radio = RadioItem;
