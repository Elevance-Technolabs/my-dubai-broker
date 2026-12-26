"use client";
"use no memo";

import type { ComponentProps, ReactNode } from "react";
import { useFormContext } from "react-hook-form";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import Textarea from "@/components/ui/Textarea";
import { cn } from "@/lib/utils/cn";

/** The fields of the listing forms: the shared UI fields, styled and registered on the form. */

export const LABEL = "text-[10px] uppercase tracking-widest text-gray-500";

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h3 className="text-[10px] uppercase tracking-widest text-gray-400 font-semibold border-b border-gray-50 pb-2">
      {children}
    </h3>
  );
}

export function FormSection({ title, id, children }: { title: ReactNode; id?: string; children: ReactNode }) {
  return (
    <div className="space-y-8" id={id}>
      <SectionTitle>{title}</SectionTitle>
      {children}
    </div>
  );
}

const COLUMNS = { 2: "md:grid-cols-2", 3: "md:grid-cols-3" };

export function FieldRow({ columns, wide, children }: { columns: 2 | 3; wide?: boolean; children: ReactNode }) {
  return <div className={cn("grid grid-cols-1", COLUMNS[columns], wide ? "gap-8" : "gap-6")}>{children}</div>;
}

export function FormInput(props: Omit<ComponentProps<typeof Input>, "register" | "labelClassName">) {
  const { register } = useFormContext();
  return <Input {...props} register={register} labelClassName={LABEL} />;
}

export function FormSelect(props: Omit<ComponentProps<typeof Select>, "register" | "labelClassName">) {
  const { register } = useFormContext();
  return <Select {...props} register={register} labelClassName={LABEL} />;
}

export function FormTextarea(props: Omit<ComponentProps<typeof Textarea>, "register" | "labelClassName">) {
  const { register } = useFormContext();
  return <Textarea {...props} register={register} labelClassName={LABEL} />;
}

/** A labelled checkbox registered on the form. */
export function CheckboxField({ id, label }: { id: string; label: string }) {
  const { register } = useFormContext();
  return (
    <div className="flex items-center gap-3">
      <input type="checkbox" id={id} {...register(id)} className="h-4 w-4 accent-luxury-gold" />
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
    </div>
  );
}

/** Options whose label is also the stored value. */
export const sameValueOptions = (values: string[]) => values.map((value) => ({ label: value, value }));

export function TitleField({ label, placeholder }: { label: string; placeholder: string }) {
  return <FormInput id="title" label={label} placeholder={placeholder} isMandatory className="text-xl font-serif" />;
}

export function CurrencyField({ label, currencies = ["AED", "USD"] }: { label: string; currencies?: string[] }) {
  return <FormSelect id="currency" label={label} options={sameValueOptions(currencies)} isMandatory />;
}

export type AssetCategoryProps = {
  categoryId: string;
  onCategoryChange: (id: string) => void;
  categories: { id: string; name: string }[];
};

/** Which form is open. Locked when the company's category has only one. */
export function AssetCategoryField({
  label,
  categoryId,
  onCategoryChange,
  categories,
}: AssetCategoryProps & { label: string }) {
  return (
    <Select
      id="assetCategory"
      disabled={categories.length < 2}
      label={label}
      options={categories.map((category) => ({ label: category.name, value: category.id }))}
      value={categoryId}
      onChange={(e) => onCategoryChange(e.target.value)}
      isMandatory
      labelClassName={LABEL}
    />
  );
}

export function NarrativeSection({
  title,
  highlights,
  description,
}: {
  title: string;
  highlights: { label: string; placeholder?: string };
  description: { label: string; placeholder: string };
}) {
  return (
    <div className="space-y-6">
      <SectionTitle>{title}</SectionTitle>
      <FormTextarea
        id="qualityNarrative"
        label={highlights.label}
        placeholder={highlights.placeholder ?? "Enter highlights..."}
        rows={2}
        className="text-xs font-sans text-gray-600"
        isMandatory
      />
      <FormTextarea
        id="description"
        label={description.label}
        placeholder={description.placeholder}
        isMandatory
        rows={6}
        className="text-base font-serif leading-relaxed"
      />
    </div>
  );
}

type ContactText = {
  sections: { contact: string };
  fields: { primaryName: string; primaryPhone: string; showPrimaryPhone: string; primaryEmail: string };
  placeholders: { agentName: string; phone: string; email: string };
};

/** The listing's agent. Visitors can call the number only when the box is ticked and the platform allows it. */
export function ContactSection({ text: { sections, fields, placeholders } }: { text: ContactText }) {
  return (
    <FormSection title={sections.contact}>
      <FieldRow columns={2} wide>
        <FormInput id="primaryName" label={fields.primaryName} placeholder={placeholders.agentName} isMandatory />
        <FormInput
          id="primaryPhone"
          type="tel"
          label={fields.primaryPhone}
          placeholder={placeholders.phone}
          isMandatory
        />
      </FieldRow>
      <CheckboxField id="showPrimaryPhone" label={fields.showPrimaryPhone} />
      <FieldRow columns={2} wide>
        <FormInput
          id="primaryEmail"
          type="email"
          label={fields.primaryEmail}
          placeholder={placeholders.email}
          isMandatory
        />
      </FieldRow>
    </FormSection>
  );
}
