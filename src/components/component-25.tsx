"use client"

import * as React from "react"
import type { MenuLabelProps } from "./Menu.types"

export const MenuLabel = React.forwardRef<HTMLDivElement, MenuLabelProps>(
  (props, forwardedRef) => {
    const { children, ...restProps } = props

    return (
      <div
        {...restProps}
        ref={forwardedRef}
        role="presentation"
      >
        {children}
      </div>
    )
  }
)

MenuLabel.displayName = "MenuLabel"
