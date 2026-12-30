"use client";

import { useId } from "react";
import type { FieldValues, Path, UseFormRegister } from "react-hook-form";

import { Input } from "@/components/ui/input";

export function AuthField<TFieldValues extends FieldValues>({
  name,
  label,
  type = "text",
  inputMode,
  autoComplete,
  register,
  error,
  hint,
  trailing,
}: {
  name: Path<TFieldValues>;
  label: string;
  type?: string;
  inputMode?: "email" | "tel" | "numeric";
  autoComplete?: string;
  register: UseFormRegister<TFieldValues>;
  error?: string;
  hint?: string;
  trailing?: React.ReactNode;
}) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="relative">
        <Input
          {...register(name)}
          id={id}
          name={name}
          type={type}
          inputMode={inputMode}
          autoComplete={autoComplete}
          placeholder={label}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`h-[var(--auth-field-h,3.25rem)] rounded-[var(--inner-radius)] py-2 text-base placeholder:text-[var(--muted)] md:text-[15px] ${trailing ? "pr-14 [&::-ms-reveal]:hidden" : ""}`}
        />
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        {trailing ? (
          <span className="absolute top-1/2 right-2 -translate-y-1/2">{trailing}</span>
        ) : null}
      </div>

      {error ? (
        <p id={`${id}-error`} className="px-1 text-[12px] leading-[1.4] text-[var(--destructive)]">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="px-1 text-[12px] leading-[1.4] text-[var(--muted)]">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
