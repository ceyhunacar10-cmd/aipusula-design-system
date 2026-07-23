"use client"

import * as React from "react"

export interface UseKeyboardNavigationReturn {
  readonly getNextIndex: (currentIndex: number) => number
  readonly getPreviousIndex: (currentIndex: number) => number
  readonly getHomeIndex: () => number
  readonly getEndIndex: () => number
  readonly getPageUpIndex: (currentIndex: number, pageSize: number) => number
  readonly getPageDownIndex: (currentIndex: number, pageSize: number) => number
}

export interface UseTypeaheadReturn {
  readonly registerKey: (key: string, currentIndex?: number) => number
  readonly reset: () => void
}

export interface UseScrollIntoViewReturn {
  readonly scrollToIndex: (index: number) => void
}

export interface UseSelectInteractionsProps {
  readonly highlightedIndex: number
  readonly pageSize: number
  readonly keyboardNavigation: UseKeyboardNavigationReturn
  readonly typeahead: UseTypeaheadReturn
  readonly scrollManager: UseScrollIntoViewReturn
  readonly onHighlightChange: (index: number) => void
  readonly onSelect: (index: number) => void
  readonly onClose: () => void
}

export interface UseSelectInteractionsReturn {
  readonly handleKeyDown: (event: React.KeyboardEvent<HTMLElement>) => void
}

export function useSelectInteractions(
  props: UseSelectInteractionsProps
): UseSelectInteractionsReturn {
  const {
    highlightedIndex,
    pageSize,
    keyboardNavigation,
    typeahead,
    scrollManager,
    onHighlightChange,
    onSelect,
    onClose,
  } = props

  const updateHighlight = React.useCallback(
    (newIndex: number): void => {
      if (newIndex < 0) {
        return
      }
      onHighlightChange(newIndex)
      scrollManager.scrollToIndex(newIndex)
    },
    [onHighlightChange, scrollManager]
  )

  const handleKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLElement>): void => {
      const { key, ctrlKey, metaKey, altKey } = event

      if (ctrlKey || metaKey || altKey) {
        return
      }

      let nextIndex = -1

      switch (key) {
        case "ArrowDown":
          event.preventDefault()
          nextIndex = keyboardNavigation.getNextIndex(highlightedIndex)
          updateHighlight(nextIndex)
          break
        case "ArrowUp":
          event.preventDefault()
          nextIndex = keyboardNavigation.getPreviousIndex(highlightedIndex)
          updateHighlight(nextIndex)
          break
        case "Home":
          event.preventDefault()
          nextIndex = keyboardNavigation.getHomeIndex()
          updateHighlight(nextIndex)
          break
        case "End":
          event.preventDefault()
          nextIndex = keyboardNavigation.getEndIndex()
          updateHighlight(nextIndex)
          break
        case "PageUp":
          event.preventDefault()
          nextIndex = keyboardNavigation.getPageUpIndex(highlightedIndex, pageSize)
          updateHighlight(nextIndex)
          break
        case "PageDown":
          event.preventDefault()
          nextIndex = keyboardNavigation.getPageDownIndex(highlightedIndex, pageSize)
          updateHighlight(nextIndex)
          break
        case "Enter":
        case " ":
          event.preventDefault()
          if (highlightedIndex >= 0) {
            onSelect(highlightedIndex)
            onClose()
          }
          break
        case "Escape":
          event.preventDefault()
          onClose()
          break
        case "Tab":
          onClose()
          break
        default:
          if (key.length === 1) {
            const typeaheadIndex = typeahead.registerKey(key, highlightedIndex)
            if (typeaheadIndex >= 0) {
              updateHighlight(typeaheadIndex)
            }
          }
          break
      }
    },
    [
      highlightedIndex,
      pageSize,
      keyboardNavigation,
      typeahead,
      updateHighlight,
      onSelect,
      onClose,
    ]
  )

  return {
    handleKeyDown,
  }
}
