"use client"

import * as React from "react"
import { MenuContext } from "./Menu.context"
import type { OpenChangeReason, MenuContextValue } from "./Menu.types"

export interface MenuRootProps {
  readonly open?: boolean
  readonly defaultOpen?: boolean
  readonly onOpenChange?: (open: boolean, reason?: OpenChangeReason) => void
  readonly children: React.ReactNode
}

export function MenuRoot(props: MenuRootProps): React.JSX.Element {
  const { open, defaultOpen = false, onOpenChange, children } = props

  const [isOpenState, setIsOpenState] = React.useState<boolean>(defaultOpen)
  const [activeItemId, setActiveItemId] = React.useState<string | null>(null)

  const isControlled = open !== undefined
  const isOpen = isControlled ? open : isOpenState

  const triggerId = React.useId()
  const contentId = React.useId()

  const itemRegistryRef = React.useRef<Map<string, HTMLElement>>(new Map())

  const setOpen = React.useCallback(
    (nextOpen: boolean, reason?: OpenChangeReason): void => {
      if (!isControlled) {
        setIsOpenState(nextOpen)
      }
      onOpenChange?.(nextOpen, reason)
    },
    [isControlled, onOpenChange]
  )

  const registerItem = React.useCallback((id: string, element: HTMLElement | null): void => {
    if (element === null) {
      itemRegistryRef.current.delete(id)
    } else {
      itemRegistryRef.current.set(id, element)
    }
  }, [])

  const getItemElement = React.useCallback((id: string): HTMLElement | null => {
    return itemRegistryRef.current.get(id) ?? null
  }, [])

  const contextValue = React.useMemo<MenuContextValue>(
    () => ({
      isOpen,
      setOpen,
      activeItemId,
      setActiveItemId,
      triggerId,
      contentId,
      registerItem,
      getItemElement,
    }),
    [isOpen, setOpen, activeItemId, triggerId, contentId, registerItem, getItemElement]
  )

  return (
    <MenuContext.Provider value={contextValue}>
      {children}
    </MenuContext.Provider>
  )
}
