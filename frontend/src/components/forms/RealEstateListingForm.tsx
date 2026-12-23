"use client";
"use no memo";

import {
  defaultRealEstateValues,
  newRealEstateSchema,
  PROPERTY_TYPES,
  type RealEstateFormInput,
  realEstateSchema,
} from "@/lib/schemas/realEstateSchema";
import { realEstateFieldMap } from "@/lib/utils/formErrors";
import { earliestPermitEnd } from "@/services/permit.service";
import { realEstateService } from "@/services/realEstate.service";
import type { RealEstateListingDict } from "@/types/dictionary";
import {
  AssetCategoryField,
  CheckboxField,
  ContactSection,
  CurrencyField,
  FieldRow,
  FormInput,
  FormSection,
  FormSelect,
  LABEL,
  NarrativeSection,
  TitleField,
} from "./listing/ListingFields";
import ListingFormShell from "./listing/ListingFormShell";
import { ListingPermitPanel, PermitDocumentField } from "./listing/ListingPermit";
import { DeveloperField, FeaturePicker, ListingExtrasFields, LocationFields } from "./listing/ListingSections";
import { type ListingFormProps, useListingForm } from "./listing/useListingForm";

const PRICE_LABELS: Record<string, string> = {
  RENT_YEARLY: "Rent per year",
  RENT_MONTHLY: "Rent per month",
  SHORT_TERM: "Price per night",
};

