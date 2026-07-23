import * as React from "react"
import { motion, AnimatePresence, MotionProps } from "framer-motion"
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { Spinner } from "@/icons/Spinner"
import { motionTokens } from "@/tokens/motion"

// ============================================================================
// Helper: Tailwind Class Merge
// ============================================================================
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// ============================================================================
// Global Motion Component Cache (Strict Type)
// ============================================================================
// "any" kullanmamak için Framer Motion'un kabul ettiği geçerli hedefleri belirliyoruz
type ValidMotionTarget = keyof JSX.IntrinsicElements | React.ComponentType<Record<string, never>>

const motionCache = new Map<React.ElementType, React.ElementType>()

function getMotionComponent<C extends React.ElementType>(as: C) {
  if (!motionCache.has(as)) {
    motionCache.set(as, motion.create(as as ValidMotionTarget))
  }
  
  // Bileşeni döndürürken "unknown" yerine doğrudan C'nin native proplarına ve 
  // Motion proplarına sahip strict (kesin) bir bileşen tipi olarak tanımlıyoruz
  return motionCache.get(as) as React.ComponentType<
    React.ComponentPropsWithoutRef<C> & MotionProps & { ref?: React.ForwardedRef<React.ElementRef<C>> }
  >
}

// ============================================================================
// Types & Interfaces
// ============================================================================
export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "success" | "warning" | "link"
export type ButtonSize = "xs" | "sm" | "md" | "lg" | "xl"
export type ButtonRadius = "none" | "sm" | "md" | "lg" | "full"

export interface ButtonBaseProps {
  variant?: ButtonVariant
  size?: ButtonSize
  radius?: ButtonRadius
  isLoading?: boolean
  loadingText?: string
  loadingPosition?: "left" | "center" | "right"
  isDisabled?: boolean
  isFullWidth?: boolean
  leftIcon?: React.ReactNode
  rightIcon?: React.ReactNode
  isIconOnly?: boolean
  "aria-label"?: string
}

export type ButtonProps<C extends React.ElementType> = ButtonBaseProps &
  Omit<React.ComponentPropsWithoutRef<C>, keyof ButtonBaseProps | "as" | keyof MotionProps> &
  MotionProps & {
    as?: C
  }

type ButtonComponentType = <C extends React.ElementType = "button">(
  props: ButtonProps<C> & { ref?: React.ForwardedRef<React.ElementRef<C>> }
) => React.ReactElement | null

// ============================================================================
// Design Token Eşleştirmeleri
// ============================================================================
const variantStyles: Record<ButtonVariant, string> = {
  primary: "bg-[var(--primary)] text-[var(--text-on-primary)] hover:bg-[var(--primary-hover)] active:bg-[var(--primary-active)] shadow-[var(--shadow-sm)]",
  secondary: "bg-[var(--secondary)] text-[var(--text-on-secondary)] hover:bg-[var(--secondary-hover)] active:bg-[var(--secondary-active)] shadow-[var(--shadow-sm)]",
  outline: "border-[var(--border-width-sm)] border-[var(--border-muted)] bg-transparent text-[var(--text-main)] hover:bg-[var(--bg-hover)] active:bg-[var(--bg-active)]",
  ghost: "bg-transparent text-[var(--text-main)] hover:bg-[var(--bg-hover)] active:bg-[var(--bg-active)]",
  danger: "bg-[var(--error)] text-[var(--text-on-error)] hover:bg-[var(--error-hover)] active:bg-[var(--error-active)] shadow-[var(--shadow-sm)]",
  success: "bg-[var(--success)] text-[var(--text-on-success)] hover:bg-[var(--success-hover)] active:bg-[var(--success-active)] shadow-[var(--shadow-sm)]",
  warning: "bg-[var(--warning)] text-[var(--text-on-warning)] hover:bg-[var(--warning-hover)] active:bg-[var(--warning-active)] shadow-[var(--shadow-sm)]",
  link: "bg-transparent text-[var(--primary)] underline-offset-4 hover:underline p-0 h-auto font-normal disabled:text-[var(--text-muted)] disabled:no-underline disabled:opacity-50",
}

const sizeStyles: Record<ButtonSize, string> = {
  xs: "px-[var(--spacing-2)] py-[var(--spacing-1)] text-[var(--text-xs)] h-[var(--size-7)]",
  sm: "px-[var(--spacing-3)] py-[var(--spacing-1-5)] text-[var(--text-sm)] h-[var(--size-8)]",
  md: "px-[var(--spacing-4)] py-[var(--spacing-2)] text-[var(--text-base)] h-[var(--size-10)]",
  lg: "px-[var(--spacing-5)] py-[var(--spacing-2-5)] text-[var(--text-lg)] h-[var(--size-11)]",
  xl: "px-[var(--spacing-6)] py-[var(--spacing-3)] text-[var(--text-xl)] h-[var(--size-12)]",
}

