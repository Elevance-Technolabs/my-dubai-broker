"use client";
"use no memo";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  type DefaultValues,
  type FieldErrors,
  type FieldValues,
  type SubmitHandler,
  type UseFormReturn,
  useForm,
} from "react-hook-form";
import { toast } from "sonner";
import type { ZodType } from "zod";
import { afterListingSaved } from "@/lib/listingSaved";
import { applyServerFieldErrors, summarizeFieldErrors } from "@/lib/utils/formErrors";
import type { ListingFormService } from "@/services/listingForm.service";
import type { AssetCategoryProps } from "./ListingFields";

/** What every listing form takes. */
export type ListingFormProps<TDict, TInput extends FieldValues> = AssetCategoryProps & {
  dict: TDict;
  mode?: "create" | "edit";
  listingId?: string;
  initialData?: Partial<TInput>;
};

type ListingFormOptions<TInput extends FieldValues, TOutput> = {
  schema: ZodType<TOutput, TInput>;
  defaults: Partial<TInput>;
  initialData?: Partial<TInput>;
  mode: "create" | "edit";
  listingId?: string;
  service: ListingFormService<TOutput>;
  /** Backend field name -> form field name, where they differ. */
  fieldMap: Record<string, string>;
  createdMessage: string;
  /** Sections other than the photos to scroll to when one of their fields is invalid. */
  sections?: { id: string; fields: string[] }[];
};

export type ListingFormState<TInput extends FieldValues, TOutput> = {
  methods: UseFormReturn<TInput, unknown, TOutput>;
  onSubmit: (event?: React.BaseSyntheticEvent) => Promise<void>;
  isSubmitting: boolean;
  isEdit: boolean;
};

const scrollToSection = (id: string) =>
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "center" });

/** Validation, saving and messages shared by the listing forms of every category. */
export function useListingForm<TInput extends FieldValues, TOutput>({
  schema,
  defaults,
  initialData,
  mode,
  listingId,
  service,
  fieldMap,
  createdMessage,
  sections = [],
}: ListingFormOptions<TInput, TOutput>): ListingFormState<TInput, TOutput> {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const methods = useForm<TInput, unknown, TOutput>({
    resolver: zodResolver(schema),
    mode: "onTouched",
    reValidateMode: "onChange",
    defaultValues: { ...defaults, ...initialData } as DefaultValues<TInput>,
  });

  const save: SubmitHandler<TOutput & FieldValues> = async (data) => {
    setIsSubmitting(true);
    try {
      const response =
        mode === "edit" && listingId ? await service.update(listingId, data) : await service.create(data);
      if (response.success) {
        afterListingSaved(mode, listingId, response, router, createdMessage);
        return;
      }
      const unmapped = applyServerFieldErrors(
        methods.setError,
        response.fieldErrors,
        fieldMap,
        Object.keys(methods.getValues()),
      );
      toast.error(response.error || "Failed to save listing", {
        description: unmapped.length ? unmapped.join("; ") : undefined,
      });
    } catch {
      toast.error("An unexpected error occurred");
    } finally {
      setIsSubmitting(false);
    }
  };

  const showErrors = (errors: FieldErrors<TInput>) => {
    const section = sections.find(({ fields }) => fields.some((field) => field in errors));
    if (!section && errors.photos) {
      toast.error(String(errors.photos.message ?? "Please check the photos"));
      scrollToSection("photos");
      return;
    }
    toast.error(summarizeFieldErrors(errors));
    if (section) scrollToSection(section.id);
  };

  return {
    methods,
    onSubmit: methods.handleSubmit(save as SubmitHandler<TOutput & FieldValues> as never, showErrors),
    isSubmitting,
    isEdit: mode === "edit",
  };
}
