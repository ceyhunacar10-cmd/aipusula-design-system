"use client"

import * as React from "react"

export type KeyboardNavigationItem = {
  readonly disabled?: boolean
}

export interface UseKeyboardNavigationReturn {
  readonly getNextIndex: (currentIndex: number) => number
  readonly getPreviousIndex: (currentIndex: number) => number
  readonly getHomeIndex: () => number
  readonly getEndIndex: () => number
  readonly getPageUpIndex: (currentIndex: number, pageSize: number) => number
  readonly getPageDownIndex: (currentIndex: number, pageSize: number) => number
}

export function useKeyboardNavigation<T extends KeyboardNavigationItem>(
  items: readonly T[]
): UseKeyboardNavigationReturn {
  const findNextValidIndex = React.useCallback(
    (startIndex: number, direction: 1 | -1): number => {
      const length = items.length
      if (length === 0) {
        return -1
      }

      for (let i = 0; i < length; i++) {
        const rawIndex = startIndex + direction * i
        const index = (rawIndex % length + length) % length
        const item = items[index]
        if (item !== undefined && !item.disabled) {
          return index
        }
      }

      return -1
    },
    [items]
  )

  const getNextIndex = React.useCallback(
    (currentIndex: number): number => {
      const start = currentIndex < 0 ? items.length - 1 : currentIndex
      return findNextValidIndex(start + 1, 1)
    },
    [findNextValidIndex, items.length]
  )

  const getPreviousIndex = React.useCallback(
    (currentIndex: number): number => {
      const start = currentIndex < 0 ? 0 : currentIndex
      return findNextValidIndex(start - 1, -1)
    },
    [findNextValidIndex, items.length]
  )

  const getHomeIndex = React.useCallback((): number => {
    return findNextValidIndex(0, 1)
  }, [findNextValidIndex])

  const getEndIndex = React.useCallback((): number => {
    return findNextValidIndex(items.length - 1, -1)
  }, [findNextValidIndex, items.length])

  const getPageUpIndex = React.useCallback(
    (currentIndex: number, pageSize: number): number => {
      const length = items.length
      if (length === 0) {
        return -1
      }
      const safeCurrent = currentIndex < 0 ? 0 : currentIndex
      const target = Math.max(0, safeCurrent - pageSize)
      return findNextValidIndex(target, -1)
    },
    [findNextValidIndex, items.length]
  )

  const getPageDownIndex = React.useCallback(
    (currentIndex: number, pageSize: number): number => {
      const length = items.length
      if (length === 0) {
        return -1
      }
      const safeCurrent = currentIndex < 0 ? 0 : currentIndex
      const target = Math.min(length - 1, safeCurrent + pageSize)
      return findNextValidIndex(target, 1)
    },
    [findNextValidIndex, items.length]
  )

  return {
    getNextIndex,
    getPreviousIndex,
    getHomeIndex,
    getEndIndex,
    getPageUpIndex,
    getPageDownIndex,
  }
}
