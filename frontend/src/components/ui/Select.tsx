"use client";

import type React from "react";
import { cn } from "@/lib/utils/cn";
import { FIELD_LABEL_CLASS, type RegisterField, useFieldError } from "./formField";
import { SelectBox } from "./SelectBox";

export type SelectOption = {
  label: string;
  value: string | number;
};

type SelectProps = {
  id: string;
  label: string;
  options: SelectOption[];
  placeholder?: string;
  value?: string | number;
  onChange?: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  register?: RegisterField;
  className?: string;
  wrapperClassName?: string;
  disabled?: boolean;
  isMandatory?: boolean;
  labelClassName?: string;
} & React.SelectHTMLAttributes<HTMLSelectElement>;

const Select: React.FC<SelectProps> = ({
  id,
  label,
  options,
  placeholder = "Select an option",
  value,
  onChange,
  register,
  className,
  wrapperClassName,
  disabled,
  isMandatory,
  labelClassName,
  ...props
}) => {
  const fieldError = useFieldError(id);

  const baseSelectClasses =
    "border border-gray-200 py-3 text-sm font-sans focus:outline-none focus:border-gold transition-colors bg-white";

  const disabledSelectClasses = "bg-gray-100 text-gray-400";

  const mergedClasses = cn(
    baseSelectClasses,
    fieldError ? "border-red-500 bg-red-50 focus:outline-red-600" : "",
    disabled ? disabledSelectClasses : "",
    className,
  );

  const labelClasses = cn(FIELD_LABEL_CLASS, labelClassName);

  return (
    <div className={cn("flex flex-col", wrapperClassName)}>
      <label htmlFor={id} className={labelClasses}>
        {label} {isMandatory && <span className="text-red-500">*</span>}
      </label>

      <SelectBox
        id={id}
        className={mergedClasses}
        {...(register
          ? register(id as never)
          : {
              value: value ?? "",
              onChange,
            })}
        disabled={disabled}
        {...props}
      >
        <option value="" disabled>
          {placeholder}
        </option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </SelectBox>

      <p className="text-sm text-red-500 mt-0.5 sm:h-1">{fieldError}</p>
    </div>
  );
};

export default Select;
