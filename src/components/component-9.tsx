"use client"

import * as React from "react"
import { useSelectState, useSelectActions } from "./select.context"
import { selectTokens } from "./select.tokens"
import { mergeRefs } from "@/shared/utils/mergeRefs"
import { cn } from "@/shared/utils/cn"
import type { SelectContentProps } from "./select.types"

export const SelectContent = React.forwardRef<HTMLDivElement, SelectContentProps>(
  ({ className, children, ...props }, ref) => {
    const { contentId, open, triggerRef } = useSelectState()
    const { setOpen } = useSelectActions()

    const contentRef = React.useRef<HTMLDivElement | null>(null)
    const prevOpenRef = React.useRef(open)

    React.useEffect(() => {
      if (prevOpenRef.current && !open) {
        triggerRef.current?.focus()
      }
      prevOpenRef.current = open
    }, [open, triggerRef])

    React.useEffect(() => {
      if (!open) return

      const handlePointerDown = (event: PointerEvent) => {
        const target = event.target
        const contentNode = contentRef.current
        const triggerNode = triggerRef.current

        if (
          target instanceof Node &&
          contentNode &&
          !contentNode.contains(target) &&
          triggerNode &&
          !triggerNode.contains(target)
        ) {
          setOpen(false)
        }
      }

      document.addEventListener("pointerdown", handlePointerDown)
      return () => {
        document.removeEventListener("pointerdown", handlePointerDown)
      }
    }, [open, setOpen, triggerRef])

    React.useEffect(() => {
      if (!open) return

      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
          event.preventDefault()
          setOpen(false)
        }
      }

      document.addEventListener("keydown", handleKeyDown)
      return () => {
        document.removeEventListener("keydown", handleKeyDown)
      }
    }, [open, setOpen])

    const combinedRef = React.useMemo(
      () => mergeRefs(ref, contentRef),
      [ref, contentRef]
    )

    const contentStyle = React.useMemo(() => {
      return {
        maxHeight: selectTokens.layout.maxDropdownHeight,
      }
    }, [])

    if (!open) {
      return null
    }

    return (
      <div
        ref={combinedRef}
        id={contentId}
        role="listbox"
        tabIndex={-1}
        style={contentStyle}
        className={cn(
          "absolute z-50 w-full min-w-[8rem] overflow-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md outline-none",
          className
        )}
        {...props}
      >
        {children}
      </div>
    )
  }
)

SelectContent.displayName = "SelectContent"
