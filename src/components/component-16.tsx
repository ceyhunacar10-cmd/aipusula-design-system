import * as React from "react"

export type Placement =
  | "top"
  | "top-start"
  | "top-end"
  | "bottom"
  | "bottom-start"
  | "bottom-end"
  | "left"
  | "left-start"
  | "left-end"
  | "right"
  | "right-start"
  | "right-end"

export type Alignment = "start" | "center" | "end"

export type OpenChangeReason =
  | "trigger-click"
  | "escape-key"
  | "item-select"
  | "outside-click"
  | "tab-key"

export type KeyboardAction =
  | "open"
  | "close"
  | "next"
  | "previous"
  | "first"
  | "last"
  | "select"
  | "typeahead"
  | "submenu-open"
  | "submenu-close"

export type PointerAction =
  | "hover"
  | "click"
  | "leave"
  | "enter"
  | "move"
  | "contextmenu"

export type MenuItemData = {
  readonly id: string
  readonly value?: string
  readonly disabled?: boolean
  readonly textValue?: string
}

export interface MenuContextValue {
  readonly isOpen: boolean
  readonly setOpen: (open: boolean, reason?: OpenChangeReason) => void
  readonly activeIndex: number
  readonly setActiveIndex: (index: number) => void
  readonly triggerId: string
  readonly contentId: string
  readonly registerItem: (id: string, element: HTMLElement | null) => void
  readonly getItemElement: (id: string) => HTMLElement | null
}

export interface MenuTriggerProps extends React.ComponentPropsWithoutRef<"button"> {
  readonly asChild?: boolean
}

export interface MenuContentProps extends React.ComponentPropsWithoutRef<"div"> {
  readonly asChild?: boolean
  readonly align?: Alignment
  readonly side?: Placement
  readonly sideOffset?: number
  readonly alignOffset?: number
}

export interface MenuItemProps extends React.ComponentPropsWithoutRef<"div"> {
  readonly asChild?: boolean
  readonly disabled?: boolean
  readonly value?: string
  readonly textValue?: string
  readonly onSelect?: () => void
}

export type MenuSeparatorProps = React.ComponentPropsWithoutRef<"div">

export type MenuGroupProps = React.ComponentPropsWithoutRef<"div">

export type MenuLabelProps = React.ComponentPropsWithoutRef<"div">
