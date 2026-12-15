import Link from "next/link";
import { redirect } from "next/navigation";
import { ADMIN_TD, AdminBackLink, AdminNotice, AdminPageHeading, AdminTable, AdminTableHeader, Chip, Metric } from "@/components/admin/AdminPrimitives";
import { formatDay } from "@/components/admin/admin-format";
import { loadPlatformHomeUsers } from "@/lib/platform-admin-server";

export default async function PlatformHomeUsersPage() {
  const data = await loadPlatformHomeUsers();
  if (!data) redirect("/login");

  const { totals, students } = data.snapshot;

  return (
    <>
      <AdminBackLink href="/admin/home" label="Home users" />
      <AdminPageHeading
        eyebrow="People"
        title="Home contact list"
        detail="Platform-owner view of active Home access students and their linked parent contacts. Use parent emails only for permitted operational or marketing communications."
      />

      <section className="grid gap-4 sm:grid-cols-3 xl:grid-cols-5">
        <Metric label="Home users" value={totals.homeUsers} />
        <Metric label="Home only" value={totals.homeOnly} />
        <Metric label="School + Home" value={totals.schoolAndHome} />
        <Metric label="Linked parents" value={totals.linkedParents} />
        <Metric label="Parent emails" value={totals.parentEmails} />
      </section>

      <div className="mt-5">
        <AdminNotice tone="warn" title="Contact-data note">
          Parent emails are personal data. Keep exports internal, respect consent/unsubscribe requirements, and avoid sharing this list with schools or third parties.
        </AdminNotice>
      </div>

      <div className="mt-5">
        <AdminTable
          columns={["Student", "Home segment", "Linked parents", "Parent emails", "School", "Home start", "Last activity"]}
          minWidthClass="min-w-[1180px]"
          isEmpty={students.length === 0}
          empty="No active Home access students yet."
          header={
            <AdminTableHeader
              title="Active Home access contacts"
              detail={`${totals.withoutParentEmail} students have no linked parent email on file · generated ${formatDay(data.snapshot.generatedAt)}`}
            />
          }
        >
          {students.map((student) => {
            const parentNames = student.parents.map((parent) => parent.parentName || "Parent").join(", ");
            const parentEmails = student.parents.map((parent) => parent.parentEmail).filter(Boolean);
            return (
              <tr key={student.studentId} className="align-top">
                <td className={`${ADMIN_TD} align-top`}>
                  <Link href={`/admin/users/students/${student.studentId}`} className="font-bold hover:underline">{student.studentName}</Link>
                  <p className="mt-0.5 text-xs text-[#5A5E63]">{student.yearLevel ?? "Year not set"} · {student.username ?? "No username"}</p>
                  <p className="mt-0.5 font-mono text-xs text-[#858585]">{student.explorerCode ?? "No Explorer Code"}</p>
                </td>
                <td className={`${ADMIN_TD} align-top`}><Chip tone={student.segment === "school_and_home" ? "neutral" : "good"}>{student.segment === "school_and_home" ? "School + Home" : "Home only"}</Chip></td>
                <td className={`${ADMIN_TD} max-w-[260px] align-top`}>{parentNames || <span className="text-[#858585]">No linked parent</span>}</td>
                <td className={`${ADMIN_TD} max-w-[320px] align-top`}>
                  {parentEmails.length ? parentEmails.map((email) => <p key={email} className="font-medium">{email}</p>) : <span className="text-[#858585]">No parent email</span>}
                </td>
                <td className={`${ADMIN_TD} align-top text-[#5A5E63]`}>{student.schoolName ?? "Home learner"}</td>
                <td className={`${ADMIN_TD} align-top text-[#5A5E63]`}>{formatDay(student.homeStartedAt)}</td>
                <td className={`${ADMIN_TD} align-top text-[#5A5E63]`}>{formatDay(student.lastActiveAt, "No activity")}</td>
              </tr>
            );
          })}
        </AdminTable>
      </div>
    </>
  );
}
