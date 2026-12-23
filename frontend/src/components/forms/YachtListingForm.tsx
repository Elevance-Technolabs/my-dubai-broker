"use client";
"use no memo";

import { defaultYachtValues, type YachtFormInput, yachtSchema } from "@/lib/schemas/yachtSchema";
import { yachtFieldMap } from "@/lib/utils/formErrors";
import { yachtService } from "@/services/yacht.service";
import type { YachtListingDict } from "@/types/dictionary";
import {
  AssetCategoryField,
  CheckboxField,
  ContactSection,
  CurrencyField,
  FieldRow,
  FormInput,
  FormSection,
  FormSelect,
  NarrativeSection,
  sameValueOptions,
  TitleField,
} from "./listing/ListingFields";
import ListingFormShell from "./listing/ListingFormShell";
import { FeaturePicker, ListingExtrasFields, LocationFields } from "./listing/ListingSections";
import { type ListingFormProps, useListingForm } from "./listing/useListingForm";

export default function YachtListingForm({
  dict,
  mode = "create",
  listingId,
  initialData,
  ...category
}: ListingFormProps<YachtListingDict, YachtFormInput>) {
  const form = useListingForm({
    schema: yachtSchema,
    defaults: defaultYachtValues,
    initialData,
    mode,
    listingId,
    service: yachtService,
    fieldMap: yachtFieldMap,
    createdMessage: "Yacht listing published successfully!",
  });
  const { methods } = form;
  const t = dict.form;
  const isCharter = methods.watch("offeringType") === "CHARTER";
  const rateBasis = methods.watch("rateBasis");

  return (
    <ListingFormShell form={form} labels={{ media: t.sections.media, submit: t.submit, submitting: t.submitting }}>
      {/* Identification */}
      <FormSection title={t.sections.general}>
        <FieldRow columns={2} wide>
          <AssetCategoryField label={t.fields.category} {...category} />
          <FormInput
            id="price"
            type="number"
            label={
              isCharter ? (rateBasis === "HOUR" ? "Charter rate per hour" : "Charter rate per day") : t.fields.price
            }
            placeholder={t.placeholders.price}
            isMandatory
          />
        </FieldRow>
        <TitleField label={t.fields.title} placeholder={t.placeholders.title} />
        <FieldRow columns={3} wide>
          <FormSelect
            id="offeringType"
            label="Listing type"
            options={[
              { label: "For sale", value: "SALE" },
              { label: "For charter", value: "CHARTER" },
            ]}
            isMandatory
          />
          {isCharter && (
            <FormSelect
              id="rateBasis"
              label="Charter rate per"
              options={[
                { label: "Day", value: "DAY" },
                { label: "Hour", value: "HOUR" },
              ]}
              isMandatory
            />
          )}
          <CurrencyField label={t.fields.currency} />
        </FieldRow>
      </FormSection>
      {/* Yacht Details */}
      <FormSection title={t.sections.details}>
        <FieldRow columns={3}>
          <FormInput id="make" label={t.fields.make} placeholder={t.placeholders.make} isMandatory />
          <FormSelect
            id="yachtType"
            label={t.fields.type}
            options={[
              { label: "Motor yacht", value: "MOTOR_YACHT" },
              { label: "Sailing yacht", value: "SAILING_YACHT" },
              { label: "Super yacht", value: "SUPER_YACHT" },
              { label: "Speed boat", value: "SPEED_BOAT" },
              { label: "Catamaran", value: "CATAMARAN" },
            ]}
            isMandatory
          />
          <FormInput id="year" type="number" label={t.fields.year} placeholder={t.placeholders.year} isMandatory />
        </FieldRow>
        <FieldRow columns={3}>
          <FormInput
            id="length"
            type="number"
            label={t.fields.length}
            placeholder={t.placeholders.length}
            isMandatory
          />
          <FormInput id="beam" type="number" label={t.fields.beam} placeholder={t.placeholders.beam} isMandatory />
          <FormInput id="cabins" type="number" label={t.fields.cabins} />
        </FieldRow>
        <FieldRow columns={3}>
          <FormInput id="engineHours" type="number" label={t.fields.engineHours} />
          <FormInput id="materials" label={t.fields.hullMaterial} />
          <FormInput id="licenseNumber" label={t.fields.licenseNumber} isMandatory />
        </FieldRow>
        <FieldRow columns={3}>
          <FormInput id="model" label="Model" placeholder="e.g. Grande 27 Metri" />
          <FormInput id="draft" type="number" label="Draft (ft)" />
          <FormInput id="engines" label="Engines" placeholder="e.g. 2 x MAN V12 1,800 hp" />
        </FieldRow>
        <FieldRow columns={3}>
          <FormInput id="guestCapacity" type="number" label="Guests" />
          <FormInput id="crewCapacity" type="number" label="Crew" />
          <FormInput id="flag" label="Flag" placeholder="e.g. UAE" />
        </FieldRow>
        <FieldRow columns={3}>
          <FormInput id="registrationNumber" label="Registration number" />
          <FormInput id="classification" label="Classification" placeholder="e.g. RINA, Lloyd's" />
          <FormSelect
            id="charterAvailability"
            label="Charter availability"
            options={sameValueOptions(["Year-round", "Seasonal", "Not offered"])}
          />
        </FieldRow>
        <CheckboxField id="crewIncluded" label="Crew included" />
      </FormSection>
      {/* Narrative */}
      <NarrativeSection
        title={t.sections.narrative}
        highlights={{ label: t.fields.qualityNarrative }}
        description={{ label: t.fields.description, placeholder: t.placeholders.description }}
      />
      {/* Features */}
      <FormSection title="Features">
        <FeaturePicker
          name="navigation"
          label="Navigation & electronics"
          suggestions={[
            "Radar",
            "Chartplotter",
            "Autopilot",
            "AIS",
            "GPS",
            "Sonar",
            "Satellite compass",
            "Night vision camera",
            "VHF radio",
            "Satellite phone",
          ]}
        />
        <FeaturePicker
          name="amenities"
          label="Amenities & water toys"
          suggestions={[
            "Jacuzzi",
            "Tender",
            "Jet ski",
            "Seabob",
            "Water toys",
            "Stabilisers",
            "Beach club",
            "Gym",
            "Starlink / Wi-Fi",
            "Air conditioning",
            "Generator",
            "Watermaker",
          ]}
        />
      </FormSection>
      <LocationFields baseLabel="Marina / home port" basePlaceholder="e.g. Dubai Harbour Marina" />
      <ListingExtrasFields />
      <ContactSection
        title={t.sections.contact}
        email={{ label: t.fields.primaryEmail, placeholder: t.placeholders.email }}
        phone={{ label: t.fields.primaryPhone, placeholder: t.placeholders.phone }}
      />
    </ListingFormShell>
  );
}
