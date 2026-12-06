import Link from "next/link";
import { redirect } from "next/navigation";
import { ADMIN_TD, AdminFilterLinks, AdminPageHeading, AdminTable, AdminTableHeader, KpiBand, Meter, adminButton } from "@/components/admin/AdminPrimitives";
import { loadPlatformGrowth } from "@/lib/platform-admin-server";

type Sort = "home_high" | "home_low" | "school_only" | "linked_no_home";
const sorts: ReadonlyArray<readonly [Sort, string]> = [["home_high", "Highest home activation"], ["home_low", "Lowest home activation"], ["school_only", "Most school only"], ["linked_no_home", "Most parent linked / no home"]];

export default async function PlatformGrowthPage({ searchParams }: { searchParams: Promise<{ sort?: Sort }> }) {
  const data = await loadPlatformGrowth();
  if (!data) redirect("/login");
  const { funnel } = data.snapshot;
  const sort = (await searchParams).sort ?? "home_high";
  const schools = [...data.snapshot.schools].sort((a, b) => sort === "home_low" ? a.homeActivationRate - b.homeActivationRate : sort === "school_only" ? b.schoolOnly - a.schoolOnly : sort === "linked_no_home" ? b.parentLinkedNoHome - a.parentLinkedNoHome : b.homeActivationRate - a.homeActivationRate);
  return <>
    <AdminPageHeading eyebrow="Insights" title="School to home growth" detail="Parent linking and home activation are separate outcomes. Free 2026 access is normal and is never presented as paid conversion." action={<Link href="/admin/growth/home-only" className={adminButton("secondary")}>View home only</Link>} />
    <KpiBand
      label="School to home funnel"
      items={[
        { label: "School students", value: funnel.schoolStudents },
        { label: "Parent linked", value: funnel.parentLinked, detail: `${funnel.parentLinkRate}% link rate` },
        { label: "Home activated", value: funnel.homeActivated, detail: `${funnel.homeActivationRate}% activation rate` },
        { label: "Home only", value: funnel.homeOnly, detail: "Not counted in the funnel" },
      ]}
    />
    <div className="mt-5">
      <AdminTable
        columns={["School", "Students", "Parent linked", "Link rate", "Home active", "Activation rate", "School only", "Linked / no home"]}
        minWidthClass="min-w-[980px]"
        isEmpty={schools.length === 0}
        empty="No active or trial schools are available for this funnel."
        header={
          <AdminTableHeader title="School growth funnel" detail={`${funnel.parentLinkedNoHome} parent-linked students have not activated home access.`}>
            <AdminFilterLinks label="Sort schools" options={sorts} current={sort} href={(value) => `/admin/growth?sort=${value}`} />
          </AdminTableHeader>
        }
      >
        {schools.map((s) => (
          <tr key={s.schoolId} className="hover:bg-[#FAFBF8]">
            <td className={ADMIN_TD}><Link href={`/admin/schools/${s.schoolId}`} className="font-bold hover:underline">{s.schoolName}</Link></td>
            <td className={`${ADMIN_TD} tabular-nums`}>{s.schoolStudents}</td>
            <td className={`${ADMIN_TD} tabular-nums`}>{s.parentLinked}</td>
            <td className={`${ADMIN_TD} w-36 tabular-nums`}><span className="block text-xs font-bold">{s.parentLinkRate}%</span><span className="mt-1 block"><Meter percent={s.parentLinkRate} /></span></td>
            <td className={`${ADMIN_TD} tabular-nums`}>{s.homeActivated}</td>
            <td className={`${ADMIN_TD} w-36 tabular-nums`}><span className="block text-xs font-bold">{s.homeActivationRate}%</span><span className="mt-1 block"><Meter percent={s.homeActivationRate} /></span></td>
            <td className={`${ADMIN_TD} tabular-nums`}>{s.schoolOnly}</td>
            <td className={`${ADMIN_TD} tabular-nums`}>{s.parentLinkedNoHome}</td>
          </tr>
        ))}
      </AdminTable>
    </div>
  </>;
}
