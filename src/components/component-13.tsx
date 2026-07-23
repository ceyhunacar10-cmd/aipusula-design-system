"use client"

import * as React from "react"

export type FocusManagerItem = {
  readonly disabled?: boolean
}

export interface UseSelectFocusManagerReturn {
  readonly registerTrigger: (element: HTMLElement | null) => void
  readonly registerItem: (index: number, element: HTMLElement | null) => void
  readonly getInitialFocusIndex: (selectedIndex: number) => number
  readonly getItemElement: (index: number) => HTMLElement | null
  readonly getTriggerElement: () => HTMLElement | null
}

export function useSelectFocusManager<T extends FocusManagerItem>(
  items: readonly T[]
): UseSelectFocusManagerReturn {
  const triggerRef = React.useRef<HTMLElement | null>(null)
  const itemsMapRef = React.useRef<Map<number, HTMLElement>>(new Map())

  const registerTrigger = React.useCallback((element: HTMLElement | null): void => {
    triggerRef.current = element
  }, [])

  const registerItem = React.useCallback((index: number, element: HTMLElement | null): void => {
    if (element === null) {
      itemsMapRef.current.delete(index)
    } else {
      itemsMapRef.current.set(index, element)
    }
  }, [])

  const getInitialFocusIndex = React.useCallback(
    (selectedIndex: number): number => {
      if (selectedIndex >= 0 && selectedIndex < items.length) {
        const selectedItem = items[selectedIndex]
        if (selectedItem !== undefined && !selectedItem.disabled) {
          return selectedIndex
        }
      }

      for (let i = 0; i < items.length; i++) {
        const item = items[i]
        if (item !== undefined && !item.disabled) {
          return i
        }
      }

      return -1
    },
    [items]
  )

  const getItemElement = React.useCallback(
    (index: number): HTMLElement | null => {
      const item = items[index]
      if (item === undefined || item.disabled) {
        return null
      }

      return itemsMapRef.current.get(index) ?? null
    },
    [items]
  )

  const getTriggerElement = React.useCallback((): HTMLElement | null => {
    return triggerRef.current
  }, [])

  return {
    registerTrigger,
    registerItem,
    getInitialFocusIndex,
    getItemElement,
    getTriggerElement,
  }
}
