"use client";

import type React from "react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import Button from "@/components/ui/Button";
import { cn } from "@/lib/utils/cn";
import { FrontendAuthService } from "@/services/auth.service";

/** How long to wait before another code can be requested. */
const RESEND_COOLDOWN_SECONDS = 60;

interface EmailCodeVerificationProps {
  email: string;
  /** Called once the code is accepted and the email is confirmed. */
  onVerified: () => void | Promise<void>;
  /** Optional way back, e.g. to the sign-in form. */
  onBack?: () => void;
  backLabel?: string;
  /** Busy label while onVerified runs (e.g. signing in). */
  continuingLabel?: string;
}

/**
 * Confirms a new account's email address: the 6-digit code emailed to it is
 * valid for 10 minutes, and a new one can be sent.
 */
export default function EmailCodeVerification({
  email,
  onVerified,
  onBack,
  backLabel = "Back",
  continuingLabel = "Confirming...",
}: EmailCodeVerificationProps) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [sending, setSending] = useState(false);
  // A code was sent just before this screen opened.
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const verify = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setError("Enter the 6-digit code from the email.");
      return;
    }
    setVerifying(true);
    setError(null);
    try {
      const res = await FrontendAuthService.verifyEmailCode(email, code);
      if (!res.success) {
        setError(res.error ?? "Could not confirm your email");
        return;
      }
      await onVerified();
    } catch {
      setError("Could not reach the server. Please try again in a moment.");
    } finally {
      setVerifying(false);
    }
  };

  const resend = async () => {
    setSending(true);
    setError(null);
    try {
      const res = await FrontendAuthService.sendEmailCode(email);
      if (res.success) {
        toast.success(`A new code was sent to ${email}`);
        setCode("");
        setCooldown(RESEND_COOLDOWN_SECONDS);
        inputRef.current?.focus();
      } else {
        toast.error(res.error ?? "Could not send a new code");
      }
    } catch {
      toast.error("Could not reach the server. Please try again in a moment.");
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={verify} className="space-y-6" noValidate>
      <p className="text-sm text-slate-500 font-sans font-light leading-relaxed">
        We sent a 6-digit code to <span className="font-medium text-slate-900 break-all">{email}</span>. Enter it below
        to confirm your email address. The code is valid for 10 minutes.
      </p>

      <div>
        <label htmlFor="email-code" className="block text-slate-900 font-medium text-sm mb-1.5 ml-1">
          Verification code <span className="text-red-500">*</span>
        </label>
        <input
          ref={inputRef}
          id="email-code"
          name="email-code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          onChange={(e) => {
            setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
            setError(null);
          }}
          placeholder="000000"
          aria-invalid={!!error}
          aria-describedby={error ? "email-code-error" : undefined}
          className={cn(
            "w-full border border-gray-200 px-4 py-3 text-2xl text-center tracking-[0.6em] font-sans focus:outline-none focus:border-gold transition-colors placeholder:text-gray-200",
            error && "border-red-500 bg-red-50",
          )}
        />
        {error && (
          <p id="email-code-error" role="alert" className="mt-2 ml-1 text-xs text-red-500">
            {error}
          </p>
        )}
      </div>

      <Button type="submit" variant="dark" className="w-full" disabled={verifying || code.length !== 6}>
        {verifying ? continuingLabel : "CONFIRM EMAIL"}
      </Button>

      <div className="flex items-center justify-between text-sm font-sans">
        {onBack ? (
          <button type="button" onClick={onBack} className="text-slate-500 hover:text-slate-900 transition-colors">
            {backLabel}
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={resend}
          disabled={sending || cooldown > 0}
          className="font-medium text-gold/80 hover:text-gold transition-colors disabled:text-slate-300 disabled:cursor-not-allowed"
        >
          {sending ? "Sending..." : cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
        </button>
      </div>
    </form>
  );
}
