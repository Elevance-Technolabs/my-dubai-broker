import { type FieldError, type FieldErrors, get, type UseFormRegisterReturn, useFormContext } from "react-hook-form";

/** A form's own `register`, whatever its fields are; the shared inputs call it with their id. */
export type RegisterField = (name: never) => UseFormRegisterReturn;

const fieldError = (errors: FieldErrors | undefined, id: string) =>
  (get(errors, id) as FieldError | undefined)?.message;

/** The error message of a form field, by its (dotted) name; undefined outside a form. */
export const useFieldError = (id: string) => fieldError(useFormContext()?.formState.errors, id);

export const FIELD_LABEL_CLASS =
  "text-sm font-sans text-slate-900 mb-2 ml-1 transition-colors group-focus-within:text-luxury-gold";
