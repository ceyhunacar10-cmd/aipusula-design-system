"use client"

import * as React from "react"
import { useSelectState, useGroupContext } from "./select.context"
import { selectTokens } from "./select.tokens"
import { cn } from "@/shared/utils/cn"

export type SelectGroupLabelProps = React.ComponentPropsWithoutRef<"div">

export const SelectGroupLabel = React.forwardRef<HTMLDivElement, SelectGroupLabelProps>(
  ({ className, children, style, ...props }, ref) => {
    const { labelId } = useGroupContext()
    const { size } = useSelectState()
    const tokens = selectTokens.size[size]

    return (
      <div
        ref={ref}
        id={labelId}
        style={{
          fontSize: tokens.fontSize,
          fontWeight: tokens.fontWeight,
          ...style,
        }}
        className={cn("py-1.5 pl-8 pr-2 text-muted-foreground", className)}
        {...props}
      >
        {children}
      </div>
    )
  }
)

SelectGroupLabel.displayName = "SelectGroupLabel"
