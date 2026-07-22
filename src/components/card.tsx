"use client";

import React, { forwardRef } from "react";
import { motion, HTMLMotionProps } from "framer-motion";
import { motionTokens } from "@/tokens/motion";

export type CardVariant = "default" | "interactive" | "glass" | "flat";
export type CardPadding = "none" | "sm" | "md" | "lg";
export type CardRadius = "md" | "lg" | "xl" | "2xl";

export interface CardProps extends Omit<HTMLMotionProps<"div">, "onClick"> {
  variant?: CardVariant;
  padding?: CardPadding;
  radius?: CardRadius;
  isGlowOnHover?: boolean;
  onClick?: (e: React.MouseEvent<HTMLDivElement> | React.KeyboardEvent<HTMLDivElement>) => void;
}

const CardBase = forwardRef<HTMLDivElement, CardProps>(({
  children,
  variant = "default",
  padding = "md",
  radius = "xl",
  isGlowOnHover = false,
  className = "",
  onClick,
  ...props
}, ref) => {
  const isInteractive = variant === "interactive" || Boolean(onClick);

  // Klavye Erişilebilirlik Desteği (WCAG): Enter ve Space tuşları ile tetiklenme
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (isInteractive && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      onClick?.(e);
    }
  };

  // --- Variant Stil Haritası (Sıfır Fallback, %100 Token Tabanlı) ---
  const variantStyles: Record<CardVariant, string> = {
    default: `
      bg-[var(--bg-surface)] 
      border border-[var(--border-default)] 
      shadow-[var(--shadow-sm)]
    `,
    interactive: `
      bg-[var(--bg-surface)] 
      border border-[var(--border-default)] 
      shadow-[var(--shadow-sm)]
      hover:border-[var(--primary)]
      hover:shadow-[var(--shadow-md)]
      cursor-pointer
    `,
    glass: `
      bg-[var(--bg-surface)]/80 
      backdrop-blur-[var(--backdrop-blur-md)]
      border border-[var(--border-default)] 
      shadow-[var(--shadow-sm)]
    `,
    flat: `
      bg-[var(--bg-surface-hover)] 
      border border-transparent
    `,
  };

  const paddingStyles: Record<CardPadding, string> = {
    none: "p-0",
    sm: "p-[var(--space-4)]",
    md: "p-[var(--space-6)]",
    lg: "p-[var(--space-8)]",
  };

  const radiusStyles: Record<CardRadius, string> = {
    md: "rounded-[var(--radius-md)]",
    lg: "rounded-[var(--radius-lg)]",
    xl: "rounded-[var(--radius-xl)]",
    "2xl": "rounded-[var(--radius-2xl)]",
  };

  return (
    <motion.div
      ref={ref}
      role={isInteractive ? "button" : undefined}
      tabIndex={isInteractive ? 0 : undefined}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      whileHover={isInteractive ? { scale: motionTokens.scale.hover, y: -2 } : undefined}
      whileTap={isInteractive ? { scale: motionTokens.scale.press } : undefined}
      transition={{
        duration: motionTokens.duration.fast,
        ease: motionTokens.ease.standard,
      }}
      className={`
        relative overflow-hidden text-[var(--text-primary)]
        transition-colors will-change-transform select-none
        ${isInteractive ? "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2" : ""}
        ${variantStyles[variant]}
        ${paddingStyles[padding]}
        ${radiusStyles[radius]}
        ${className}
      `}
      {...props}
    >
      {/* Magnetik Glow Katmanı */}
      {isGlowOnHover && (
        <div 
          className="absolute inset-0 opacity-0 hover:opacity-100 transition-opacity duration-300 pointer-events-none"
          style={{ boxShadow: "var(--shadow-glow-primary)" }}
        />
      )}
      {children}
    </motion.div>
  );
});

CardBase.displayName = "Card";

// --- Compound Subcomponents (Static Namespace API) ---

export const CardHeader = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(({
  className = "",
  children,
  ...props
}, ref) => (
  <div 
    ref={ref} 
    className={`flex flex-col gap-[var(--space-1.5)] mb-[var(--space-4)] ${className}`} 
    ...props
  >
    {children}
  </div>
));
CardHeader.displayName = "Card.Header";

export const CardTitle = forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement> & { as?: "h1" | "h2" | "h3" | "h4" }>(({
  as: Component = "h3",
  className = "",
  children,
  ...props
}, ref) => (
  <Component 
    ref={ref} 
    className={`text-lg font-semibold tracking-tight text-[var(--text-primary)] ${className}`} 
    {...props}
  >
    {children}
  </Component>
));
CardTitle.displayName = "Card.Title";

export const CardDescription = forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(({
  className = "",
  children,
  ...props
}, ref) => (
  <p 
    ref={ref} 
    className={`text-xs text-[var(--text-muted)] leading-relaxed ${className}`} 
    {...props}
  >
    {children}
  </p>
));
CardDescription.displayName = "Card.Description";

export const CardContent = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(({
  className = "",
  children,
  ...props
}, ref) => (
  <div 
    ref={ref} 
    className={`text-sm text-[var(--text-primary)] ${className}`} 
    {...props}
  >
    {children}
  </div>
));
CardContent.displayName = "Card.Content";

export const CardFooter = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(({
  className = "",
  children,
  ...props
}, ref) => (
  <div 
    ref={ref} 
    className={`flex items-center justify-end gap-[var(--space-3)] mt-[var(--space-6)] pt-[var(--space-4)] border-t border-[var(--border-default)] ${className}`} 
    {...props}
  >
    {children}
  </div>
));
CardFooter.displayName = "Card.Footer";

// --- Export Namespace Assignment ---
export const Card = Object.assign(CardBase, {
  Header: CardHeader,
  Title: CardTitle,
  Description: CardDescription,
  Content: CardContent,
  Footer: CardFooter,
});