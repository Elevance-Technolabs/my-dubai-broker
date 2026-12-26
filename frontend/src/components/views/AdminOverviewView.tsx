"use client";

import { AlertCircle, Building2, Clock, Contact, List, Radio } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { EmptyState, StatTile } from "@/components/admin/Cards";
import { PageHeader } from "@/components/admin/PageHeader";
import { Spinner } from "@/components/admin/Spinner";
import { useCurrentUser } from "@/lib/useCurrentUser";
import { AdminService } from "@/services/admin.service";
import { UserRole } from "@/types/enums";

type PlatformStats = {
  companies: { total: number; pendingReview: number };
  listings: { total: number; live: number; pendingReview: number };
  leads: { total: number; unresolved: number };
};

function StatSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-10">
      <h2 className="text-[11px] uppercase tracking-widest font-medium text-gray-500 mb-4">{title}</h2>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">{children}</div>
    </div>
  );
}

export default function AdminOverviewView() {
  // A reviewer's overview counts only what is assigned to them.
  const isSuperAdmin = useCurrentUser().role === UserRole.SUPER_ADMIN;
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      setLoading(true);
      const response = await AdminService.getPlatformStats();
      if (response.success) {
        setStats(response.data ?? null);
      } else {
        toast.error(response.error || "Failed to fetch platform stats");
      }
      setLoading(false);
    };
    fetchStats();
  }, []);

  return (
    <div className="animate-fade-in-up">
      <PageHeader
        title={isSuperAdmin ? "Platform Overview" : "Your Overview"}
        subtitle={
          isSuperAdmin
            ? "Live snapshot of companies, listings, and leads across the platform."
            : "Companies and listings assigned to you for review."
        }
      />

      {loading && <Spinner />}

      {!loading && !stats && <EmptyState message="Unable to load platform stats." />}

      {!loading && stats && (
        <>
          <StatSection title="Companies">
            <StatTile
              icon={Building2}
              label="Total"
              value={stats.companies.total}
              href="/admin/companies?from=overview"
            />
            <StatTile
              icon={Clock}
              label="Pending Review"
              value={stats.companies.pendingReview}
              href="/admin/companies?status=AWAITING&from=overview"
              tone="amber"
            />
          </StatSection>

          <StatSection title="Listings">
            <StatTile icon={List} label="Total" value={stats.listings.total} href="/admin/listings?from=overview" />
            <StatTile
              icon={Radio}
              label="Live"
              value={stats.listings.live}
              href="/admin/listings?publicationStatus=LIVE&from=overview"
              tone="green"
            />
            <StatTile
              icon={Clock}
              label="Pending Review"
              value={stats.listings.pendingReview}
              href="/admin/listing-approvals?from=overview"
              tone="amber"
            />
          </StatSection>

          {isSuperAdmin && (
            <StatSection title="Leads">
              <StatTile icon={Contact} label="Total" value={stats.leads.total} href="/admin/leads?from=overview" />
              <StatTile
                icon={AlertCircle}
                label="Unresolved"
                value={stats.leads.unresolved}
                href="/admin/leads?response=unanswered&from=overview"
                tone="red"
              />
            </StatSection>
          )}
        </>
      )}
    </div>
  );
}
