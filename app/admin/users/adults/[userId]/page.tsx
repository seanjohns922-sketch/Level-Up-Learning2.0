import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AdminBackLink, AdminCard, AdminPageHeading, Chip, StatusChip } from "@/components/admin/AdminPrimitives";
import { formatDay, humanise } from "@/components/admin/admin-format";
import { loadPlatformAdultDetail } from "@/lib/platform-admin-server";

export default async function AdultDetail({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  let data;
  try { data = await loadPlatformAdultDetail(userId); } catch { notFound(); }
  if (!data) redirect("/login");
  const u = data.detail;
  return (
    <>
      <AdminBackLink href="/admin/users" label="Users" />
      <AdminPageHeading
        eyebrow="Account · read only"
        title={u.name ?? u.email ?? "User"}
        detail={`${u.email ?? "No email"} · Created ${formatDay(u.createdAt)} · Last active ${formatDay(u.lastActive, "not recorded")}`}
        action={<StatusChip status={u.status} />}
      />
      <div className="grid gap-5 lg:grid-cols-2">
        <AdminCard title="School roles">
          <ul className="divide-y divide-[#F1F2EE]">
            {u.schools.map((school) => (
              <li key={`${school.id}-${school.role}`} className="py-3 text-sm first:pt-0">
                <Link href={`/admin/schools/${school.id}`} className="font-bold hover:underline">{school.name}</Link>
                <p className="text-[#5A5E63]">{humanise(school.role)} · {school.status}</p>
              </li>
            ))}
            {u.schools.length === 0 ? <li className="text-sm text-[#5A5E63]">No school role.</li> : null}
          </ul>
        </AdminCard>
        <AdminCard title="Linked students">
          <ul className="divide-y divide-[#F1F2EE]">
            {u.children.map((child) => (
              <li key={child.id}>
                <Link href={`/admin/users/students/${child.id}`} className="block py-3 text-sm first:pt-0 hover:bg-[#FAFBF8]">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-bold">{child.name}</p>
                    <Chip tone={child.homeActive ? "good" : "neutral"}>{child.homeActive ? "Home active" : "No home access"}</Chip>
                  </div>
                  <p className="capitalize text-[#5A5E63]">{child.relationship} · {child.status} · {child.schoolName ?? "No school"}</p>
                </Link>
              </li>
            ))}
            {u.children.length === 0 ? <li className="text-sm text-[#5A5E63]">No linked students.</li> : null}
          </ul>
        </AdminCard>
      </div>
    </>
  );
}
