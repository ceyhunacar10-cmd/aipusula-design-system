"use client"

import * as React from "react"
import { useSelectState } from "./select.context"
import { selectTokens } from "./select.tokens"
import { cn } from "@/shared/utils/cn"

export interface SelectValueProps extends React.ComponentPropsWithoutRef<"span"> {
  placeholder?: string
}

export const SelectValue = React.forwardRef<HTMLSpanElement, SelectValueProps>(
  ({ className, placeholder, children, ...props }, ref) => {
    const { value, items, size } = useSelectState()

    const selectedItem = React.useMemo(() => {
      return items.find((item) => item.value === value)
    }, [items, value])

    const displayContent = React.useMemo(() => {
      if (children !== undefined) return children
      if (selectedItem) return selectedItem.textValue
      if (value !== undefined) return String(value)
      return placeholder
    }, [children, selectedItem, value, placeholder])

    const tokens = selectTokens.size[size]

    const spanStyle = React.useMemo(() => {
      return {
        fontSize: tokens.fontSize,
      }
    }, [tokens])

    const isPlaceholder = value === undefined && children === undefined

    return (
      <span
        ref={ref}
        style={spanStyle}
        className={cn(
          "block truncate",
          isPlaceholder && "text-muted-foreground",
          className
        )}
        {...props}
      >
        {displayContent}
      </span>
    )
  }
)

SelectValue.displayName = "SelectValue"
