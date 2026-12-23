import { toast } from "sonner";
import { API_BASE_URL } from "@/core/env";
import { getAuthToken } from "@/lib/auth-token";

/** Downloads a CSV from an authenticated API endpoint. */
export async function downloadCsv(
  endpoint: string,
  params: Record<string, string | number | boolean | undefined>,
  filename: string,
) {
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") search.append(k, String(v));
  const token = getAuthToken();
  try {
    const res = await fetch(`${API_BASE_URL}${endpoint}${search.toString() ? `?${search}` : ""}`, {
      credentials: "include",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error(res.status === 403 ? "You do not have permission to export this." : "Export failed");
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  } catch (error) {
    toast.error(error instanceof Error ? error.message : "Export failed");
  }
}
