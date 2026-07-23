"use client"

import * as React from "react"
import { useSelectState, useSelectActions } from "./select.context"
import { selectTokens } from "./select.tokens"
import { mergeRefs } from "@/shared/utils/mergeRefs"
import { cn } from "@/shared/utils/cn"
import type { SelectTriggerProps } from "./select.types"

export const SelectTrigger = React.forwardRef<HTMLButtonElement, SelectTriggerProps>(
  ({ className, children, onClick, onKeyDown, ...props }, ref) => {
    const {
      triggerId,
      contentId,
      labelId,
      open,
      disabled,
      invalid,
      readOnly,
      size,
      triggerRef,
    } = useSelectState()

    const { setOpen, moveHighlight } = useSelectActions()

    const tokens = selectTokens.size[size]
    const stateTokens = selectTokens.state

    const handleClick = React.useCallback(
      (event: React.MouseEvent<HTMLButtonElement>) => {
        if (disabled || readOnly) return
        onClick?.(event)
        if (event.defaultPrevented) return
        setOpen((prev) => !prev)
      },
      [disabled, readOnly, setOpen, onClick]
    )

    const handleKeyDown = React.useCallback(
      (event: React.KeyboardEvent<HTMLButtonElement>) => {
        if (disabled || readOnly) return
        onKeyDown?.(event)
        if (event.defaultPrevented) return

        if (["Enter", " ", "ArrowDown", "ArrowUp"].includes(event.key)) {
          event.preventDefault()
          if (!open) {
            setOpen(true)
          } else {
            if (event.key === "ArrowDown") {
              moveHighlight(1)
            } else if (event.key === "ArrowUp") {
              moveHighlight(-1)
            }
          }
        }
      },
      [disabled, readOnly, open, setOpen, moveHighlight, onKeyDown]
    )

    const combinedRef = React.useMemo(
      () => mergeRefs(ref, triggerRef),
      [ref, triggerRef]
    )

    const triggerStyle = React.useMemo(() => {
      return {
        height: tokens.height,
        padding: tokens.triggerPadding,
        borderRadius: tokens.borderRadius,
        fontSize: tokens.fontSize,
        fontWeight: tokens.fontWeight,
        gap: tokens.gap,
        opacity: disabled ? stateTokens.disabledOpacity : undefined,
        borderColor: invalid ? stateTokens.invalidBorder : undefined,
        outlineWidth: stateTokens.focusRing,
      }
    }, [tokens, stateTokens, disabled, invalid])

    return (
      <button
        ref={combinedRef}
        id={triggerId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={contentId}
        aria-labelledby={labelId}
        aria-disabled={disabled}
        aria-invalid={invalid}
        disabled={disabled}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        style={triggerStyle}
        className={cn(
          "flex items-center justify-between w-full border border-input bg-background text-foreground transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer disabled:cursor-not-allowed",
          className
        )}
        {...props}
      >
        {children}
      </button>
    )
  }
)

SelectTrigger.displayName = "SelectTrigger"
