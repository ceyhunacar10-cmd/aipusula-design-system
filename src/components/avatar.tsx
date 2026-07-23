"use client";

import React, { forwardRef, createContext, useContext, useState, useMemo } from "react";
import { motion, HTMLMotionProps, AnimatePresence } from "framer-motion";
import { motionTokens } from "@/tokens/motion";

export type AvatarSize = "xs" | "sm" | "md" | "lg" | "xl" | "2xl" | "3xl";
export type AvatarShape = "circle" | "square";
export type AvatarImageStatus = "idle" | "loading" | "loaded" | "error";

interface AvatarContextValue {
  size: AvatarSize;
  shape: AvatarShape;
  status: AvatarImageStatus;
  setStatus: (status: AvatarImageStatus) => void;
}

const AvatarContext = createContext<AvatarContextValue | null>(null);

const useAvatarContext = () => {
  const context = useContext(AvatarContext);
  if (!context) {
    throw new Error("Avatar subcomponents must be used within <Avatar>");
  }
  return context;
};

// --- Otomatik İsimden Baş Harf (Initials) Çıkarıcı ---
function extractInitials(name?: string): string {
  if (!name) return "";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return "";
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

// --- 1. Avatar Root ---
export interface AvatarProps extends HTMLMotionProps<"div"> {
  size?: AvatarSize;
  shape?: AvatarShape;
}

const AvatarRoot = forwardRef<HTMLDivElement, AvatarProps>(({
  children,
  size = "md",
  shape = "circle",
  className = "",
  ...props
}, ref) => {
  const [status, setStatus] = useState<AvatarImageStatus>("idle");

  const sizeStyles: Record<AvatarSize, string> = {
    xs: "w-6 h-6 text-[10px]",
    sm: "w-8 h-8 text-xs",
    md: "w-10 h-10 text-sm",
    lg: "w-12 h-12 text-base",
    xl: "w-16 h-16 text-lg",
    "2xl": "w-20 h-20 text-xl",
    "3xl": "w-24 h-24 text-2xl",
  };

  const shapeStyles: Record<AvatarShape, string> = {
    circle: "rounded-full",
    shape: "rounded-[var(--radius-xl)]",
    square: "rounded-[var(--radius-lg)]",
  };

  return (
    <AvatarContext.Provider value={{ size, shape, status, setStatus }}>
      <motion.div
        ref={ref}
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{
          duration: motionTokens.duration.fast,
          ease: motionTokens.ease.standard,
        }}
        className={`
          relative inline-flex items-center justify-center shrink-0
          overflow-hidden bg-[var(--bg-surface-hover)] text-[var(--text-primary)]
          border border-[var(--border-default)] select-none font-medium
          ${sizeStyles[size]}
          ${shapeStyles[shape]}
          ${className}
        `}
        {...props}
      >
        {children}
      </motion.div>
    </AvatarContext.Provider>
  );
});

AvatarRoot.displayName = "Avatar";

// --- 2. Avatar Image (Lifecycle & Crossfade) ---
export interface AvatarImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {}

const AvatarImage = forwardRef<HTMLImageElement, AvatarImageProps>(({
  src,
  alt = "", // Varsayılan dekoratif alt (Accessibility kuralı)
  className = "",
  onLoad,
  onError,
  ...props
}, ref) => {
  const { status, setStatus } = useAvatarContext();

  React.useEffect(() => {
    if (!src) {
      setStatus("error");
    } else {
      setStatus("loading");
    }
  }, [src, setStatus]);

  if (!src || status === "error") {
    return null;
  }

  return (
    <motion.img
      ref={ref}
      src={src}
      alt={alt}
      initial={{ opacity: 0 }}
      animate={{ opacity: status === "loaded" ? 1 : 0 }}
      transition={{ duration: motionTokens.duration.fast }}
      onLoad={(e) => {
        setStatus("loaded");
        onLoad?.(e);
      }}
      onError={(e) => {
        setStatus("error");
        onError?.(e);
      }}
      className={`absolute inset-0 w-full h-full object-cover ${className}`}
      {...props}
    />
  );
});

AvatarImage.displayName = "Avatar.Image";

// --- 3. Avatar Fallback (Initials & Skeleton/Loading Support) ---
export interface AvatarFallbackProps extends React.HTMLAttributes<HTMLDivElement> {
  name?: string; // İsim verilirse otomatik baş harfleri hesaplar
}

const AvatarFallback = forwardRef<HTMLDivElement, AvatarFallbackProps>(({
  className = "",
  children,
  name,
  ...props
}, ref) => {
  const { status } = useAvatarContext();

  // Yalnızca yüklenmediğinde veya hata durumunda fallback görünür (Crossfade)
  const isVisible = status === "idle" || status === "loading" || status === "error";

  const computedContent = useMemo(() => {
    if (children) return children;
    if (name) return extractInitials(name);
    return null;
  }, [children, name]);

  if (!isVisible && status === "loaded") {
    return null;
  }

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          ref={ref}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: motionTokens.duration.fast }}
          className={`
            absolute inset-0 flex items-center justify-center 
            bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] font-semibold
            ${className}
          `}
          {...props}
        >
          {status === "loading" && !children && !name ? (
            <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin opacity-50" />
          ) : (
            computedContent
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
});

AvatarFallback.displayName = "Avatar.Fallback";

// --- 4. Avatar Badge (Status Indicator: Online, Busy vb.) ---
export type AvatarBadgeStatus = "online" | "offline" | "busy" | "away";

export interface AvatarBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  status?: AvatarBadgeStatus;
}

const AvatarBadge = forwardRef<HTMLSpanElement, AvatarBadgeProps>(({
  status = "online",
  className = "",
  ...props
}, ref) => {
  const statusColors: Record<AvatarBadgeStatus, string> = {
    online: "bg-[var(--success)]",
    offline: "bg-[var(--text-muted)]",
    busy: "bg-[var(--error)]",
    away: "bg-[var(--warning)]",
  };

  return (
    <span
      ref={ref}
      className={`
        absolute bottom-0 right-0 z-10
        w-2.5 h-2.5 rounded-full ring-2 ring-[var(--bg-base)]
        ${statusColors[status]}
        ${className}
      `}
      {...props}
    />
  );
});

AvatarBadge.displayName = "Avatar.Badge";

// --- 5. Avatar Group & Stack (Çoklu Avatar Hizalama) ---
export interface AvatarGroupProps extends React.HTMLAttributes<HTMLDivElement> {
  limit?: number;
}

const AvatarGroupRoot = forwardRef<HTMLDivElement, AvatarGroupProps>(({
  children,
  limit,
  className = "",
  ...props
}, ref) => {
  const childrenArray = React.Children.toArray(children);
  const displayedChildren = limit ? childrenArray.slice(0, limit) : childrenArray;
  const excessCount = limit && childrenArray.length > limit ? childrenArray.length - limit : 0;

  return (
    <div
      ref={ref}
      className={`flex items-center -space-x-2 overflow-hidden p-1 ${className}`}
      {...props}
    >
      {displayedChildren}
      {excessCount > 0 && (
        <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[var(--bg-surface-active)] text-[var(--text-primary)] text-xs font-semibold ring-2 ring-[var(--bg-base)]">
          +{excessCount}
        </div>
      )}
    </div>
  );
});

AvatarGroupRoot.displayName = "Avatar.Group";

// --- Namespace Assignment ---
export const Avatar = Object.assign(AvatarRoot, {
  Image: AvatarImage,
  Fallback: AvatarFallback,
  Badge: AvatarBadge,
  Group: AvatarGroupRoot,
  Stack: AvatarGroupRoot,
});
