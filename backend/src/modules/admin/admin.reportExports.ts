import { prisma } from "../../prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import { dateRange } from "../../utils/time.js";
import { exportAdminListingsCsv, toCsv } from "../listings/listings.admin.js";
import { loadAdminLeads } from "./admin.leads.js";
import { getReportSummary, type ReportQuery } from "./admin.reports.js";

/** Report downloads (CSV) from the Super Admin Reports page. */
export const exportReportCsv = async (type: string, q: ReportQuery) => {
	const created = dateRange(q.from, q.to);
	switch (type) {
		case "listings":
			return exportAdminListingsCsv({
				category: q.category,
				companyId: q.companyId,
				dateFrom: q.from,
				dateTo: q.to,
			});
		case "companies": {
			const companies = await prisma.company.findMany({
				where: {
					...(created ? { createdAt: created } : {}),
					...(q.companyId ? { id: q.companyId } : {}),
				},
				orderBy: { createdAt: "desc" },
				include: {
					assignedReviewer: { select: { name: true } },
					_count: { select: { listings: true, leads: true, users: true } },
				},
			});
			return toCsv(
				["Company", "Status", "Category", "Contact email", "Reviewer", "Users", "Listings", "Leads", "Created"],
				companies.map((c) => [
					c.name,
					c.status,
					c.category,
					c.contactEmail,
					c.assignedReviewer?.name,
					c._count.users,
					c._count.listings,
					c._count.leads,
					c.createdAt,
				]),
			);
		}
		case "leads": {
			const leads = await loadAdminLeads({
				companyId: q.companyId,
				dateFrom: q.from,
				dateTo: q.to,
			});
			return toCsv(
				[
					"Created",
					"Customer",
					"Email",
					"Phone",
					"Stage",
					"Company",
					"Listing",
					"Assigned to",
					"First response (min)",
					"Within SLA",
					"Overdue",
					"Duplicate",
					"Source",
				],
				leads.map((l) => [
					l.createdAt,
					l.customerName,
					l.customerEmail,
					l.customerPhone,
					l.stage,
					l.company.name,
					l.listing.publicRef,
					l.assignedTo?.name,
					l.responseMinutes,
					l.respondedWithinSla == null ? "" : l.respondedWithinSla ? "Yes" : "No",
					l.overdue ? "Yes" : "No",
					l.isDuplicate ? "Yes" : "No",
					l.utmSource ?? l.sourcePage,
				]),
			);
		}
		case "performance": {
			const summary = await getReportSummary(q);
			return toCsv(
				["Date", "Views", "Enquiries"],
				summary.daily.map((d) => [d.date, d.views, d.enquiries]),
			);
		}
		default:
			throw new AppError("Unknown report type", 400);
	}
};
