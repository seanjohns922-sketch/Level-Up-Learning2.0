import { AdminPageHeading } from "@/components/admin/AdminPrimitives";
import SchoolsAdminClient from "@/components/admin/SchoolsAdminClient";
import { loadPlatformSchools } from "@/lib/platform-admin-server";

export default async function PlatformSchoolsPage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const [data, params] = await Promise.all([loadPlatformSchools(), searchParams]);
  return (
    <>
      <AdminPageHeading eyebrow="Business" title="Schools & licences" detail="Every school's access, seats and administrators. Open a school to renew its licence, set pricing or change its status." />
      <SchoolsAdminClient schools={data?.schools ?? []} startCreating={params.new === "1"} />
    </>
  );
}
