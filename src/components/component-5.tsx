import type { SelectSize } from "./select.types"

export interface SelectSizeTokenGroup {
  height: string
  padding: string
  triggerPadding: string
  iconSize: string
  borderRadius: string
  fontSize: string
  fontWeight: string
  gap: string
}

export interface SelectAnimationTokenGroup {
  duration: string
  easing: string
}

export interface SelectLayoutTokenGroup {
  maxDropdownHeight: string
  scrollPadding: string
}

export interface SelectStateTokenGroup {
  disabledOpacity: string
  invalidBorder: string
  focusRing: string
}

export interface SelectTokenMap {
  size: Record<SelectSize, SelectSizeTokenGroup>
  animation: SelectAnimationTokenGroup
  layout: SelectLayoutTokenGroup
  state: SelectStateTokenGroup
}

export const selectTokens: SelectTokenMap = {
  size: {
    sm: {
      height: "var(--size-8)",
      padding: "var(--spacing-1) var(--spacing-2)",
      triggerPadding: "0 var(--spacing-3)",
      iconSize: "var(--size-3-5)",
      borderRadius: "var(--radius-sm)",
      fontSize: "var(--text-sm)",
      fontWeight: "var(--font-weight-medium)",
      gap: "var(--spacing-1-5)",
    },
    md: {
      height: "var(--size-10)",
      padding: "var(--spacing-1-5) var(--spacing-2-5)",
      triggerPadding: "0 var(--spacing-4)",
      iconSize: "var(--size-4)",
      borderRadius: "var(--radius-md)",
      fontSize: "var(--text-base)",
      fontWeight: "var(--font-weight-medium)",
      gap: "var(--spacing-2)",
    },
    lg: {
      height: "var(--size-12)",
      padding: "var(--spacing-2) var(--spacing-3)",
      triggerPadding: "0 var(--spacing-5)",
      iconSize: "var(--size-5)",
      borderRadius: "var(--radius-lg)",
      fontSize: "var(--text-lg)",
      fontWeight: "var(--font-weight-medium)",
      gap: "var(--spacing-2-5)",
    },
  },
  animation: {
    duration: "var(--duration-fast)",
    easing: "var(--ease-out)",
  },
  layout: {
    maxDropdownHeight: "var(--size-64)",
    scrollPadding: "var(--spacing-1)",
  },
  state: {
    disabledOpacity: "var(--opacity-disabled)",
    invalidBorder: "var(--error)",
    focusRing: "var(--focus-ring-width)",
  },
}
