import { toast } from "sonner";
import { AdminService } from "@/services/admin.service";

export type Reviewer = { id: string; name: string };

/** Saves a company's reviewer and reports the outcome; true when saved. */
export async function saveCompanyReviewer(companyId: string, reviewerId: string | null) {
  const res = await AdminService.setCompanyReviewer(companyId, reviewerId);
  if (res.success) toast.success(reviewerId ? "Reviewer assigned" : "Reviewer removed");
  else toast.error(res.error || "Failed to assign reviewer");
  return res.success;
}
