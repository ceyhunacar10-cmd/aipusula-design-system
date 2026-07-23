"use client"

import * as React from "react"

export interface TriggerPropsOptions {
  readonly isOpen: boolean
  readonly controlsId: string
  readonly labelledBy?: string
  readonly activeDescendantId?: string
  readonly disabled?: boolean
}

export interface ListboxPropsOptions {
  readonly id: string
}

export interface OptionPropsOptions {
  readonly id: string
  readonly isSelected: boolean
  readonly disabled?: boolean
}

export interface TriggerPropsResult {
  readonly role: "combobox"
  readonly "aria-expanded": boolean
  readonly "aria-controls": string
  readonly "aria-haspopup": "listbox"
  readonly "aria-labelledby"?: string
  readonly "aria-activedescendant"?: string
  readonly "aria-disabled"?: boolean
}

export interface ListboxPropsResult {
  readonly role: "listbox"
  readonly id: string
}

export interface OptionPropsResult {
  readonly role: "option"
  readonly id: string
  readonly "aria-selected": boolean
  readonly "aria-disabled"?: boolean
}

export interface UseSelectAccessibilityReturn {
  readonly getTriggerProps: (options: TriggerPropsOptions) => TriggerPropsResult
  readonly getListboxProps: (options: ListboxPropsOptions) => ListboxPropsResult
  readonly getOptionProps: (options: OptionPropsOptions) => OptionPropsResult
}

export function useSelectAccessibility(): UseSelectAccessibilityReturn {
  const getTriggerProps = React.useCallback(
    (options: TriggerPropsOptions): TriggerPropsResult => ({
      role: "combobox",
      "aria-expanded": options.isOpen,
      "aria-controls": options.controlsId,
      "aria-haspopup": "listbox",
      ...(options.labelledBy !== undefined ? { "aria-labelledby": options.labelledBy } : {}),
      ...(options.isOpen && options.activeDescendantId !== undefined
        ? { "aria-activedescendant": options.activeDescendantId }
        : {}),
      ...(options.disabled === true ? { "aria-disabled": true } : {}),
    }),
    []
  )

  const getListboxProps = React.useCallback(
    (options: ListboxPropsOptions): ListboxPropsResult => ({
      role: "listbox",
      id: options.id,
    }),
    []
  )

  const getOptionProps = React.useCallback(
    (options: OptionPropsOptions): OptionPropsResult => ({
      role: "option",
      id: options.id,
      "aria-selected": options.isSelected,
      ...(options.disabled === true ? { "aria-disabled": true } : {}),
    }),
    []
  )

  return {
    getTriggerProps,
    getListboxProps,
    getOptionProps,
  }
}
