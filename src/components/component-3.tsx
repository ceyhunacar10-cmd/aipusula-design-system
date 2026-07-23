"use client"

import { createContext, useContext } from "react"
import type { SelectContextValue } from "./select.types"

const SelectContext = createContext<SelectContextValue | null>(null)

export const SelectProvider = SelectContext.Provider

export function useSelectContext(): SelectContextValue {
  const context = useContext(SelectContext)

  if (context === null) {
    throw new Error("AIPUSULA UI: Component must be used within a SelectProvider")
  }

  return context
}
