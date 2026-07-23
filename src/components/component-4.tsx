import type { 
  ComponentPropsWithoutRef, 
  ReactNode, 
  RefObject, 
  Dispatch, 
  SetStateAction 
} from "react"

export type SelectSize = "sm" | "md" | "lg"

export type SelectValue = string | number

export interface SelectOption {
  value: SelectValue
  label: ReactNode
  disabled?: boolean
}

export interface SelectGroup {
  label: ReactNode
  options: SelectOption[]
}

export interface SelectContextValue {
  id: string
  value: SelectValue | undefined
  onChange: (value: SelectValue) => void
  open: boolean
  setOpen: Dispatch<SetStateAction<boolean>>
  size: SelectSize
  disabled: boolean
  invalid: boolean
  readOnly: boolean
  triggerRef: RefObject<HTMLButtonElement | null>
  triggerId: string
  contentId: string
  labelId: string
}

export interface SelectProps {
  children: ReactNode
  value?: SelectValue
  defaultValue?: SelectValue
  onChange?: (value: SelectValue) => void
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  size?: SelectSize
  disabled?: boolean
  invalid?: boolean
  readOnly?: boolean
  required?: boolean
  name?: string
}

export interface SelectTriggerProps extends ComponentPropsWithoutRef<"button"> {}

export interface SelectContentProps extends ComponentPropsWithoutRef<"div"> {}

export interface SelectItemProps extends ComponentPropsWithoutRef<"div"> {
  value: SelectValue
  disabled?: boolean
}

export interface SelectLabelProps extends ComponentPropsWithoutRef<"div"> {}

export interface SelectSeparatorProps extends ComponentPropsWithoutRef<"div"> {}

export interface SelectIconProps extends ComponentPropsWithoutRef<"svg"> {}
