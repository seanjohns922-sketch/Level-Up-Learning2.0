import Link from "next/link";
import { redirect } from "next/navigation";
import { ADMIN_TD, AdminPageHeading, AdminTable, AdminTableHeader, Chip, adminButton } from "@/components/admin/AdminPrimitives";
import { formatDay, humanise } from "@/components/admin/admin-format";
import { UserExplorerControls } from "@/components/admin/UserExplorerControls";
import { searchPlatformAdminUsers } from "@/lib/platform-admin-server";

type Params = { q?: string; type?: string; segment?: string; activity?: string; school?: string; page?: string };

export default async function PlatformUsersPage({ searchParams }: { searchParams: Promise<Params> }) {
  const p = await searchParams;
  const data = await searchPlatformAdminUsers({ query: p.q, userType: p.type, segment: p.segment, activity: p.activity, schoolId: p.school, page: Number(p.page) || 1, pageSize: 25 });
  if (!data) redirect("/login");
  const { items, total, page, pageSize, schools } = data.results;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const href = (target: number) => {
    const q = new URLSearchParams(Object.entries(p).filter(([, v]) => v).map(([k, v]) => [k, String(v)]));
    q.set("page", String(target));
    return `/admin/users?${q}`;
  };

  return (
    <>
      <AdminPageHeading eyebrow="People" title="Users" detail="Find any student, parent or educator, including parents who have not added a child yet. Open a student to see their activity and use the controls." />
      <UserExplorerControls schools={schools} />
      <div className="mt-5">
        <AdminTable
          columns={["User", "Type", "School / class", "Access / role", "Parent", "Last activity", ""]}
          minWidthClass="min-w-[980px]"
          isEmpty={items.length === 0}
          empty="No users match these filters."
          header={<AdminTableHeader title={`${total} ${total === 1 ? "user" : "users"}`} detail={`Page ${page} of ${pages}`} />}
          footer={
            <div className="flex justify-end gap-2 border-t border-[#E3E5E0] px-5 py-3">
              <Link aria-disabled={page <= 1} className={`${adminButton("secondary", "sm")} ${page <= 1 ? "pointer-events-none opacity-40" : ""}`} href={href(page - 1)}>Previous</Link>
              <Link aria-disabled={page >= pages} className={`${adminButton("secondary", "sm")} ${page >= pages ? "pointer-events-none opacity-40" : ""}`} href={href(page + 1)}>Next</Link>
            </div>
          }
        >
          {items.map((item) => {
            const detailHref = item.userType === "student" ? `/admin/users/students/${item.id}` : `/admin/users/adults/${item.id}`;
            return (
              <tr key={`${item.userType}-${item.id}`} className="hover:bg-[#FAFBF8]">
                <td className={ADMIN_TD}>
                  <Link href={detailHref} className="font-bold hover:underline">{item.name}</Link>
                  <p className="text-xs text-[#5A5E63]">{item.explorerCode ?? item.identifier ?? "No identifier"}</p>
                </td>
                <td className={ADMIN_TD}><Chip tone={item.userType === "student" ? "neutral" : "dark"}>{item.userType}</Chip></td>
                <td className={ADMIN_TD}><p>{item.schoolName ?? "Not assigned"}</p>{item.className ? <p className="text-xs text-[#5A5E63]">{item.className}</p> : null}</td>
                <td className={ADMIN_TD}>{item.userType === "student" ? humanise(item.segment) : item.detail ?? humanise(item.segment)}</td>
                <td className={ADMIN_TD}>{item.userType === "student" ? (item.parentLinked ? <Chip tone="good">Linked</Chip> : <span className="text-[#858585]">Not linked</span>) : "—"}</td>
                <td className={`${ADMIN_TD} text-xs text-[#5A5E63]`}>{formatDay(item.lastActivity, "No activity")}</td>
                <td className={`${ADMIN_TD} text-right`}><Link className="text-xs font-black text-[#3D6600] hover:underline" href={detailHref}>View</Link></td>
              </tr>
            );
          })}
        </AdminTable>
      </div>
    </>
  );
}
