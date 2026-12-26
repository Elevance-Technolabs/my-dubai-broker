"use client";

import { useEffect, useState } from "react";
import { ActionButton } from "@/components/admin/ActionButton";
import { FieldError, FieldLabel, inputClass } from "@/components/admin/Fields";
import { Modal } from "@/components/admin/Popups";
import { Spinner } from "@/components/admin/Spinner";
import { SelectBox } from "@/components/ui/SelectBox";
import { useCurrentUser } from "@/lib/useCurrentUser";
import { humanize } from "@/lib/utils/format";
import { CompanyService, type CompanyUser } from "@/services/company.service";
import type { Lead } from "@/services/lead.service";

/**
 * Hands a lead to an active member of the company. An owner can choose anyone,
 * themselves included; a manager an agent or themselves (the backend checks it too).
 */
export default function AssignLeadModal({
  lead,
  onClose,
  onSubmit,
}: {
  /** The lead to assign; null keeps the dialog closed. */
  lead: Lead | null;
  onClose: () => void;
  /** Return false to keep the dialog open (e.g. the save failed). */
  onSubmit: (assigneeId: string) => Promise<boolean>;
}) {
  const { user, role } = useCurrentUser();
  const [members, setMembers] = useState<CompanyUser[] | null>(null);
  const [assigneeId, setAssigneeId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const leadId = lead?.id;
  const currentId = lead?.assignedTo?.id;

  // Loaded each time it opens, so a member who just joined or left is right.
  useEffect(() => {
    if (!leadId) return;
    let cancelled = false;
    setMembers(null);
    setAssigneeId("");
    setError(null);
    CompanyService.getCompanyUsers().then((res) => {
      if (cancelled) return;
      if (!res.success) setError(res.error || "Could not load your team");
      setMembers(res.data ?? []);
    });
    return () => {
      cancelled = true;
    };
  }, [leadId]);

  const choices = members
    ?.filter((m) => !m.banned && m.id !== currentId)
    .filter((m) => role === "company_owner" || m.role === "agent" || m.id === user?.id)
    .sort((a, b) => Number(b.id === user?.id) - Number(a.id === user?.id));

  const submit = async () => {
    if (!assigneeId) return setError("Choose who to assign this lead to.");
    setBusy(true);
    const ok = await onSubmit(assigneeId);
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Modal
      open={!!lead}
      onClose={busy ? () => {} : onClose}
      title="Assign lead"
      description={
        <>
          Choose who handles the enquiry from <span className="text-luxury-black">{lead?.customerName}</span>. They are
          notified straight away.
          {lead?.assignedTo ? <> Currently with {lead.assignedTo.name}.</> : null}
        </>
      }
      footer={
        <>
          <ActionButton size="md" onClick={onClose} disabled={busy}>
            Cancel
          </ActionButton>
          <ActionButton size="md" tone="dark" onClick={submit} loading={busy} disabled={!choices?.length}>
            Assign lead
          </ActionButton>
        </>
      }
    >
      {!choices ? (
        <Spinner />
      ) : choices.length || error ? (
        <>
          <FieldLabel required htmlFor="assign-lead-to">
            Assign to
          </FieldLabel>
          <SelectBox
            id="assign-lead-to"
            value={assigneeId}
            disabled={!choices.length}
            onChange={(e) => {
              setAssigneeId(e.target.value);
              setError(null);
            }}
            className={inputClass(!!error)}
          >
            <option value="">Choose a team member</option>
            {choices.map((m) => (
              <option key={m.id} value={m.id}>
                {m.id === user?.id ? "Myself" : m.name} ({humanize(m.role)})
              </option>
            ))}
          </SelectBox>
          <FieldError message={error} />
        </>
      ) : (
        <p className="text-sm text-gray-500">There is nobody else to choose yet. Invite an agent first.</p>
      )}
    </Modal>
  );
}
