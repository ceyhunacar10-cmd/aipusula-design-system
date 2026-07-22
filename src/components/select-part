"use client"

import * as React from "react"
import { cn } from "@/shared/utils/cn"

export type SelectSeparatorProps = React.ComponentPropsWithoutRef<"div">

export const SelectSeparator = React.forwardRef<HTMLDivElement, SelectSeparatorProps>(
  ({ className, style, ...props }, ref) => {
    return (
      <div
        ref={ref}
        aria-hidden="true"
        style={style}
        className={cn("-mx-1 my-1 h-px bg-muted", className)}
        {...props}
      />
    )
  }
)

SelectSeparator.displayName = "SelectSeparator"