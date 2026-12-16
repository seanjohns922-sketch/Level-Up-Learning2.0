import Link from "next/link";
import { redirect } from "next/navigation";
import { ADMIN_TD, AdminPageHeading, AdminTable, Chip, type ChipTone, Meter } from "@/components/admin/AdminPrimitives";
import { formatDay } from "@/components/admin/admin-format";
import { loadPlatformEngagement } from "@/lib/platform-admin-server";

const STATUS_TONE: Record<string, ChipTone> = { Strong: "good", Healthy: "dark", Low: "warn", Inactive: "alert" };

export default async function PlatformAnalyticsPage() {
  const data = await loadPlatformEngagement();
  if (!data) redirect("/login");
  const { schools, thresholds } = data.snapshot;
  return <>
    <AdminPageHeading eyebrow="Insights" title="School engagement" detail={`Active means the student used RELIQ: signed in, played or finished work. Strong ≥${thresholds.strong}% active in 7 days; Healthy ≥${thresholds.healthy}%; Inactive means not used for ${thresholds.inactiveDays} days.`} />
    <AdminTable
      columns={["School", "Status", "Students", "Active 7d", "Finished work 7d", "Active %", "Lessons 7d", "Quizzes 7d", "Assessments 30d", "Lessons / student", "Last activity"]}
      minWidthClass="min-w-[1160px]"
      isEmpty={schools.length === 0}
      empty="No active or trial schools are available for engagement reporting."
    >
      {schools.map((s) => (
        <tr key={s.schoolId} className="hover:bg-[#FAFBF8]">
          <td className={ADMIN_TD}><Link href={`/admin/schools/${s.schoolId}`} className="font-bold hover:underline">{s.schoolName}</Link></td>
          <td className={ADMIN_TD}><Chip tone={STATUS_TONE[s.status] ?? "neutral"}>{s.status}</Chip></td>
          <td className={`${ADMIN_TD} tabular-nums`}>{s.students}</td>
          <td className={`${ADMIN_TD} tabular-nums`}>{s.active7d}</td>
          <td className={`${ADMIN_TD} tabular-nums`}>{s.learners7d ?? "—"}</td>
          <td className={`${ADMIN_TD} w-32 tabular-nums`}><span className="block text-xs font-bold">{s.activePercent}%</span><span className="mt-1 block"><Meter percent={s.activePercent} /></span></td>
          <td className={`${ADMIN_TD} tabular-nums`}>{s.lessons7d}</td>
          <td className={`${ADMIN_TD} tabular-nums`}>{s.quizzes7d}</td>
          <td className={`${ADMIN_TD} tabular-nums`}>{s.assessments30d}</td>
          <td className={`${ADMIN_TD} tabular-nums`}>{s.lessonsPerActive}</td>
          <td className={`${ADMIN_TD} text-xs text-[#5A5E63]`}>{formatDay(s.lastActivity, "No activity")}</td>
        </tr>
      ))}
    </AdminTable>
  </>;
}
