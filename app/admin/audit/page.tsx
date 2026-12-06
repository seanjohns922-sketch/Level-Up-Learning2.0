import { ADMIN_TD, AdminPageHeading, AdminTable } from "@/components/admin/AdminPrimitives";
import { formatDateTime, titleCase } from "@/components/admin/admin-format";
import { loadPlatformAudit } from "@/lib/platform-admin-server";

export default async function PlatformAuditPage() {
  const data = await loadPlatformAudit();
  const ownerId = data?.access.user.id ?? data?.access.context.userId ?? null;
  const audit = data?.audit ?? [];
  return <>
    <AdminPageHeading eyebrow="System" title="Audit log" detail="Immutable owner actions across schools, seats, access dates and billing classifications. Newest first, last 100." />
    <AdminTable columns={["Date", "Action", "Entity", "Actor", "Reason"]} isEmpty={audit.length === 0} empty="No Platform Admin actions have been recorded yet.">
      {audit.map((entry) => (
        <tr key={entry.id}>
          <td className={`${ADMIN_TD} whitespace-nowrap text-[#5A5E63]`}>{formatDateTime(entry.createdAt)}</td>
          <td className={`${ADMIN_TD} font-bold`}>{titleCase(entry.action)}</td>
          <td className={ADMIN_TD}><span className="font-bold">{titleCase(entry.entityType)}</span><p className="mt-0.5 max-w-52 truncate font-mono text-xs text-[#858585]">{entry.entityId}</p></td>
          <td className={`${ADMIN_TD} text-[#5A5E63]`}>{entry.actorUserId == null ? "System" : entry.actorUserId === ownerId ? <span className="font-bold text-[#121314]">You</span> : <span className="font-mono text-xs">{entry.actorUserId}</span>}</td>
          <td className={`${ADMIN_TD} text-[#5A5E63]`}>{entry.reason ?? "—"}</td>
        </tr>
      ))}
    </AdminTable>
  </>;
}
