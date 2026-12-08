import { authClient, emailOtp, signIn, signOut, requestPasswordReset, resetPassword } from "@/lib/auth-client";
import { AuthResponse, LoginPayload } from "@/types/auth";
import { ApiResponse } from "@/types/types";

// Accounts are only ever created server-side (company onboarding,
// invitation acceptance) — there is no client-side self-registration
// anymore, so this service only covers login/session/password reset.
export const FrontendAuthService = {
    async login(data: LoginPayload): Promise<ApiResponse<AuthResponse>> {
        const { data: authData, error } = await signIn.email({
            email: data.email,
            password: data.password,
            rememberMe: data.rememberMe,
        });

        if (error) {
            // A new account must confirm its email first; signing in has just
            // emailed it a fresh 6-digit code.
            if (error.code === "EMAIL_NOT_VERIFIED") {
                return {
                    success: false,
                    code: error.code,
                    error: "Please confirm your email address. We have sent you a new 6-digit code.",
                };
            }
            return { success: false, error: error.message || "Login failed" };
        }

        // Refresh the shared session store that useSession/AuthGuard read
        // before the caller navigates. A plain getSession() call does not
        // update that store, so after a sign-out in the same tab it would
        // still say "no session" and AuthGuard would bounce the user straight
        // back to the login page.
        await authClient.$store.atoms.session.get().refetch();

        return { success: true, data: authData as any };
    },

    async signOut(): Promise<ApiResponse<any>> {
        const { error } = await signOut();

        if (error) {
            return { success: false, error: error.message || "Sign out failed" };
        }

        return { success: true, data: { message: "Signed out" } };
    },

    async getSession(): Promise<ApiResponse<AuthResponse>> {
        const { data: authData, error } = await authClient.getSession();

        if (error) {
            return { success: false, error: error.message || "Failed to get session" };
        }

        return { success: true, data: authData as any };
    },

    /** Confirms a new account's email address with the 6-digit code emailed to it. */
    async verifyEmailCode(email: string, code: string): Promise<ApiResponse<null>> {
        const { error } = await emailOtp.verifyEmail({ email, otp: code });
        if (error) {
            const message =
                error.code === "TOO_MANY_ATTEMPTS"
                    ? "Too many wrong attempts. Send a new code and try again."
                    : error.code === "OTP_EXPIRED"
                      ? "This code has expired. Send a new code and try again."
                      : error.code === "INVALID_OTP"
                        ? "That code is not correct. Check the email and try again."
                        : error.message || "Could not confirm your email";
            return { success: false, code: error.code, error: message };
        }
        return { success: true, data: null };
    },

    /** Emails a new 6-digit code (the previous one stops working). */
    async sendEmailCode(email: string): Promise<ApiResponse<null>> {
        const { error } = await emailOtp.sendVerificationOtp({ email, type: "email-verification" });
        if (error) {
            return { success: false, error: error.message || "Could not send a new code" };
        }
        return { success: true, data: null };
    },

    async forgotPassword(email: string, redirectTo: string): Promise<ApiResponse<any>> {
        const { error } = await requestPasswordReset({ email, redirectTo });

        if (error) {
            return { success: false, error: error.message || "Failed to send reset email" };
        }

        return { success: true, data: { message: "Reset email sent" } };
    },

    async resetPassword(newPassword: string, token: string): Promise<ApiResponse<any>> {
        const { error } = await resetPassword({ newPassword, token });

        if (error) {
            return { success: false, error: error.message || "Failed to reset password" };
        }

        return { success: true, data: { message: "Password reset" } };
    },
};
