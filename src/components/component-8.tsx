"use client"

import { useState, useCallback, useMemo, useId, useRef, useEffect } from "react"
import type { SetStateAction } from "react"
import { SelectStateProvider, SelectActionsProvider, type SelectItemRegistration } from "./select.context"
import type { SelectProps, SelectValue } from "./select.types"

export function Select({
  children,
  value,
  defaultValue,
  onChange,
  open,
  defaultOpen = false,
  onOpenChange,
  size = "md",
  disabled = false,
  invalid = false,
  readOnly = false,
  name,
  required,
}: SelectProps) {
  const id = useId()
  const triggerRef = useRef<HTMLButtonElement | null>(null)

  const isValueControlled = value !== undefined
  const [internalValue, setInternalValue] = useState<SelectValue | undefined>(defaultValue)
  const currentValue = isValueControlled ? value : internalValue

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" && isValueControlled && onChange === undefined && !readOnly) {
      console.warn("AIPUSULA UI: <Select> bileşenine 'value' prop'u geçildi ancak 'onChange' tanımlanmadı.")
    }
  }, [isValueControlled, onChange, readOnly])

  const handleValueChange = useCallback(
    (newValue: SelectValue) => {
      if (disabled || readOnly) return
      if (!isValueControlled) {
        setInternalValue(newValue)
      }
      if (onChange) {
        onChange(newValue)
      }
    },
    [disabled, readOnly, isValueControlled, onChange]
  )

  const isOpenControlled = open !== undefined
  const [internalOpen, setInternalOpen] = useState<boolean>(defaultOpen)
  const currentOpen = isOpenControlled ? open : internalOpen

  const openRef = useRef(currentOpen)
  useEffect(() => {
    openRef.current = currentOpen
  }, [currentOpen])

  const handleOpenChange = useCallback(
    (action: SetStateAction<boolean>) => {
      if (disabled || readOnly) return
      const newValue = typeof action === "function" ? action(openRef.current) : action
      if (!isOpenControlled) {
        setInternalOpen(newValue)
      }
      if (onOpenChange) {
        onOpenChange(newValue)
      }
    },
    [disabled, readOnly, isOpenControlled, onOpenChange]
  )

  const [items, setItems] = useState<SelectItemRegistration[]>([])
  const [highlightedIndex, setHighlightedIndex] = useState<number | null>(null)

  const registerItem = useCallback((item: SelectItemRegistration) => {
    setItems((prev) => {
      if (prev.some((i) => i.id === item.id)) return prev
      return [...prev, item]
    })
  }, [])

  const unregisterItem = useCallback((itemId: string) => {
    setItems((prev) => prev.filter((i) => i.id !== itemId))
  }, [])

  const moveHighlight = useCallback((direction: number) => {
    setItems((prevItems) => {
      const enabledIndices = prevItems
        .map((item, idx) => (!item.disabled ? idx : -1))
        .filter((idx) => idx !== -1)

      if (enabledIndices.length === 0) return prevItems

      setHighlightedIndex((current) => {
        if (current === null) return enabledIndices[0] ?? null
        const currentIndex = enabledIndices.indexOf(current)
        if (currentIndex === -1) return enabledIndices[0] ?? null
        const nextIndex = (currentIndex + direction + enabledIndices.length) % enabledIndices.length
        return enabledIndices[nextIndex] ?? null
      })

      return prevItems
    })
  }, [])

  const stateValue = useMemo(
    () => ({
      value: currentValue,
      open: currentOpen,
      highlightedIndex,
      items,
      disabled,
      invalid,
      readOnly,
      size,
      id,
      triggerId: `${id}-trigger`,
      contentId: `${id}-content`,
      labelId: `${id}-label`,
      triggerRef,
    }),
    [
      currentValue,
      currentOpen,
      highlightedIndex,
      items,
      disabled,
      invalid,
      readOnly,
      size,
      id,
    ]
  )

  const actionsValue = useMemo(
    () => ({
      setOpen: handleOpenChange,
      setValue: handleValueChange,
      registerItem,
      unregisterItem,
      moveHighlight,
    }),
    [handleOpenChange, handleValueChange, registerItem, unregisterItem, moveHighlight]
  )

  return (
    <SelectStateProvider value={stateValue}>
      <SelectActionsProvider value={actionsValue}>
        {children}
        {name ? (
          <select
            key={String(currentValue ?? "")}
            name={name}
            defaultValue={currentValue ?? ""}
            required={required}
            disabled={disabled}
            aria-hidden="true"
            tabIndex={-1}
            className="sr-only"
          >
            <option value={currentValue ?? ""} />
          </select>
        ) : null}
      </SelectActionsProvider>
    </SelectStateProvider>
  )
}
