import Link from "next/link";
import { ADMIN_TD, AdminPageHeading, AdminTable } from "@/components/admin/AdminPrimitives";
import { formatDateTime, titleCase } from "@/components/admin/admin-format";
import { loadPlatformAudit } from "@/lib/platform-admin-server";

/** Where an audited record lives in the console, when it has a page. */
const ENTITY_PAGE: Record<string, (id: string) => string> = {
  school: (id) => `/admin/schools/${id}`,
  student: (id) => `/admin/users/students/${id}`,
};

/** "battles: true → false" for each value that changed. */
function changes(before: Record<string, unknown> | null, after: Record<string, unknown> | null) {
  if (!before && !after) return [];
  const keys = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])];
  const show = (value: unknown) => (value === null || value === undefined ? "none" : typeof value === "object" ? JSON.stringify(value) : String(value));
  return keys
    .filter((key) => show(before?.[key]) !== show(after?.[key]))
    .map((key) => `${key}: ${show(before?.[key])} → ${show(after?.[key])}`);
}

export default async function PlatformAuditPage() {
  const data = await loadPlatformAudit();
  const ownerId = data?.access.user.id ?? data?.access.context.userId ?? null;
  const audit = data?.audit ?? [];
  return <>
    <AdminPageHeading eyebrow="System" title="Audit log" detail="Immutable owner actions across schools, students, seats, access dates and billing classifications. Newest first, last 100." />
    <AdminTable columns={["Date", "Action", "Entity", "Change", "Actor", "Reason"]} minWidthClass="min-w-[1080px]" isEmpty={audit.length === 0} empty="No Platform Admin actions have been recorded yet.">
      {audit.map((entry) => {
        const page = entry.entityId ? ENTITY_PAGE[entry.entityType]?.(entry.entityId) : undefined;
        const changed = changes(entry.beforeState, entry.afterState);
        return (
          <tr key={entry.id} className="align-top">
            <td className={`${ADMIN_TD} whitespace-nowrap text-[#5A5E63]`}>{formatDateTime(entry.createdAt)}</td>
            <td className={`${ADMIN_TD} font-bold`}>{titleCase(entry.action)}</td>
            <td className={ADMIN_TD}>
              {page ? <Link href={page} className="font-bold hover:underline">{titleCase(entry.entityType)}</Link> : <span className="font-bold">{titleCase(entry.entityType)}</span>}
              <p className="mt-0.5 max-w-52 truncate font-mono text-xs text-[#858585]">{entry.entityId}</p>
            </td>
            <td className={`${ADMIN_TD} max-w-80 text-xs text-[#5A5E63]`}>{changed.length ? changed.slice(0, 4).map((line) => <p key={line} className="break-words">{line}</p>) : "—"}</td>
            <td className={`${ADMIN_TD} text-[#5A5E63]`}>{entry.actorUserId == null ? "System" : entry.actorUserId === ownerId ? <span className="font-bold text-[#121314]">You</span> : <span className="font-mono text-xs">{entry.actorUserId}</span>}</td>
            <td className={`${ADMIN_TD} text-[#5A5E63]`}>{entry.reason ?? "—"}</td>
          </tr>
        );
      })}
    </AdminTable>
  </>;
}
