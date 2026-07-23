"use client"

import * as React from "react"

export type TypeaheadItem = {
  readonly textValue?: string
} | string

export interface UseTypeaheadReturn {
  readonly registerKey: (key: string, currentIndex?: number) => number
  readonly reset: () => void
}

export function useTypeahead<T extends TypeaheadItem>(
  items: readonly T[]
): UseTypeaheadReturn {
  const bufferRef = React.useRef<string>("")
  const timeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)

  const reset = React.useCallback((): void => {
    bufferRef.current = ""
    if (timeoutRef.current !== null) {
      clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }
  }, [])

  const registerKey = React.useCallback(
    (key: string, currentIndex: number = -1): number => {
      if (timeoutRef.current !== null) {
        clearTimeout(timeoutRef.current)
      }

      const normalizedKey = key.normalize("NFC").toLocaleLowerCase("tr")
      const currentBuffer = bufferRef.current
      const isRepeatedSingleKey = currentBuffer.length === 1 && currentBuffer === normalizedKey

      if (currentBuffer === "") {
        bufferRef.current = normalizedKey
      } else if (currentBuffer.length === 1 && currentBuffer !== normalizedKey) {
        bufferRef.current = currentBuffer + normalizedKey
      } else if (currentBuffer.length > 1) {
        bufferRef.current += normalizedKey
      }

      timeoutRef.current = setTimeout(() => {
        reset()
      }, 500)

      const searchTerm = bufferRef.current

      if (searchTerm === "" || items.length === 0) {
        return -1
      }

      const startIdx = isRepeatedSingleKey && currentIndex >= 0 ? (currentIndex + 1) % items.length : 0

      for (let i = 0; i < items.length; i++) {
        const index = (startIdx + i) % items.length
        const item = items[index]
        const text = typeof item === "string" ? item : (item.textValue ?? "")

        if (text.normalize("NFC").toLocaleLowerCase("tr").startsWith(searchTerm)) {
          return index
        }
      }

      return -1
    },
    [items, reset]
  )

  return {
    registerKey,
    reset,
  }
}
