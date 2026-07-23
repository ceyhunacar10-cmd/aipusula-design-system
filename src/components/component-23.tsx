"use client"

import * as React from "react"
import type { MenuSeparatorProps } from "./Menu.types"

export const MenuSeparator = React.forwardRef<
  HTMLDivElement,
  Omit<MenuSeparatorProps, "children">
>((props, forwardedRef) => {
  return (
    <div
      {...props}
      ref={forwardedRef}
      role="separator"
      aria-orientation="horizontal"
    />
  )
})

MenuSeparator.displayName = "MenuSeparator"
