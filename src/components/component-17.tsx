"use client"

import * as React from "react"
import type { MenuContextValue } from "./Menu.types"

export const MenuContext = React.createContext<MenuContextValue | null>(null)

export function useMenuContext(): MenuContextValue {
  const context = React.useContext(MenuContext)
  if (context === null) {
    throw new Error("useMenuContext must be used within a Menu component.")
  }
  return context
}
