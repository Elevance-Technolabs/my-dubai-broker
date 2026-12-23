"use client";
"use no memo";

import { defaultJetValues, type JetFormInput, jetSchema } from "@/lib/schemas/jetSchema";
import { jetFieldMap } from "@/lib/utils/formErrors";
import { jetService } from "@/services/jet.service";
import type { JetListingDict } from "@/types/dictionary";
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
  "Wi-Fi",
  "Full galley",
  "Enclosed lavatory",
  "Shower",
  "Stateroom / bed",
  "Conference table",
  "Entertainment system",
  "Satellite phone",
  "Baggage accessible in flight",
  "Pets allowed",
];

export default function JetListingForm({
  dict,
  mode = "create",
  listingId,
  initialData,
  ...category
}: ListingFormProps<JetListingDict, JetFormInput>) {
  const form = useListingForm({
    schema: jetSchema,
    defaults: defaultJetValues,
    initialData,
    mode,
    listingId,
    service: jetService,
    fieldMap: jetFieldMap,
    createdMessage: "Jet listing published successfully!",
  });
  const t = dict.form;

  return (
    <ListingFormShell form={form} labels={{ media: t.sections.media, submit: t.submit, submitting: t.submitting }}>
      <AircraftGeneralSection title={t.sections.general} text={t} category={category} />
      <FormSection title={t.sections.details}>
        <AircraftModelFields text={t} />
        <FieldRow columns={3}>
          <FormInput
            id="totalHours"
            type="number"
            label={t.fields.totalHours}
            placeholder={t.placeholders.totalHours}
            isMandatory
          />
          <FormInput id="passengerCapacity" type="number" label={t.fields.passengerCapacity} isMandatory />
          <FormInput id="range" type="number" label={t.fields.range} isMandatory />
        </FieldRow>
      </FormSection>
      <AircraftMaintenanceSection
        title={t.sections.maintenance}
        text={t}
        maintenance={{ id: "maintenanceHistory", label: t.fields.maintenanceHistory }}
      />
      <NarrativeSection
        title={t.sections.narrative}
        highlights={{ label: t.fields.qualityNarrative }}
        description={{ label: t.fields.description, placeholder: t.placeholders.description }}
      />
      <AircraftRegistrationSection
        hours={{ id: "engineHours", label: "Engine hours" }}
        cabinPlaceholder="e.g. 14 seats in three zones, sleeps 6"
        cabinFeatures={CABIN_FEATURES}
      />
      <LocationFields baseLabel="Operating base (airport)" basePlaceholder="e.g. Al Maktoum International (DWC)" />
      <ListingExtrasFields />
      <ContactSection
        title={t.sections.contact}
        email={{ label: t.fields.primaryEmail, placeholder: t.placeholders.email }}
        phone={{ label: t.fields.primaryPhone, placeholder: t.placeholders.phone }}
      />
    </ListingFormShell>
  );
}
