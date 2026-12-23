"use client";
"use no memo";

import { useFormContext } from "react-hook-form";
import type { JetListingDict } from "@/types/dictionary";
import {
  AssetCategoryField,
  type AssetCategoryProps,
  CurrencyField,
  FieldRow,
  FormInput,
  FormSection,
  FormSelect,
  FormTextarea,
  TitleField,
} from "./ListingFields";
import { FeaturePicker } from "./ListingSections";

/** The parts of the jet and helicopter forms that are the same. */

type SharedKeys =
  | "category"
  | "offeringType"
  | "offeringSale"
  | "offeringCharter"
  | "rateBasis"
  | "rateHour"
  | "rateDay"
  | "charterRate"
  | "price"
  | "title"
  | "currency"
  | "licenseNumber"
  | "manufacturer"
  | "model"
  | "year"
  | "interiorDetails"
  | "avionics";

type AircraftText = {
  fields: Pick<JetListingDict["form"]["fields"], SharedKeys>;
  placeholders: Pick<JetListingDict["form"]["placeholders"], "price" | "title" | "manufacturer" | "model" | "year">;
};

export function AircraftGeneralSection({
  title,
  text: { fields, placeholders },
  category,
}: {
  title: string;
  text: AircraftText;
  category: AssetCategoryProps;
}) {
  const { watch } = useFormContext();
  const isCharter = watch("offeringType") === "CHARTER";

  return (
    <FormSection title={title}>
      <FieldRow columns={2} wide>
        <AssetCategoryField label={fields.category} {...category} />
        <FormSelect
          id="offeringType"
          label={fields.offeringType}
          options={[
            { label: fields.offeringSale, value: "SALE" },
            { label: fields.offeringCharter, value: "CHARTER" },
          ]}
          isMandatory
        />
        {isCharter && (
          <FormSelect
            id="rateBasis"
            label={fields.rateBasis}
            options={[
              { label: fields.rateHour, value: "HOUR" },
              { label: fields.rateDay, value: "DAY" },
            ]}
            isMandatory
          />
        )}
        <FormInput
          id="price"
          type="number"
          label={isCharter ? fields.charterRate : fields.price}
          placeholder={placeholders.price}
          isMandatory
        />
      </FieldRow>
      <TitleField label={fields.title} placeholder={placeholders.title} />
      <FieldRow columns={2} wide>
        <CurrencyField label={fields.currency} currencies={["USD", "EUR", "AED"]} />
        <FormInput id="licenseNumber" label={fields.licenseNumber} isMandatory />
      </FieldRow>
    </FormSection>
  );
}

export function AircraftModelFields({ text: { fields, placeholders } }: { text: AircraftText }) {
  return (
    <FieldRow columns={3}>
      <FormInput id="manufacturer" label={fields.manufacturer} placeholder={placeholders.manufacturer} isMandatory />
      <FormInput id="model" label={fields.model} placeholder={placeholders.model} isMandatory />
      <FormInput id="year" type="number" label={fields.year} placeholder={placeholders.year} isMandatory />
    </FieldRow>
  );
}

export function AircraftMaintenanceSection({
  title,
  text: { fields },
  maintenance,
}: {
  title: string;
  text: AircraftText;
  maintenance: { id: string; label: string };
}) {
  const notes = [
    { id: "interiorDetails", label: fields.interiorDetails, placeholder: "Details about seating, layout, etc." },
    { id: "avionics", label: fields.avionics, placeholder: "Avionics suite info..." },
    { ...maintenance, placeholder: "Latest inspections..." },
  ];
  return (
    <FormSection title={title}>
      {notes.map((note) => (
        <FormTextarea key={note.id} {...note} rows={2} className="text-xs font-sans text-gray-600" />
      ))}
    </FormSection>
  );
}

export function AircraftRegistrationSection({
  hours,
  cabinPlaceholder,
  cabinFeatures,
  children,
}: {
  hours: { id: string; label: string };
  cabinPlaceholder: string;
  cabinFeatures: string[];
  children?: React.ReactNode;
}) {
  return (
    <FormSection title="Registration & cabin">
      <FieldRow columns={3}>
        <FormInput id="serialNumber" label="Serial number" />
        <FormInput id="registrationTail" label="Registration (tail)" placeholder="e.g. A6-ABC" />
        <FormInput {...hours} type="number" />
      </FieldRow>
      <FieldRow columns={2}>
        <FormInput id="interiorConfig" label="Cabin layout" placeholder={cabinPlaceholder} />
        <FormInput id="lastInspectionDate" type="date" label="Last inspection date" />
      </FieldRow>
      {children}
      <FeaturePicker name="amenities" label="Cabin features" suggestions={cabinFeatures} />
    </FormSection>
  );
}
