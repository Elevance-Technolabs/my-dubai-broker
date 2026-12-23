"use client";
"use no memo";

import { defaultHelicopterValues, type HelicopterFormInput, helicopterSchema } from "@/lib/schemas/helicopterSchema";
import { helicopterFieldMap } from "@/lib/utils/formErrors";
import { helicopterService } from "@/services/helicopter.service";
import type { HelicopterListingDict } from "@/types/dictionary";
import {
  AircraftGeneralSection,
  AircraftMaintenanceSection,
  AircraftModelFields,
  AircraftRegistrationSection,
} from "./listing/AircraftSections";
import { ContactSection, FieldRow, FormInput, FormSection, NarrativeSection } from "./listing/ListingFields";
import ListingFormShell from "./listing/ListingFormShell";
import { ListingExtrasFields, LocationFields } from "./listing/ListingSections";
import { type ListingFormProps, useListingForm } from "./listing/useListingForm";

const CABIN_FEATURES = [
  "Air conditioning",
  "Leather seats",
  "Noise-cancelling headsets",
  "Panoramic windows",
  "VIP interior",
  "Baggage compartment",
  "Hotel helipad pick-up",
  "Two pilots",
];

export default function HelicopterListingForm({
  dict,
  mode = "create",
  listingId,
  initialData,
  ...category
}: ListingFormProps<HelicopterListingDict, HelicopterFormInput>) {
  const form = useListingForm({
    schema: helicopterSchema,
    defaults: defaultHelicopterValues,
    initialData,
    mode,
    listingId,
    service: helicopterService,
    fieldMap: helicopterFieldMap,
    createdMessage: "Helicopter listing published successfully!",
  });
  const t = dict.form;

  return (
    <ListingFormShell form={form} labels={{ media: t.sections.media, submit: t.submit, submitting: t.submitting }}>
      <AircraftGeneralSection title={t.sections.general} text={t} category={category} />
      <FormSection title={t.sections.details}>
        <AircraftModelFields text={t} />
        <FieldRow columns={3}>
          <FormInput
            id="rotorHours"
            type="number"
            label={t.fields.rotorHours}
            placeholder={t.placeholders.rotorHours}
            isMandatory
          />
          <FormInput id="seating" type="number" label={t.fields.seating} isMandatory />
          <FormInput id="engineModel" label={t.fields.engineModel} isMandatory />
        </FieldRow>
      </FormSection>
      <AircraftMaintenanceSection
        title={t.sections.maintenance}
        text={t}
        maintenance={{ id: "maintenance", label: t.fields.maintenance }}
      />
      <NarrativeSection
        title={t.sections.narrative}
        highlights={{ label: t.fields.qualityNarrative }}
        description={{ label: t.fields.description, placeholder: t.placeholders.description }}
      />
      <AircraftRegistrationSection
        hours={{ id: "totalHours", label: "Airframe total hours" }}
        cabinPlaceholder="e.g. 6 passengers, forward-facing"
        cabinFeatures={CABIN_FEATURES}
      >
        <FormInput id="range" type="number" label="Range (nm)" />
      </AircraftRegistrationSection>
      <LocationFields baseLabel="Operating base (heliport)" basePlaceholder="e.g. Dubai Creek Heliport" />
      <ListingExtrasFields />
      <ContactSection
        title={t.sections.contact}
        email={{ label: t.fields.primaryEmail, placeholder: t.placeholders.email }}
        phone={{ label: t.fields.primaryPhone, placeholder: t.placeholders.phone }}
      />
    </ListingFormShell>
  );
}
