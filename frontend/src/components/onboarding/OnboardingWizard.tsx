"use client";
"use no memo";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FormProvider, type Resolver, useForm } from "react-hook-form";
import { toast } from "sonner";
import EmailCodeVerification from "@/components/auth/EmailCodeVerification";
import SectionWrapper from "@/components/layout/SectionWrapper";
import { clearOnboardingDraft, loadOnboardingDraft, saveOnboardingDraft } from "@/lib/onboardingDraft";
import {
  DOCUMENT_FIELDS,
  defaultOnboardingValues,
  ONBOARDING_FIELD_LABELS,
  type OnboardingValues,
  onboardingStep1Schema,
  onboardingStep2Schema,
  onboardingStep3Schema,
} from "@/lib/schemas/onboardingSchema";
import { cn } from "@/lib/utils/cn";
import { applyServerFieldErrors, errorsFromIssues, summarizeFieldErrors } from "@/lib/utils/formErrors";
import { ONBOARDING_FIELD_MAP, submitOnboarding } from "@/services/onboarding.service";
import type { OnboardingDict } from "@/types/dictionary";
import CategoryStep from "./CategoryStep";
import DocumentsStep from "./DocumentsStep";
import ProfileStep from "./ProfileStep";
import StepProgress from "./StepProgress";

const STEP_SCHEMAS = [onboardingStep1Schema, onboardingStep2Schema, onboardingStep3Schema];
const LAST_STEP = STEP_SCHEMAS.length;

const KNOWN_FIELDS = [
  ...Object.keys(defaultOnboardingValues),
  "socialMediaLinks.instagram",
  "socialMediaLinks.linkedin",
  "socialMediaLinks.twitter",
];

const stepForField = (field: string) => {
  const [name] = field.split(".");
  if (name === "category") return 1;
  return [...DOCUMENT_FIELDS, "brn", "documentDetails"].includes(name) ? 2 : 3;
};

/** Fields counted for the completion percentage: a simple filled vs. total ratio. */
const COMPLETION_FIELDS = [
  "category",
  "companyName",
  "description",
  "address",
  "contactEmails",
  "phoneNumbers",
  "websiteUrl",
  "ownerEmail",
  "password",
  "languagesSpoken",
  "companyLogo",
  "coverImage",
  "ownerEmiratesId",
  "ownerPassport",
] as const satisfies readonly (keyof OnboardingValues)[];

const completionOf = (values: OnboardingValues) => {
  const filled = COMPLETION_FIELDS.filter((field) => {
    const value = values[field];
    return Array.isArray(value) ? value.length > 0 : !!value;
  });
  return Math.round((filled.length / COMPLETION_FIELDS.length) * 100);
};