const iconOnlySizeStyles: Record<ButtonSize, string> = {
  xs: "w-[var(--size-7)] h-[var(--size-7)] p-0",
  sm: "w-[var(--size-8)] h-[var(--size-8)] p-0",
  md: "w-[var(--size-10)] h-[var(--size-10)] p-0",
  lg: "w-[var(--size-11)] h-[var(--size-11)] p-0",
  xl: "w-[var(--size-12)] h-[var(--size-12)] p-0",
}

const radiusStyles: Record<ButtonRadius, string> = {
  none: "rounded-[var(--radius-none)]",
  sm: "rounded-[var(--radius-sm)]",
  md: "rounded-[var(--radius-md)]",
  lg: "rounded-[var(--radius-lg)]",
  full: "rounded-[var(--radius-full)]",
}

// ============================================================================
// Ana Bileşen: Button
// ============================================================================
export const Button = React.forwardRef(
  <C extends React.ElementType = "button">(
    props: ButtonProps<C>,
    ref: React.ForwardedRef<React.ElementRef<C>>
  ) => {
    const {
      as,
      variant = "primary",
      size = "md",
      radius = "md",
      isLoading = false,
      loadingText,
      loadingPosition = "center",
      isDisabled = false,
      isFullWidth = false,
      leftIcon,
      rightIcon,
      isIconOnly = false,
      "aria-label": ariaLabel,
      children,
      className,
      type = "button",
      ...rest
    } = props

    const Component = (as || "button") as C
    const disabledState = isDisabled || isLoading

    if (process.env.NODE_ENV !== "production") {
      // eslint-disable-next-line react-hooks/rules-of-hooks
      React.useEffect(() => {
        if (isIconOnly && !ariaLabel) {
          console.warn(
            "AIPUSULA UI [Button]: 'aria-label' is required when 'isIconOnly' is true to ensure WCAG 2.2 AA compliance."
          )
        }
      }, [isIconOnly, ariaLabel])
    }

    const MotionComponent = getMotionComponent<C>(Component)

    const baseStyles = cn(
      "inline-flex items-center justify-center font-[var(--font-weight-medium)]",
      "transition-colors border-none cursor-pointer select-none relative overflow-hidden",
      "focus:outline-none focus-visible:ring-[var(--focus-ring-width)]",
      "focus-visible:ring-[var(--primary)] focus-visible:ring-offset-[var(--focus-ring-offset)]",
      "focus-visible:outline-none",
      "disabled:opacity-[var(--opacity-disabled)] disabled:cursor-not-allowed disabled:pointer-events-none",
      "forced-colors:border-[var(--border-width-sm)] forced-colors:border-[WindowText]",
      isFullWidth ? "w-full flex" : "w-auto",
      isIconOnly ? iconOnlySizeStyles[size] : sizeStyles[size],
      variantStyles[variant],
      radiusStyles[radius]
    )

    const animationConfig = !disabledState
      ? {
          whileHover: { scale: 1.015 },
          whileTap: { scale: 0.985 },
          transition: {
            duration: motionTokens.duration.fast,
            ease: motionTokens.ease.default,
          },
        }
      : {}

    // Doğrudan hedef C bileşeninin proplarına güvenli döküm, "unknown" köprüsü yok.
    const nativeProps = rest as React.ComponentPropsWithoutRef<C>

    const renderContent = () => {
      if (isLoading && loadingPosition === "center") {
        return (
          <AnimatePresence mode="wait">
            <motion.span
              key="loader-center"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: motionTokens.duration.normal, ease: motionTokens.ease.default }}
              className="inline-flex items-center justify-center absolute"
            >
              <Spinner />
            </motion.span>
          </AnimatePresence>
        )
      }

      return (
        <span
          className={cn(
            "inline-flex items-center justify-center whitespace-nowrap pointer-events-none",
            "gap-[var(--button-icon-gap,var(--spacing-2))]",
            isLoading && loadingPosition === "center" ? "opacity-0" : "opacity-100"
          )}
        >
          {isLoading && loadingPosition === "left" ? (
            <Spinner />
          ) : (
            leftIcon && (
              <span className="flex items-center justify-center shrink-0" aria-hidden="true">
                {leftIcon}
              </span>
            )
          )}

          {!isIconOnly && <span>{isLoading && loadingText ? loadingText : children}</span>}

          {isLoading && loadingPosition === "right" ? (
            <Spinner />
          ) : (
            rightIcon && (
              <span className="flex items-center justify-center shrink-0" aria-hidden="true">
                {rightIcon}
              </span>
            )
          )}
        </span>
      )
    }

    return (
      <MotionComponent
        ref={ref}
        type={Component === "button" ? type : undefined}
        className={cn(baseStyles, className)}
        disabled={disabledState}
        aria-label={ariaLabel}
        aria-disabled={disabledState}
        aria-busy={isLoading}
        aria-live={isLoading ? "polite" : "off"}
        data-variant={variant}
        data-size={size}
        data-loading={isLoading ? "true" : undefined}
        data-disabled={disabledState ? "true" : undefined}
        data-icon-only={isIconOnly ? "true" : undefined}
        {...animationConfig}
        {...nativeProps}
      >
        {renderContent()}
      </MotionComponent>
    )
  }
) as ButtonComponentType

Button.displayName = "Button"
