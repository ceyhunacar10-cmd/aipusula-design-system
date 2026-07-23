"use client";

import React, { forwardRef, createContext, useContext, useId, useState, useRef } from "react";
import { motion } from "framer-motion";
import { motionTokens } from "@/tokens/motion";
import { useControllableState } from "@/hooks/useControllableState";
import { mergeRefs } from "@/utils/mergeRefs";

export type TabsVariant = "default" | "pills" | "underline";
export type TabsOrientation = "horizontal" | "vertical";

interface TabsContextValue {
  value: string;
  onChange: (value: string) => void;
  variant: TabsVariant;
  orientation: TabsOrientation;
  baseId: string;
  keepMounted: boolean;
}

const TabsContext = createContext<TabsContextValue | null>(null);

const useTabsContext = () => {
  const context = useContext(TabsContext);
  if (!context) {
    throw new Error("Tabs subcomponents must be used within <Tabs>");
  }
  return context;
};

// --- 1. Tabs Root ---
export interface TabsProps extends React.HTMLAttributes<HTMLDivElement> {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  variant?: TabsVariant;
  orientation?: TabsOrientation;
  keepMounted?: boolean;
}

const TabsRoot = forwardRef<HTMLDivElement, TabsProps>(({
  value: propValue,
  defaultValue,
  onValueChange,
  variant = "default",
  orientation = "horizontal",
  keepMounted = true, // Kurumsal sistemlerde form state ve scroll korunumu için varsayılan true
  children,
  className = "",
  ...props
}, ref) => {
  const baseId = useId();
  const [value, setValue] = useControllableState({
    value: propValue,
    defaultValue,
    onChange: onValueChange,
  });

  return (
    <TabsContext.Provider value={{ value: value ?? "", onChange: setValue, variant, orientation, baseId, keepMounted }}>
      <div
        ref={ref}
        data-orientation={orientation}
        className={`
          w-full flex 
          ${orientation === "vertical" ? "flex-row gap-[var(--space-6)]" : "flex-col gap-[var(--space-4)]"} 
          select-none ${className}
        `}
        {...props}
      >
        {children}
      </div>
    </TabsContext.Provider>
  );
});

TabsRoot.displayName = "Tabs";

// --- 2. Tabs List (Dikey ve RTL Duyarlı Klavye Navigasyonu) ---
export interface TabsListProps extends React.HTMLAttributes<HTMLDivElement> {}

const TabsList = forwardRef<HTMLDivElement, TabsListProps>(({
  className = "",
  children,
  ...props
}, ref) => {
  const { variant, orientation } = useTabsContext();
  const listRef = useRef<HTMLDivElement>(null);

  const variantStyles: Record<TabsVariant, string> = {
    default: orientation === "vertical" 
      ? "bg-[var(--bg-surface-hover)] p-1 rounded-[var(--radius-lg)] border border-[var(--border-default)] flex-col w-48"
      : "bg-[var(--bg-surface-hover)] p-1 rounded-[var(--radius-lg)] border border-[var(--border-default)]",
    pills: orientation === "vertical" ? "flex-col gap-[var(--space-2)] w-48" : "gap-[var(--space-2)]",
    underline: orientation === "vertical"
      ? "border-r border-[var(--border-default)] flex-col gap-[var(--space-4)] w-48 pr-[var(--space-4)]"
      : "border-b border-[var(--border-default)] gap-[var(--space-6)]",
  };

  // WAI-ARIA Klavye Ok Tuşu Navigasyonu (Dikey ve RTL Desteği)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!listRef.current) return;
    const triggers = Array.from(
      listRef.current.querySelectorAll('[role="tab"]:not([aria-disabled="true"])')
    ) as HTMLButtonElement[];
    
    const currentIndex = triggers.findIndex((el) => el === document.activeElement);
    if (currentIndex === -1) return;

    const isRtl = listRef.current.dir === "rtl" || getComputedStyle(listRef.current).direction === "rtl";
    let nextIndex = currentIndex;

    if (orientation === "vertical") {
      if (e.key === "ArrowDown") {
        nextIndex = (currentIndex + 1) % triggers.length;
      } else if (e.key === "ArrowUp") {
        nextIndex = (currentIndex - 1 + triggers.length) % triggers.length;
      } else if (e.key === "Home") {
        nextIndex = 0;
      } else if (e.key === "End") {
        nextIndex = triggers.length - 1;
      } else {
        return;
      }
    } else {
      const nextKey = isRtl ? "ArrowLeft" : "ArrowRight";
      const prevKey = isRtl ? "ArrowRight" : "ArrowLeft";

      if (e.key === nextKey) {
        nextIndex = (currentIndex + 1) % triggers.length;
      } else if (e.key === prevKey) {
        nextIndex = (currentIndex - 1 + triggers.length) % triggers.length;
      } else if (e.key === "Home") {
        nextIndex = 0;
      } else if (e.key === "End") {
        nextIndex = triggers.length - 1;
      } else {
        return;
      }
    }

    e.preventDefault();
    triggers[nextIndex]?.focus();
    triggers[nextIndex]?.click();
  };

  return (
    <div
      ref={mergeRefs(ref, listRef)}
      role="tablist"
      aria-orientation={orientation}
      onKeyDown={handleKeyDown}
      className={`
        relative inline-flex items-center 
        ${orientation === "vertical" ? "flex-col items-stretch" : "flex-row"} 
        ${variantStyles[variant]} 
        ${className}
      `}
      {...props}
    >
      {children}
    </div>
  );
});

