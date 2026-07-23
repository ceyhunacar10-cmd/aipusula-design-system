"use client"

import * as React from "react"
import { useSelectState } from "./select.context"
import { selectTokens } from "./select.tokens"
import { cn } from "@/shared/utils/cn"

export interface SelectIconProps extends React.ComponentPropsWithoutRef<"span"> {
  children?: React.ReactNode
}

export function SelectIcon({
  className,
  children,
  ...props
}: SelectIconProps) {
  const { open, size, disabled } = useSelectState()
  const tokens = selectTokens.size[size]

  const iconStyle = React.useMemo(() => {
    return {
      width: tokens.iconSize,
      height: tokens.iconSize,
    }
  }, [tokens])

  return (
    <span
      aria-hidden="true"
      style={iconStyle}
      className={cn(
        "inline-flex items-center justify-center transition-transform duration-200 shrink-0",
        open && "rotate-180",
        disabled && "opacity-50",
        className
      )}
      {...props}
    >
      {children != null ? (
        children
      ) : (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-full h-full"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      )}
    </span>
  )
}
