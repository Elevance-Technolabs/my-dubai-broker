"use client";
"use no memo";

import { Instagram, Linkedin, Lock, Mail, MapPin, Twitter } from "lucide-react";
import { useFormContext } from "react-hook-form";
import FileUpload from "@/components/ui/FileUpload";
import Input from "@/components/ui/Input";
import type { OnboardingValues } from "@/lib/schemas/onboardingSchema";
import { cn } from "@/lib/utils/cn";
import type { OnboardingDict } from "@/types/dictionary";

const LANGUAGES = ["English", "Arabic", "French", "Russian", "Chinese", "Hindi"];
const IMAGE_UPLOAD = {
  accept: "image/jpeg,image/png,image/webp",
  helperText: "JPG, PNG or WebP, up to 25 MB",
};

function LanguagesField({ label }: { label: string }) {
  const {
    watch,
    setValue,
    formState: { errors },
  } = useFormContext<OnboardingValues>();
  const chosen = watch("languagesSpoken");

  return (
    <fieldset className="space-y-3">
      <legend className="text-slate-900 font-medium text-sm">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {LANGUAGES.map((language) => {
          const isSelected = chosen.includes(language);
          return (
            <button
              key={language}
              type="button"
              aria-pressed={isSelected}
              onClick={() =>
                setValue("languagesSpoken", isSelected ? chosen.filter((l) => l !== language) : [...chosen, language], {
                  shouldValidate: true,
                })
              }
              className={cn(
                "px-4 py-2 rounded-full text-xs font-bold transition-all border",
                isSelected
                  ? "bg-gold border-gold text-white shadow-md shadow-gold/20"
                  : "bg-white border-slate-200 text-slate-600 hover:border-gold/50",
              )}
            >
              {language}
            </button>
          );
        })}
      </div>
      {errors.languagesSpoken && <p className="text-red-500 text-[10px] mt-1">{errors.languagesSpoken.message}</p>}
    </fieldset>
  );
}

/** Step 3: the public company profile and the owner's sign-in. */
export default function ProfileStep({ t }: { t: OnboardingDict["steps"]["step3"] }) {
  const {
    register,
    formState: { errors },
  } = useFormContext<OnboardingValues>();
  const { fields } = t;

  return (
    <div className="animate-fade-in-up">
      <h2 className="text-3xl font-canela text-slate-900 mb-4">{t.title}</h2>
      <p className="text-slate-500 mb-10 font-satoshi">{t.description}</p>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
        <div className="space-y-8">
          <FileUpload id="companyLogo" label={fields.logo} className="aspect-square" isMandatory {...IMAGE_UPLOAD} />
          <FileUpload id="coverImage" label={fields.cover} className="aspect-video" isMandatory {...IMAGE_UPLOAD} />
        </div>

        <div className="lg:col-span-2 space-y-6">
          <Input id="companyName" label={fields.companyName} register={register} isMandatory />
          <div className="space-y-1.5">
            <label htmlFor="description" className="text-slate-900 font-medium text-sm mb-1.5">
              {fields.description} <span className="text-red-500">*</span>
            </label>
            <textarea
              id="description"
              {...register("description")}
              className={cn(
                "w-full px-4 py-3 rounded-xl border focus:outline-none focus:ring-2 focus:ring-gold/20 focus:border-gold transition-all min-h-[120px] font-satoshi text-sm",
                errors.description ? "border-red-500" : "border-slate-200",
              )}
              placeholder="Tell us about your company..."
            />
            {errors.description && <p className="text-red-500 text-[10px] mt-1">{errors.description.message}</p>}
          </div>
          <div className="relative">
            <Input
              id="address"
              label={fields.address}
              register={register}
              placeholder="Search address via Google Maps..."
              isMandatory
            />
            <MapPin className="absolute right-4 top-[38px] text-slate-300" size={18} />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Input id="contactEmails" label={fields.emails} register={register} isMandatory />
            <Input id="phoneNumbers" label={fields.phones} register={register} isMandatory />
          </div>
          <Input id="websiteUrl" label={fields.website} register={register} placeholder="https://..." />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Input
              id="ownerEmail"
              label={fields.ownerEmail}
              register={register}
              leftIcon={<Mail size={16} />}
              placeholder="email@example.com"
              isMandatory
            />
            <Input
              id="password"
              type="password"
              label={fields.password}
              register={register}
              leftIcon={<Lock size={16} />}
              placeholder="••••••••"
              isMandatory
            />
          </div>

          <LanguagesField label={fields.languages} />

          <div className="pt-4 border-t border-slate-100">
            <h4 className="text-sm font-bold text-slate-900 mb-4">{fields.social}</h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Input
                id="socialMediaLinks.instagram"
                placeholder="Instagram URL (optional)"
                register={register}
                leftIcon={<Instagram size={16} />}
              />
              <Input
                id="socialMediaLinks.linkedin"
                placeholder="LinkedIn URL (optional)"
                register={register}
                leftIcon={<Linkedin size={16} />}
              />
              <Input
                id="socialMediaLinks.twitter"
                placeholder="Twitter URL (optional)"
                register={register}
                leftIcon={<Twitter size={16} />}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
