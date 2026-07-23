"use client"

import { useState, useCallback, useMemo, useId, useRef, useEffect } from "react"
import type { SetStateAction } from "react"
import { SelectProvider } from "./select.context"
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
  const triggerRef = useRef<HTMLButtonElement>(null)

  const isValueControlled = value !== undefined
  const [internalValue, setInternalValue] = useState<SelectValue | undefined>(defaultValue)
  const currentValue = isValueControlled ? value : internalValue

  useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" &&
      isValueControlled &&
      onChange === undefined &&
      !readOnly
    ) {
      console.warn(
        "AIPUSULA UI: <Select> bileşenine 'value' prop'u geçildi ancak 'onChange' tanımlanmadı. " +
        "Bu durum form elemanını salt okunur yapar. Eğer değiştirilebilir olmasını " +
        "istiyorsanız 'defaultValue' kullanın veya 'onChange' handler'ı ekleyin."
      )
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

  const contextValue = useMemo(
    () => ({
      id,
      value: currentValue,
      onChange: handleValueChange,
      open: currentOpen,
      setOpen: handleOpenChange,
      size,
      disabled,
      invalid,
      readOnly,
      triggerRef,
      triggerId: `${id}-trigger`,
      contentId: `${id}-content`,
      labelId: `${id}-label`,
    }),
    [
      id,
      currentValue,
      handleValueChange,
      currentOpen,
      handleOpenChange,
      size,
      disabled,
      invalid,
      readOnly,
    ]
  )

  return (
    <SelectProvider value={contextValue}>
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
    </SelectProvider>
  )
}
