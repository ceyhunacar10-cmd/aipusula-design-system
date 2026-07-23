"use client"

import * as React from "react"
import { useMenuContext } from "./Menu.context"
import type { MenuTriggerProps } from "./Menu.types"

export const MenuTrigger = React.forwardRef<HTMLButtonElement, MenuTriggerProps>(
  (props, forwardedRef) => {
    const { onClick, disabled, children, ...restProps } = props
    const { isOpen, setOpen, triggerId, contentId } = useMenuContext()

    const handleTriggerClick = React.useCallback(
      (event: React.MouseEvent<HTMLButtonElement>): void => {
        onClick?.(event)
        if (!event.defaultPrevented) {
          setOpen(!isOpen, "trigger-click")
        }
      },
      [onClick, isOpen, setOpen]
    )

    const ariaControls = isOpen ? contentId : undefined
    const isDisabled = disabled ?? false

    return (
      <button
        type="button"
        {...restProps}
        id={triggerId}
        ref={forwardedRef}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={ariaControls}
        disabled={isDisabled}
        onClick={(event: React.MouseEvent<HTMLButtonElement>) => {
          if (isDisabled) {
            return
          }
          handleTriggerClick(event)
        }}
      >
        {children}
      </button>
    )
  }
)

MenuTrigger.displayName = "MenuTrigger"