TabsList.displayName = "Tabs.List";

// --- 3. Tabs Trigger ---
export interface TabsTriggerProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  value: string;
}

const TabsTrigger = forwardRef<HTMLButtonElement, TabsTriggerProps>(({
  value: itemValue,
  disabled = false,
  className = "",
  children,
  onClick,
  ...props
}, ref) => {
  const { value, onChange, variant, orientation, baseId } = useTabsContext();
  const isSelected = value === itemValue;

  const triggerId = `${baseId}-trigger-${itemValue}`;
  const contentId = `${baseId}-content-${itemValue}`;

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!disabled) {
      onChange(itemValue);
      onClick?.(e);
    }
  };

  const variantStyles: Record<TabsVariant, string> = {
    default: `
      relative px-[var(--space-3_5)] py-[var(--space-2)] text-xs font-medium rounded-[var(--radius-md)]
      text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors
      focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]
    `,
    pills: `
      relative px-[var(--space-4)] py-[var(--space-2)] text-xs font-medium rounded-[var(--radius-lg)]
      text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors
      focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]
    `,
    underline: `
      relative ${orientation === "vertical" ? "py-[var(--space-2)] pr-[var(--space-4)] text-left" : "pb-[var(--space-3)]"} text-xs font-medium text-[var(--text-muted)]
      hover:text-[var(--text-primary)] transition-colors
      focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]
    `,
  };

  return (
    <button
      ref={ref}
      role="tab"
      id={triggerId}
      aria-selected={isSelected}
      aria-controls={contentId}
      aria-disabled={disabled}
      tabIndex={isSelected ? 0 : -1}
      disabled={disabled}
      onClick={handleClick}
      className={`
        inline-flex items-center justify-center shrink-0 cursor-pointer select-none
        ${disabled ? "opacity-[var(--opacity-disabled)] cursor-not-allowed" : ""}
        ${isSelected ? "text-[var(--text-primary)] font-semibold" : ""}
        ${variantStyles[variant]}
        ${className}
      `}
      {...props}
    >
      {isSelected && variant === "default" && (
        <motion.div
          layoutId={`${baseId}-active-tab`}
          className="absolute inset-0 bg-[var(--bg-surface)] shadow-[var(--shadow-xs)] rounded-[var(--radius-md)] z-0"
          transition={{
            type: "spring",
            stiffness: 500,
            damping: 35,
          }}
        />
      )}

      {isSelected && variant === "underline" && (
        <motion.div
          layoutId={`${baseId}-active-underline`}
          className={
            orientation === "vertical"
              ? "absolute right-0 top-0 bottom-0 w-0.5 bg-[var(--primary)] z-10"
              : "absolute bottom-0 left-0 right-0 h-0.5 bg-[var(--primary)] z-10"
          }
          transition={{
            type: "spring",
            stiffness: 500,
            damping: 35,
          }}
        />
      )}

      <span className="relative z-10">{children}</span>
    </button>
  );
});

TabsTrigger.displayName = "Tabs.Trigger";

// --- 4. Tabs Content (KeepMounted, Lazy Rendering ve Motion SSOT Entegreli) ---
export interface TabsContentProps extends React.HTMLAttributes<HTMLDivElement> {
  value: string;
  lazy?: boolean;
  forceMount?: boolean;
}

const TabsContent = forwardRef<HTMLDivElement, TabsContentProps>(({
  value: itemValue,
  lazy = false,
  forceMount,
  className = "",
  children,
  ...props
}, ref) => {
  const { value, keepMounted, baseId } = useTabsContext();
  const isSelected = value === itemValue;
  const [hasBeenSelected, setHasBeenSelected] = useState(isSelected);

  React.useEffect(() => {
    if (isSelected) {
      setHasBeenSelected(true);
    }
  }, [isSelected]);

  const shouldMount = forceMount !== undefined ? forceMount : (keepMounted || isSelected || (lazy && hasBeenSelected));

  if (!shouldMount) return null;

  const triggerId = `${baseId}-trigger-${itemValue}`;
  const contentId = `${baseId}-content-${itemValue}`;

  return (
    <motion.div
      ref={ref}
      role="tabpanel"
      id={contentId}
      aria-labelledby={triggerId}
      tabIndex={0}
      initial={false}
      animate={isSelected ? { opacity: 1, y: 0 } : { opacity: 0, y: motionTokens.translate?.yExit || 8 }}
      transition={{
        duration: motionTokens.duration.fast,
        ease: motionTokens.ease.standard,
      }}
      className={`
        focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] rounded-[var(--radius-md)]
        ${!isSelected && keepMounted ? "hidden" : ""}
        ${className}
      `}
      {...props}
    >
      {children}
    </motion.div>
  );
});

TabsContent.displayName = "Tabs.Content";

// --- Namespace Assignment ---
export const Tabs = Object.assign(TabsRoot, {
  List: TabsList,
  Trigger: TabsTrigger,
  Content: TabsContent,
});