/** Company sign-up: category, documents, then profile and account. */
export default function OnboardingWizard({ dict }: { dict: OnboardingDict }) {
  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Set once the application is submitted: the owner's email to confirm.
  const [verifyEmail, setVerifyEmail] = useState<string | null>(null);
  // The draft lives in localStorage, which the server can't read, so it is
  // restored after the first render — restoring during render made the
  // server and browser HTML differ (a hydration error).
  const [restoredDraft, setRestoredDraft] = useState(false);
  const draftLoaded = useRef(false);
  const { locale } = useParams();
  const router = useRouter();

  const methods = useForm<OnboardingValues>({
    defaultValues: defaultOnboardingValues,
    // Each step validates its own part of the form; the empty category of a
    // new form is what the step-1 schema rejects.
    resolver: zodResolver(STEP_SCHEMAS[currentStep - 1]) as unknown as Resolver<OnboardingValues>,
    mode: "onTouched",
    reValidateMode: "onChange",
  });
  const { watch, setError, reset, getValues, handleSubmit, trigger } = methods;
  const values = watch();

  useEffect(() => {
    const draft = loadOnboardingDraft();
    if (draft) {
      reset({ ...defaultOnboardingValues, ...draft.values });
      setCurrentStep(draft.step);
      setRestoredDraft(true);
    }
    draftLoaded.current = true;
  }, [reset]);

  // Autosave on every change, debounced so we're not hitting localStorage on
  // every keystroke.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const save = () => {
      clearTimeout(timer);
      timer = setTimeout(() => draftLoaded.current && saveOnboardingDraft(currentStep, getValues()), 500);
    };
    save();
    const subscription = watch(save);
    return () => {
      clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, [watch, getValues, currentStep]);

  const nextStep = async () => {
    if (await trigger(currentStep === 1 ? "category" : undefined)) {
      setCurrentStep(currentStep + 1);
      return;
    }
    // trigger() populated the inline errors, but formState still holds the
    // previous render's errors here — validate the current values again so
    // the toast names today's problems.
    const parsed = STEP_SCHEMAS[currentStep - 1].safeParse(getValues());
    toast.error(summarizeFieldErrors(errorsFromIssues(parsed.error?.issues), ONBOARDING_FIELD_LABELS));
  };

  const onSubmit = async (data: OnboardingValues) => {
    setIsSubmitting(true);
    const loadingToast = toast.loading("Processing your onboarding...");
    try {
      const response = await submitOnboarding(data);
      if (response.success) {
        toast.success("Application submitted. Check your email for the code.", { id: loadingToast });
        clearOnboardingDraft();
        // The account works once the owner confirms the emailed 6-digit code.
        setVerifyEmail(data.ownerEmail);
        return;
      }
      const unmapped = applyServerFieldErrors(setError, response.fieldErrors, ONBOARDING_FIELD_MAP, KNOWN_FIELDS);
      // Jump to the earliest step that has a server-reported problem.
      const steps = Object.keys(response.fieldErrors ?? {})
        .map((field) => ONBOARDING_FIELD_MAP[field] ?? field)
        .filter((field) => KNOWN_FIELDS.includes(field))
        .map(stepForField);
      if (steps.length > 0) setCurrentStep(Math.min(...steps));
      toast.error(response.error || "Failed to complete onboarding", {
        id: loadingToast,
        description: unmapped.length ? unmapped.join("; ") : undefined,
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "An error occurred during onboarding", {
        id: loadingToast,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const submit = handleSubmit(onSubmit, (errors) => toast.error(summarizeFieldErrors(errors, ONBOARDING_FIELD_LABELS)));

  // Application sent: the owner confirms their email before signing in.
  if (verifyEmail) {
    return (
      <SectionWrapper bg="bg-white">
        <div className="max-w-md mx-auto py-12 md:py-24">
          <span className="text-[10px] uppercase tracking-widest text-gold font-bold">Application submitted</span>
          <h2 className="text-3xl font-canela text-slate-900 mt-3 mb-6">Confirm your email</h2>
          <EmailCodeVerification
            email={verifyEmail}
            onVerified={() => {
              toast.success("Email confirmed. Sign in to follow your application.");
              router.push(`/${locale}/login`);
            }}
          />
        </div>
      </SectionWrapper>
    );
  }

  return (
    <SectionWrapper bg="bg-white">
      <div className="max-w-5xl mx-auto py-12 md:py-24">
        {restoredDraft && (
          <div className="mb-8 px-5 py-3 rounded-2xl bg-gold/5 border border-gold/20 text-xs text-slate-600 flex items-center justify-between">
            <span>Welcome back — we restored your progress. Documents and photos need re-selecting.</span>
            <button
              type="button"
              onClick={() => {
                clearOnboardingDraft();
                window.location.reload();
              }}
              className="text-slate-400 hover:text-slate-700 uppercase tracking-widest text-[10px] font-bold shrink-0 ml-4"
            >
              Start Over
            </button>
          </div>
        )}

        <StepProgress currentStep={currentStep} percent={completionOf(values)} />

        <div className="min-h-[300px] mb-12">
          <FormProvider {...methods}>
            <form onSubmit={submit}>
              {currentStep === 1 && <CategoryStep t={dict.steps.step1} />}
              {currentStep === 2 && <DocumentsStep t={dict.steps.step2} />}
              {currentStep === 3 && <ProfileStep t={dict.steps.step3} />}
            </form>
          </FormProvider>
        </div>

        <div className="flex items-center justify-between pt-8 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setCurrentStep(currentStep - 1)}
            disabled={currentStep === 1 || isSubmitting}
            className={cn(
              "flex items-center gap-2 text-sm font-bold uppercase tracking-widest transition-all",
              currentStep === 1 ? "opacity-0 pointer-events-none" : "text-slate-400 hover:text-slate-900",
            )}
          >
            <ChevronLeft size={16} />
            {dict.buttons.back}
          </button>

          {currentStep < LAST_STEP ? (
            <button
              type="button"
              onClick={nextStep}
              disabled={currentStep === 1 && !values.category}
              className="bg-slate-900 text-white px-10 py-4 rounded-xl flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest hover:bg-slate-800 transition-all shadow-lg active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {dict.buttons.next}
              <ChevronRight size={16} />
            </button>
          ) : (
            <button
              type="button"
              onClick={submit}
              disabled={isSubmitting}
              className="bg-gold text-white px-12 py-4 rounded-xl flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest hover:bg-gold-hover transition-all shadow-lg active:scale-95 shadow-gold/20 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? "Processing..." : dict.buttons.complete}
              <Check size={16} strokeWidth={3} />
            </button>
          )}
        </div>
      </div>
    </SectionWrapper>
  );
}
