"use client";
"use no memo";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { toast } from "sonner";
import { defaultInquiryValues, type InquiryFormData, inquirySchema } from "@/lib/schemas/inquirySchema";
import { applyServerFieldErrors, summarizeFieldErrors } from "@/lib/utils/formErrors";
import { LeadService } from "@/services/lead.service";
import Button from "../ui/Button";
import Input from "../ui/Input";
import PhoneInput from "../ui/PhoneInput";
import Textarea from "../ui/Textarea";

// Backend lead field -> form field.
const INQUIRY_FIELD_MAP: Record<string, string | null> = {
  customerName: "fullName",
  customerEmail: "email",
  customerPhone: "phone",
  message: "message",
  listingId: null,
};
const INQUIRY_LABELS = {
  fullName: "Full name",
  email: "Email",
  phone: "Phone number",
  message: "Message",
};

interface InquiryFormProps {
  listingId: string;
}

export default function InquiryForm({ listingId }: InquiryFormProps) {
  const methods = useForm<InquiryFormData>({
    resolver: zodResolver(inquirySchema),
    defaultValues: defaultInquiryValues,
    mode: "onTouched",
    reValidateMode: "onChange",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const onSubmit = async (data: InquiryFormData) => {
    setIsSubmitting(true);
    try {
      const response = await LeadService.create({
        listingId,
        customerName: data.fullName,
        customerEmail: data.email,
        customerPhone: data.phone || undefined,
        message: data.message,
        sourcePage: typeof window !== "undefined" ? window.location.pathname : undefined,
        sourceForm: "listing_inquiry",
      });

      if (response.success) {
        toast.success("Enquiry sent. An agent will get back to you shortly.");
        setSubmitted(true);
        methods.reset(defaultInquiryValues);
      } else {
        const unmapped = applyServerFieldErrors(
          methods.setError,
          response.fieldErrors,
          INQUIRY_FIELD_MAP,
          Object.keys(defaultInquiryValues),
        );
        toast.error(response.error || "Failed to send your enquiry. Please try again.", {
          description: unmapped.length ? unmapped.join("; ") : undefined,
        });
      }
    } catch {
      toast.error("Failed to send your enquiry. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const onInvalid = (errors: Parameters<typeof summarizeFieldErrors>[0]) => {
    toast.error(summarizeFieldErrors(errors, INQUIRY_LABELS));
  };

  if (submitted) {
    return (
      <div className="text-center py-6">
        <p className="text-sm font-medium text-slate-900 mb-1">Enquiry sent</p>
        <p className="text-xs text-slate-500">An agent will get back to you shortly.</p>
      </div>
    );
  }

  return (
    <FormProvider {...methods}>
      <form onSubmit={methods.handleSubmit(onSubmit, onInvalid)} className="flex flex-col gap-2 space-y-3">
        <Input
          id="fullName"
          placeholder="Your Full Name"
          className="bg-slate-50 border-none py-3"
          register={methods.register}
        />
        <Input
          id="email"
          type="email"
          placeholder="Your Contact Email"
          className="bg-slate-50 border-none py-3"
          register={methods.register}
        />
        {/* <Input
                    id="phone"
                    type="tel"
                    className="bg-slate-50 border-none py-3"
                    register={methods.register}
                /> */}
        <PhoneInput id="phone" placeholder="Optional Phone Number" className="bg-slate-50 border-none py-1" />
        <Textarea
          id="message"
          rows={5}
          placeholder="I'm interested in this listing..."
          className="bg-slate-50 border-none py-3"
          register={methods.register}
        />

        {/* Submit Button */}
        <Button type="submit" className="w-full mt-3" disabled={isSubmitting}>
          {isSubmitting ? "Sending..." : "Send Inquiry"}
        </Button>
      </form>
    </FormProvider>
  );
}
