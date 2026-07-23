"use client"

import * as React from "react"
import { useMenuContext } from "./Menu.context"
import type { MenuItemProps } from "./Menu.types"

export const MenuItem = React.forwardRef<HTMLDivElement, MenuItemProps>(
  (props, forwardedRef) => {
    const {
      id: userProvidedId,
      disabled,
      children,
      onClick,
      onSelect,
      ...restProps
    } = props

    const { registerItem, setOpen } = useMenuContext()
    const generatedId = React.useId()
    const id = userProvidedId ?? generatedId

    const handleRef = React.useCallback(
      (node: HTMLDivElement | null): void => {
        registerItem(id, node)
        if (typeof forwardedRef === "function") {
          forwardedRef(node)
        } else if (forwardedRef !== null && forwardedRef !== undefined) {
          forwardedRef.current = node
        }
      },
      [id, registerItem, forwardedRef]
    )

    React.useEffect(() => {
      return () => {
        registerItem(id, null)
      }
    }, [id, registerItem])

    const handleClick = React.useCallback(
      (event: React.MouseEvent<HTMLDivElement>): void => {
        if (disabled) {
          return
        }
        onClick?.(event)
        if (!event.defaultPrevented) {
          onSelect?.()
          setOpen(false, "item-select")
        }
      },
      [disabled, onClick, onSelect, setOpen]
    )

    const isDisabled = disabled ?? false

    return (
      <div
        {...restProps}
        id={id}
        ref={handleRef}
        role="menuitem"
        tabIndex={-1}
        aria-disabled={isDisabled ? true : undefined}
        onClick={handleClick}
      >
        {children}
      </div>
    )
  }
)

MenuItem.displayName = "MenuItem"
