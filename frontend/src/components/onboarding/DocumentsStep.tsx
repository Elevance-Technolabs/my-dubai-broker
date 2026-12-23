"use client";
"use no memo";

import { useState } from "react";
import { useFormContext } from "react-hook-form";
import FileUpload from "@/components/ui/FileUpload";
import Input from "@/components/ui/Input";
import { CATEGORY_DOCUMENT_FIELDS, type DocumentField, type OnboardingValues } from "@/lib/schemas/onboardingSchema";
import type { OnboardingDict } from "@/types/dictionary";
import { CATEGORY_SECTIONS } from "./categorySections";

/** Optional document number, issuing authority and dates under an upload. */
function DocumentDetailsFields({ field }: { field: DocumentField }) {
  const { register } = useFormContext<OnboardingValues>();
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="text-[10px] uppercase tracking-widest font-bold text-slate-500 hover:text-gold"
      >
        {open ? "Hide document details" : "+ Add document number and dates (optional)"}
      </button>
      {open && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
          <Input id={`documentDetails.${field}.documentNumber`} label="Document number" register={register} />
          <Input id={`documentDetails.${field}.issuingAuthority`} label="Issuing authority" register={register} />
          <Input id={`documentDetails.${field}.issueDate`} label="Issue date" type="date" register={register} />
          <Input id={`documentDetails.${field}.expiryDate`} label="Expiry date" type="date" register={register} />
        </div>
      )}
    </div>
  );
}

function DocumentUpload({ field, label }: { field: DocumentField; label: string }) {
  return (
    <div>
      <FileUpload id={field} label={label} accept=".pdf,.jpg,.jpeg,.png" isMandatory />
      <DocumentDetailsFields field={field} />
    </div>
  );
}

/** Step 2: the licences the chosen category needs, and the owner's ID. */
export default function DocumentsStep({ t }: { t: OnboardingDict["steps"]["step2"] }) {
  const { watch, register } = useFormContext<OnboardingValues>();
  const category = watch("category");

  const labels: Record<DocumentField, string> = {
    ...t.fields,
    carTradeLicense: t.fields.tradeLicense,
    collectiblesTradeLicense: "Trade License / Business Registration",
    consignmentAuthority: "Ownership or Consignment Authority",
    ownerEmiratesId: "Emirates ID (Front & Back)",
    ownerPassport: "Passport Copy",
  };
  const section = category ? CATEGORY_SECTIONS[category] : null;

  return (
    <div className="animate-fade-in-up">
      <h2 className="text-3xl font-canela text-slate-900 mb-4">{t.title}</h2>
      <p className="text-slate-500 mb-10 font-satoshi">{t.description}</p>

      <div className="space-y-8">
        {category && section && (
          <div className="p-6 border border-slate-100 rounded-2xl bg-white shadow-sm">
            <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center">
              <span className={`w-8 h-8 rounded-lg flex items-center justify-center mr-3 ${section.iconClassName}`}>
                <section.icon size={18} strokeWidth={1.5} />
              </span>
              {section.heading}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {CATEGORY_DOCUMENT_FIELDS[category].map((field) => (
                <DocumentUpload key={field} field={field} label={labels[field]} />
              ))}
              {category === "Real Estate" && (
                <div className="md:col-span-2">
                  <Input id="brn" label={t.fields.brn} placeholder="Enter your BRN" register={register} isMandatory />
                </div>
              )}
            </div>
          </div>
        )}

        <div className="p-6 border border-slate-100 rounded-2xl bg-slate-50/50">
          <h3 className="text-lg font-bold text-slate-900 mb-4">{t.fields.ownerId}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <DocumentUpload field="ownerEmiratesId" label={labels.ownerEmiratesId} />
            <DocumentUpload field="ownerPassport" label={labels.ownerPassport} />
          </div>
        </div>
      </div>
    </div>
  );
}
