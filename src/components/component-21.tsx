"use client"

import * as React from "react"
import { useMenuContext } from "./Menu.context"
import type { MenuContentProps } from "./Menu.types"

export const MenuContent = React.forwardRef<HTMLDivElement, MenuContentProps>(
  (props, forwardedRef) => {
    const { children, ...restProps } = props
    const { isOpen, contentId, triggerId } = useMenuContext()

    if (!isOpen) {
      return null
    }

    return (
      <div
        {...restProps}
        id={contentId}
        ref={forwardedRef}
        role="menu"
        tabIndex={-1}
        aria-labelledby={triggerId}
      >
        {children}
      </div>
    )
  }
)

MenuContent.displayName = "MenuContent"
