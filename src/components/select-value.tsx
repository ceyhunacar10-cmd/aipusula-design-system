"use client"

import * as React from "react"
import { useSelectState, useSelectActions } from "./select.context"
import { mergeRefs } from "@/shared/utils/mergeRefs"
import { cn } from "@/shared/utils/cn"
import type { SelectItemProps } from "./select.types"

interface ExtendedSelectItemProps extends SelectItemProps {
  textValue?: string
}

export const SelectItem = React.forwardRef<HTMLDivElement, ExtendedSelectItemProps>(
  ({ className, children, value, disabled = false, textValue, onClick, onKeyDown, ...props }, ref) => {
    const id = React.useId()
    const { value: selectedValue, highlightedIndex, items } = useSelectState()
    const { setValue, setOpen, registerItem, unregisterItem } = useSelectActions()

    const resolvedTextValue = React.useMemo(() => {
      if (textValue !== undefined) return textValue
      if (typeof children === "string") return children
      return ""
    }, [textValue, children])

    React.useEffect(() => {
      registerItem({
        id,
        value,
        disabled,
        textValue: resolvedTextValue,
      })
      return () => {
        unregisterItem(id)
      }
    }, [id, value, disabled, resolvedTextValue, registerItem, unregisterItem])

    const index = React.useMemo(() => {
      return items.findIndex((item) => item.id === id)
    }, [items, id])

    const isHighlighted = highlightedIndex === index
    const isSelected = selectedValue === value

    const handleSelect = React.useCallback(() => {
      if (disabled) return
      setValue(value)
      setOpen(false)
    }, [disabled, value, setValue, setOpen])

    const handleClick = React.useCallback(
      (event: React.MouseEvent<HTMLDivElement>) => {
        onClick?.(event)
        if (event.defaultPrevented) return
        handleSelect()
      },
      [onClick, handleSelect]
    )

    const handleKeyDown = React.useCallback(
      (event: React.KeyboardEvent<HTMLDivElement>) => {
        onKeyDown?.(event)
        if (event.defaultPrevented) return

        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault()
          handleSelect()
        }
      },
      [onKeyDown, handleSelect]
    )

    const itemRef = React.useRef<HTMLDivElement | null>(null)
    const combinedRef = React.useMemo(() => mergeRefs(ref, itemRef), [ref])

    return (
      <div
        ref={combinedRef}
        id={id}
        role="option"
        aria-selected={isSelected}
        aria-disabled={disabled}
        tabIndex={disabled ? -1 : isHighlighted ? 0 : -1}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        className={cn(
          "relative flex w-full cursor-default select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none transition-colors focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
          isHighlighted && "bg-accent text-accent-foreground",
          disabled && "pointer-events-none opacity-50",
          className
        )}
        {...props}
      >
        {children}
      </div>
    )
  }
)

SelectItem.displayName = "SelectItem"
