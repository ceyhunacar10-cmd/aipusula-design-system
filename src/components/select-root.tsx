"use client"

import * as React from "react"
import { useSelectState } from "./select.context"
import { selectTokens } from "./select.tokens"
import { cn } from "@/shared/utils/cn"

export type SelectLabelProps = React.ComponentPropsWithoutRef<"label">

export const SelectLabel = React.forwardRef<HTMLLabelElement, SelectLabelProps>(
  ({ className, children, style, ...props }, ref) => {
    const { triggerId, size, disabled } = useSelectState()
    const tokens = selectTokens.size[size]

    const labelStyle = React.useMemo(() => {
      return {
        fontSize: tokens.fontSize,
        fontWeight: tokens.fontWeight,
      }
    }, [tokens])

    return (
      <label
        ref={ref}
        htmlFor={triggerId}
        style={{
          ...labelStyle,
          ...style,
        }}
        className={cn(
          "text-sm font-medium leading-none cursor-default select-none",
          disabled && "opacity-50 cursor-not-allowed",
          className
        )}
        {...props}
      >
        {children}
      </label>
    )
  }
)

SelectLabel.displayName = "SelectLabel"
