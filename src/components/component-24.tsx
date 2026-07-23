"use client"

import * as React from "react"
import type { MenuGroupProps } from "./Menu.types"

export const MenuGroup = React.forwardRef<HTMLDivElement, MenuGroupProps>(
  (props, forwardedRef) => {
    const {
      children,
      "aria-labelledby": ariaLabelledBy,
      ...restProps
    } = props

    return (
      <div
        {...restProps}
        ref={forwardedRef}
        role="group"
        aria-labelledby={ariaLabelledBy}
      >
        {children}
      </div>
    )
  }
)

MenuGroup.displayName = "MenuGroup"
