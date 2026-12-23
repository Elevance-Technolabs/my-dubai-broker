"use client";
"use no memo";

import { type CarFormInput, carSchema, defaultCarValues } from "@/lib/schemas/carSchema";
import { carFieldMap } from "@/lib/utils/formErrors";
import { carService } from "@/services/car.service";
import type { CarListingDict } from "@/types/dictionary";
import {
  AssetCategoryField,
  CheckboxField,
  ContactSection,
  CurrencyField,
  FieldRow,
  FormInput,
  FormSection,
  FormSelect,
  FormTextarea,
  NarrativeSection,
  sameValueOptions,
  TitleField,
} from "./listing/ListingFields";
import ListingFormShell from "./listing/ListingFormShell";
import { FeaturePicker, ListingExtrasFields, LocationFields } from "./listing/ListingSections";
import { type ListingFormProps, useListingForm } from "./listing/useListingForm";

export default function CarListingForm({
  dict,
  mode = "create",
  listingId,
  initialData,
  ...category
}: ListingFormProps<CarListingDict, CarFormInput>) {
  const form = useListingForm({
    schema: carSchema,
    defaults: defaultCarValues,
    initialData,
    mode,
    listingId,
    service: carService,
    fieldMap: carFieldMap,
    createdMessage: "Car listing published successfully!",
  });
  const { methods } = form;
  const t = dict.form;
  const offering = methods.watch("offeringType");

  return (
    <ListingFormShell
      form={form}
      labels={{ media: t.sections.media, submit: "Publish Car Listing", submitting: "Publishing..." }}
    >
      {/* Identification */}
      <FormSection title={t.sections.general}>
        <FieldRow columns={2} wide>
          <AssetCategoryField label="Asset Category" {...category} />
          <FormInput
            id="price"
            type="number"
            label={
              offering === "SHORT_TERM_RENT"
                ? "Rent per day"
                : offering === "LONG_TERM_RENT"
                  ? "Rent per month"
                  : t.fields.price
            }
            placeholder={t.placeholders.price}
            isMandatory
          />
        </FieldRow>
        <TitleField label={t.fields.title} placeholder={t.placeholders.title} />
        <FieldRow columns={2} wide>
          <FormSelect
            id="offeringType"
            label="Listing type"
            options={[
              { label: "For sale", value: "SALE" },
              { label: "For rent, per day", value: "SHORT_TERM_RENT" },
              { label: "For rent, per month", value: "LONG_TERM_RENT" },
            ]}
            isMandatory
          />
          <CurrencyField label={t.fields.currency} />
        </FieldRow>
      </FormSection>
      {/* Vehicle Details */}
      <FormSection title={t.sections.vehicle}>
        <FieldRow columns={3}>
          <FormInput id="brand" label={t.fields.brand} placeholder={t.placeholders.brand} isMandatory />
          <FormInput id="model" label={t.fields.model} placeholder={t.placeholders.model} isMandatory />
          <FormInput id="year" type="number" label={t.fields.year} placeholder={t.placeholders.year} isMandatory />
        </FieldRow>
        <FieldRow columns={3}>
          <FormInput id="variant" label={t.fields.variant} />
          <FormInput
            id="mileage"
            type="number"
            label={t.fields.mileage}
            placeholder={t.placeholders.mileage}
            isMandatory
          />
          <FormSelect
            id="bodyType"
            label="Body type"
            options={[
              { label: "Sedan", value: "SEDAN" },
              { label: "SUV", value: "SUV" },
              { label: "Sports car", value: "SPORTS_CAR" },
              { label: "Convertible", value: "CONVERTIBLE" },
              { label: "Truck", value: "TRUCK" },
              { label: "Van", value: "VAN" },
              { label: "Motorcycle", value: "MOTORCYCLE" },
            ]}
            isMandatory
          />
          <FormSelect
            id="condition"
            label={t.fields.condition}
            options={[
              { label: t.options.condition.new, value: "New" },
              { label: t.options.condition.likeNew, value: "Like New" },
              { label: t.options.condition.used, value: "Used" },
            ]}
            isMandatory
          />
        </FieldRow>
        <FieldRow columns={3}>
          <FormSelect
            id="transmission"
            label={t.fields.transmission}
            options={[
              { label: t.options.transmission.auto, value: "Automatic" },
              { label: t.options.transmission.manual, value: "Manual" },
            ]}
            isMandatory
          />
          <FormInput id="engineSize" label={t.fields.engineSize} />
          <FormInput id="horsepower" type="number" label={t.fields.horsepower} />
        </FieldRow>
        <FieldRow columns={3}>
          <FormInput id="color" label={t.fields.color} isMandatory />
          <FormInput id="interiorColor" label={t.fields.interiorColor} />
          <FormInput id="licenseNumber" label={t.fields.licenseNumber} isMandatory />
        </FieldRow>
        <FieldRow columns={2}>
          <CheckboxField id="warranty" label={t.fields.warranty} />
          <CheckboxField id="negotiable" label={t.fields.negotiable} />
        </FieldRow>
      </FormSection>
      {/* Narrative */}
      <NarrativeSection
        title="Narrative"
        highlights={{ label: "Why This Listing Deserves to Be Seen", placeholder: "Enter comma-separated highlights." }}
        description={{ label: t.fields.description, placeholder: t.placeholders.description }}
      />
      {/* More vehicle details */}
      <FormSection title="More vehicle details">
        <FieldRow columns={3}>
          <FormSelect
            id="fuelType"
            label="Fuel type"
            options={sameValueOptions(["Petrol", "Diesel", "Hybrid", "Plug-in hybrid", "Electric"])}
          />
          <FormSelect
            id="regionalSpec"
            label="Regional specs"
            options={sameValueOptions(["GCC", "American", "European", "Japanese", "Canadian", "Korean", "Other"])}
          />
          <FormInput id="doors" type="number" label="Doors" />
        </FieldRow>
        <FieldRow columns={3}>
          <FormInput id="seats" type="number" label="Seats" />
          <FormInput id="registrationYear" type="number" label="Registration year" />
          <FormInput id="plateNumber" label="Plate number" placeholder="Optional" />
        </FieldRow>
        <FormInput id="chassisNumber" label="Chassis number (VIN)" placeholder="Optional, not shown publicly in full" />
        <CheckboxField id="serviceHistory" label="Full service history" />
        {offering !== "SALE" && (
          <FormTextarea
            id="rentalTerms"
            label="Rental terms"
            placeholder="Deposit, minimum age, mileage limit, insurance, delivery..."
            rows={3}
          />
        )}
      </FormSection>
      {/* Features */}
      <FormSection title="Features">
        <FeaturePicker
          name="options"
          label="Options & equipment"
          suggestions={[
            "Panoramic roof",
            "Leather seats",
            "Ventilated seats",
            "Massage seats",
            "360° camera",
            "Adaptive cruise control",
            "Head-up display",
            "Premium sound system",
            "Night vision",
            "Carbon ceramic brakes",
            "Apple CarPlay / Android Auto",
            "Soft-close doors",
            "Paint protection film",
            "Ceramic coating",
          ]}
        />
      </FormSection>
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
