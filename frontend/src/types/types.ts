export type ApiResponse<T> = {
    success: boolean;
    data?: T;
    error?: string;
    /** Field dot-path -> message, from a 400 validation response. */
    fieldErrors?: Record<string, string>;
    /** Machine-readable error code, e.g. "EMAIL_NOT_VERIFIED" on sign-in. */
    code?: string;
};