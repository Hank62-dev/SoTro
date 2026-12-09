"use client";

import type { ReactNode } from "react";
import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form";
import { NumberInput } from "@/components/common/number-input";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group";
import { formatNumber, parseDigits } from "@/lib/format";

interface BaseProps<T extends FieldValues> {
  control: Control<T>;
  name: FieldPath<T>;
  label: ReactNode;
  description?: ReactNode;
  placeholder?: string;
}

export function TextField<T extends FieldValues>({
  control, name, label, description, placeholder, ...input
}: BaseProps<T> & Omit<React.ComponentProps<typeof Input>, "name">) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={name}>{label}</FieldLabel>
          <Input {...input} {...field} id={name} value={field.value ?? ""} placeholder={placeholder} aria-invalid={fieldState.invalid} />
          {description && <FieldDescription>{description}</FieldDescription>}
          {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
        </Field>
      )}
    />
  );
}

/** Ô số có hậu tố đơn vị (đ, kWh, m³...). */
export function NumberField<T extends FieldValues>({
  control, name, label, description, placeholder, unit, autoFocus,
}: BaseProps<T> & { unit?: string; autoFocus?: boolean }) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={name}>{label}</FieldLabel>
          {unit ? (
            <InputGroup className="h-12">
              <InputGroupInput
                id={name}
                name={field.name}
                ref={field.ref}
                onBlur={field.onBlur}
                inputMode="numeric"
                autoComplete="off"
                autoFocus={autoFocus}
                className="text-base"
                placeholder={placeholder}
                aria-invalid={fieldState.invalid}
                value={field.value == null ? "" : formatNumber(field.value)}
                onChange={(e) => field.onChange(parseDigits(e.target.value))}
                onFocus={(e) => e.currentTarget.select()}
              />
              <InputGroupAddon align="inline-end">
                <InputGroupText>{unit}</InputGroupText>
              </InputGroupAddon>
            </InputGroup>
          ) : (
            <NumberInput
              id={name}
              name={field.name}
              ref={field.ref}
              onBlur={field.onBlur}
              autoFocus={autoFocus}
              placeholder={placeholder}
              aria-invalid={fieldState.invalid}
              value={field.value}
              onValueChange={field.onChange}
            />
          )}
          {description && <FieldDescription>{description}</FieldDescription>}
          {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
        </Field>
      )}
    />
  );
}
