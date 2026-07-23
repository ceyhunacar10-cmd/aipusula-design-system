"use client";

import React, { createContext, useContext, useId } from "react";
import { 
  Controller, 
  ControllerProps, 
  FieldPath, 
  FieldValues, 
  FormProvider as RHFProvider, 
  useFormContext 
} from "react-hook-form";
import { mergeRefs } from "@/utils/mergeRefs";

// --- 1. Type-Safe Slot Primitive (any Kullanımı Tamamen Kaldırıldı) ---
interface SlotProps extends React.HTMLAttributes<HTMLElement> {
  children?: React.ReactNode;
}

const Slot = React.forwardRef<HTMLElement, SlotProps>(({ children, ...props }, forwardedRef) => {
  if (React.isValidElement(children)) {
    const childProps = children.props as Record<string, unknown>;
    const childRef = (children as React.ReactElement & { ref?: React.Ref<unknown> }).ref;
    
    return React.cloneElement(children, {
      ...mergeProps(props, childProps),
      ref: mergeRefs(forwardedRef, childRef),
    });
  }
  return React.Children.count(children) > 1 ? React.Children.only(null) : (children as React.ReactElement);
});
Slot.displayName = "Slot";

function mergeProps(slotProps: Record<string, unknown>, childProps: Record<string, unknown>) {
  const overrideProps = { ...childProps };
  for (const propName in slotProps) {
    const slotPropValue = slotProps[propName];
    const childPropValue = childProps[propName];
    if (propName === "className") {
      overrideProps[propName] = [slotPropValue, childPropValue].filter(Boolean).join(" ");
    } else if (propName.startsWith("on") && typeof slotPropValue === "function" && typeof childPropValue === "function") {
      overrideProps[propName] = (...args: unknown[]) => {
        childPropValue(...args);
        slotPropValue(...args);
      };
    } else if (propName === "style") {
      overrideProps[propName] = { ...(slotPropValue as object), ...(childPropValue as object) };
    }
  }
  return { ...slotProps, ...overrideProps };
}

// --- 2. Unified Form Field Context (SSOT) ---
interface FormFieldContextValue {
  name: string;
  fieldId: string;
  labelId: string;
  descriptionId: string;
  messageId: string;
}

const FormFieldContext = createContext<FormFieldContextValue | null>(null);

export const useFormFieldContext = () => {
  const context = useContext(FormFieldContext);
  if (!context) {
    throw new Error("Form subcomponents (FormLabel, FormControl, etc.) must be used within <FormField>");
  }
  return context;
};

// --- 3. FormField (RHF Controller Bridge) ---
export interface FormFieldProps<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>
> extends ControllerProps<TFieldValues, TName> {}

export const FormField = <
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>
>({
  name,
  ...props
}: FormFieldProps<TFieldValues, TName>) => {
  const baseId = useId();
  const fieldId = `${baseId}-form-item`;
  const labelId = `${fieldId}-label`;
  const descriptionId = `${fieldId}-description`;
  const messageId = `${fieldId}-message`;

  return (
    <FormFieldContext.Provider value={{ name, fieldId, labelId, descriptionId, messageId }}>
      <Controller name={name} {...props} />
    </FormFieldContext.Provider>
  );
};

// --- 4. FormItem (Layout & Container) ---
export interface FormItemProps extends React.HTMLAttributes<HTMLDivElement> {}

export const FormItem = React.forwardRef<HTMLDivElement, FormItemProps>(({ className = "", children, ...props }, ref) => {
  return (
    <div ref={ref} className={`w-full flex flex-col gap-[var(--space-1_5)] ${className}`} {...props}>
      {children}
    </div>
  );
});
FormItem.displayName = "FormItem";

// --- 5. FormLabel ---
export interface FormLabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {
  required?: boolean;
}

export const FormLabel = React.forwardRef<HTMLLabelElement, FormLabelProps>(({ className = "", children, required, ...props }, ref) => {
  const { fieldId, labelId } = useFormFieldContext();

  return (
    <label
      ref={ref}
      id={labelId}
      htmlFor={fieldId}
      className={`text-xs font-medium text-[var(--text-primary)] cursor-pointer flex items-center justify-between ${className}`}
      {...props}
    >
      <span>{children}</span>
      {required && <span className="text-[var(--error)] ml-0.5">*</span>}
    </label>
  );
});
FormLabel.displayName = "FormLabel";

// --- 6. FormControl (getFieldState ile Derinlemesine Nested Path Desteği) ---
export interface FormControlProps extends React.HTMLAttributes<HTMLElement> {
  children: React.ReactNode;
}

export const FormControl = React.forwardRef<HTMLElement, FormControlProps>(({ children, ...props }, ref) => {
  const { fieldId, descriptionId, messageId, name } = useFormFieldContext();
  const fieldContext = useFormContext();

  // RHF getFieldState kullanarak nested path (user.email, addresses.0.city) validasyonlarını kusursuz yönet
  const fieldState = fieldContext ? fieldContext.getFieldState(name, fieldContext.formState) : { invalid: false };

  const describedBy = [
    descriptionId,
    messageId,
  ].filter(Boolean).join(" ");

  return (
    <Slot
      ref={ref}
      id={fieldId}
      aria-describedby={describedBy || undefined}
      aria-invalid={fieldState.invalid}
      {...props}
    >
      {children}
    </Slot>
  );
});
FormControl.displayName = "FormControl";

// --- 7. FormDescription & FormHint ---
export const FormDescription = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(({ className = "", children, ...props }, ref) => {
  const { descriptionId } = useFormFieldContext();

  return (
    <p
      ref={ref}
      id={descriptionId}
      className={`text-xs text-[var(--text-muted)] ${className}`}
      {...props}
    >
      {children}
    </p>
  );
});
FormDescription.displayName = "FormDescription";

export const FormHint = FormDescription;

// --- 8. FormMessage & FormError ---
export interface FormMessageProps extends React.HTMLAttributes<HTMLParagraphElement> {
  state?: "error" | "warning" | "success";
  message?: string;
}

export const FormMessage = React.forwardRef<HTMLParagraphElement, FormMessageProps>(({ 
  className = "", 
  children, 
  state = "error", 
  message, 
  ...props 
}, ref) => {
  const { messageId, name } = useFormFieldContext();
  const fieldContext = useFormContext();

  const fieldState = fieldContext ? fieldContext.getFieldState(name, fieldContext.formState) : undefined;
  const fieldError = fieldState?.error?.message;
  const displayMessage = message || fieldError || children;

  if (!displayMessage) return null;

  const stateColors = {
    error: "text-[var(--error)]",
    warning: "text-[var(--warning)]",
    success: "text-[var(--success)]",
  };

  return (
    <p
      ref={ref}
      id={messageId}
      className={`text-xs font-medium ${stateColors[state]} ${className}`}
      {...props}
    >
      {displayMessage}
    </p>
  );
});
FormMessage.displayName = "FormMessage";

export const FormError = React.forwardRef<HTMLParagraphElement, FormMessageProps>((props, ref) => (
  <FormMessage ref={ref} state="error" {...props} />
));
FormError.displayName = "FormError";

// --- 9. Form Roots ---
export const Form = RHFProvider;
export const FormRoot = RHFProvider;