export default function RealEstateListingForm({
  dict,
  mode = "create",
  listingId,
  initialData,
  ...category
}: ListingFormProps<RealEstateListingDict, RealEstateFormInput>) {
  const form = useListingForm({
    // A new listing is created with its permit; later permits are sent for
    // review from the permit panel.
    schema: mode === "edit" ? realEstateSchema : newRealEstateSchema,
    defaults: defaultRealEstateValues,
    initialData,
    mode,
    listingId,
    service: realEstateService,
    fieldMap: realEstateFieldMap,
    createdMessage: "Property listing published successfully!",
    sections: [{ id: "permit", fields: ["permitNumber", "permitDocument", "permitExpiresOn"] }],
  });
  const { methods } = form;
  const t = dict.form;
  const status = methods.watch("status");
  const permitError = methods.formState.errors.permitDocument?.message;

  return (
    <ListingFormShell form={form} labels={{ media: t.sections.media, submit: t.submit, submitting: t.submitting }}>
      {/* General Information */}
      <FormSection title={t.sections.general}>
        <FieldRow columns={2} wide>
          <AssetCategoryField label={t.fields.category} {...category} />
          <FormSelect
            id="status"
            label="Listing type"
            options={[
              { label: "For sale", value: "SALE" },
              { label: "Off-plan", value: "OFF_PLAN" },
              { label: "For rent, yearly", value: "RENT_YEARLY" },
              { label: "For rent, monthly", value: "RENT_MONTHLY" },
              { label: "Short stay, per night", value: "SHORT_TERM" },
            ]}
            isMandatory
          />
        </FieldRow>
        <TitleField label={t.fields.title} placeholder={t.placeholders.title} />
        <FieldRow columns={3}>
          <FormInput
            id="price"
            type="number"
            label={PRICE_LABELS[status] ?? t.fields.price}
            placeholder={t.placeholders.price}
            isMandatory
          />
          <CurrencyField label={t.fields.currency} />
          <FormSelect
            id="propertyType"
            label={t.fields.propertyType}
            options={PROPERTY_TYPES.map((p) => ({ label: p.label, value: p.value }))}
            isMandatory
          />
        </FieldRow>
      </FormSection>
      {/* Property Details */}
      <FormSection title={t.sections.details}>
        <FieldRow columns={3}>
          <FormInput id="bedrooms" type="number" label={t.fields.bedrooms} isMandatory />
          <FormInput id="bathrooms" type="number" label={t.fields.bathrooms} isMandatory />
          <FormInput id="builtUpArea" type="number" label={t.fields.builtUpArea} isMandatory />
        </FieldRow>
        <FieldRow columns={3}>
          <FormInput id="plotArea" type="number" label={t.fields.plotArea} />
          <FormInput id="floor" type="number" label={t.fields.floor} />
          <FormInput id="parking" type="number" label={t.fields.parking} />
        </FieldRow>
        <FieldRow columns={2}>
          <DeveloperField label={t.fields.developer} />
          <FormInput id="paymentPlan" label={t.fields.paymentPlan} placeholder={t.placeholders.paymentPlan} />
        </FieldRow>
        <FieldRow columns={3}>
          <FormInput id="building" label="Building / project" placeholder="e.g. Signature Villas, Frond G" />
          <FormInput id="totalFloors" type="number" label="Total floors" />
          <FormInput id="serviceCharge" type="number" label="Service charge (per year)" />
        </FieldRow>
        <FieldRow columns={3}>
          <FormSelect
            id="completionStatus"
            label="Completion status"
            options={[
              { label: "Ready", value: "ready" },
              { label: "Off-plan", value: "off-plan" },
              { label: "Under construction", value: "under-construction" },
            ]}
          />
        </FieldRow>
        <div className="pt-2">
          <CheckboxField id="furnished" label={t.fields.furnished} />
        </div>
      </FormSection>
      {/* Permit: entered with a new listing; afterwards renewed from the panel */}
      <FormSection title="Permit" id="permit">
        {mode === "edit" && listingId ? (
          <ListingPermitPanel listingId={listingId} viewer="company" canUpload />
        ) : (
          <>
            <FieldRow columns={2}>
              <FormInput id="permitNumber" label={t.fields.permitNumber} maxLength={100} isMandatory />
              <FormInput
                id="permitExpiresOn"
                type="date"
                min={earliestPermitEnd()}
                label="Permit end date"
                isMandatory
              />
            </FieldRow>
            <div>
              <span className={`${LABEL} block mb-2`}>
                Permit document (PDF) <span className="text-red-500">*</span>
              </span>
              <PermitDocumentField
                id="permitDocument"
                value={methods.watch("permitDocument") as File | null | undefined}
                onChange={(file) =>
                  methods.setValue("permitDocument", file, { shouldValidate: true, shouldDirty: true })
                }
                error={permitError}
              />
            </div>
            <p className="text-xs text-gray-400">
              Not shown on the website. The listing stays live until the permit ends; you will be reminded to renew it.
            </p>
          </>
        )}
      </FormSection>
      {/* Features */}
      <FormSection title={t.sections.amenities}>
        <FeaturePicker
          name="views"
          label={t.fields.views}
          suggestions={["Sea", "Burj Khalifa", "Skyline", "Marina", "Golf course", "Park", "Lagoon", "Community"]}
        />
        <FeaturePicker
          name="indoor"
          label={t.fields.indoor}
          suggestions={[
            "Maid's room",
            "Study",
            "Walk-in closet",
            "Private elevator",
            "Home cinema",
            "Private gym",
            "Built-in wardrobes",
            "Smart home",
            "Central A/C",
          ]}
        />
        <FeaturePicker
          name="outdoor"
          label={t.fields.outdoor}
          suggestions={[
            "Private pool",
            "Private garden",
            "Balcony",
            "Terrace",
            "Roof terrace",
            "BBQ area",
            "Private beach access",
          ]}
        />
        <FeaturePicker
          name="communityFeatures"
          label={t.fields.community}
          suggestions={[
            "24/7 security",
            "Gated community",
            "Shared pool",
            "Gym",
            "Kids play area",
            "Retail nearby",
            "Schools nearby",
            "Metro nearby",
          ]}
        />
        <FeaturePicker
          name="amenities"
          label="Building amenities"
          suggestions={["Covered parking", "Concierge", "Valet", "Spa", "Pets allowed", "Backup generator"]}
        />
        <FeaturePicker
          name="propertyTags"
          label={t.fields.propertyTags}
          suggestions={[
            "Vacant on transfer",
            "Upgraded",
            "Brand new",
            "Tenanted",
            "Golden Visa eligible",
            "Beachfront",
          ]}
        />
      </FormSection>
      {/* Narrative */}
      <NarrativeSection
        title={t.sections.narrative}
        highlights={{ label: t.fields.qualityNarrative }}
        description={{ label: t.fields.description, placeholder: t.placeholders.description }}
      />
      <LocationFields />
      <ListingExtrasFields />
      <ContactSection
        title={t.sections.contact}
        email={{ label: t.fields.primaryEmail, placeholder: t.placeholders.email }}
        phone={{ label: t.fields.primaryPhone, placeholder: t.placeholders.phone }}
      />
    </ListingFormShell>
  );
}
