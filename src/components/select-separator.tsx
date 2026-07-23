"use client"

import * as React from "react"
import { cn } from "@/shared/utils/cn"

export type SelectGroupProps = React.ComponentPropsWithoutRef<"div">

export const SelectGroup = React.forwardRef<HTMLDivElement, SelectGroupProps>(
  ({ className, children, style, ...props }, ref) => {
    return (
      <div
        ref={ref}
        role="group"
        style={style}
        className={cn("w-full", className)}
        {...props}
      >
        {children}
      </div>
    )
  }
)

SelectGroup.displayName = "SelectGroup"
