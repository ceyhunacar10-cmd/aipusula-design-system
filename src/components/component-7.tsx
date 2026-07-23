"use client"

import { createContext, useContext, type Dispatch, type SetStateAction } from "react"
import type { SelectValue } from "./select.types"

export interface SelectItemRegistration {
  id: string
  value: SelectValue
  disabled: boolean
  textValue: string
}

export interface SelectStateContextValue {
  value: SelectValue | undefined
  open: boolean
  highlightedIndex: number | null
  items: SelectItemRegistration[]
  disabled: boolean
  invalid: boolean
}

export interface SelectActionsContextValue {
  setOpen: Dispatch<SetStateAction<boolean>>
  setValue: (value: SelectValue) => void
  registerItem: (item: SelectItemRegistration) => void
  unregisterItem: (id: string) => void
  moveHighlight: (direction: number) => void
}

const SelectStateContext = createContext<SelectStateContextValue | null>(null)
const SelectActionsContext = createContext<SelectActionsContextValue | null>(null)

export const SelectStateProvider = SelectStateContext.Provider
export const SelectActionsProvider = SelectActionsContext.Provider

export function useSelectState(): SelectStateContextValue {
  const context = useContext(SelectStateContext)
  if (context === null) {
    throw new Error("AIPUSULA UI: useSelectState must be used within a SelectProvider")
  }
  return context
}

export function useSelectActions(): SelectActionsContextValue {
  const context = useContext(SelectActionsContext)
  if (context === null) {
    throw new Error("AIPUSULA UI: useSelectActions must be used within a SelectProvider")
  }
  return context
}
