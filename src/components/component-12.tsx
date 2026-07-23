"use client"

import * as React from "react"

export interface UseScrollIntoViewReturn {
  readonly registerContainer: (element: HTMLElement | null) => void
  readonly registerItem: (index: number, element: HTMLElement | null) => void
  readonly scrollToIndex: (index: number) => void
}

export function useScrollIntoView(): UseScrollIntoViewReturn {
  const containerRef = React.useRef<HTMLElement | null>(null)
  const itemsMapRef = React.useRef<Map<number, HTMLElement>>(new Map())

  const registerContainer = React.useCallback((element: HTMLElement | null): void => {
    containerRef.current = element
  }, [])

  const registerItem = React.useCallback((index: number, element: HTMLElement | null): void => {
    if (element === null) {
      itemsMapRef.current.delete(index)
    } else {
      itemsMapRef.current.set(index, element)
    }
  }, [])

  const scrollToIndex = React.useCallback((index: number): void => {
    const container = containerRef.current
    if (container === null) {
      return
    }

    const item = itemsMapRef.current.get(index)
    if (item === undefined) {
      return
    }

    const containerRect = container.getBoundingClientRect()
    const itemRect = item.getBoundingClientRect()

    const containerTop = containerRect.top
    const containerBottom = containerRect.bottom
    const itemTop = itemRect.top
    const itemBottom = itemRect.bottom

    let nextScrollTop = container.scrollTop

    if (itemTop < containerTop) {
      nextScrollTop = container.scrollTop + (itemTop - containerTop)
    } else if (itemBottom > containerBottom) {
      nextScrollTop = container.scrollTop + (itemBottom - containerBottom)
    }

    if (container.scrollTop !== nextScrollTop) {
      container.scrollTop = nextScrollTop
    }
  }, [])

  return {
    registerContainer,
    registerItem,
    scrollToIndex,
  }
}
