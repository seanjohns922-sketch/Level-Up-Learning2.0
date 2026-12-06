import { ShieldCheck } from "lucide-react";
import { AdminCard, AdminPageHeading } from "@/components/admin/AdminPrimitives";

const FACTS = [
  ["Licences", "Set per school, per year"],
  ["School billing", "Manual classification"],
  ["Payment processing", "Not active yet"],
] as const;

export default function PlatformAdminSettingsPage() {
  return (
    <>
      <AdminPageHeading
        eyebrow="System"
        title="Settings"
        detail="Owner access, student identity, school entitlements and billing classifications are kept deliberately separate."
      />
      <section className="flex items-start gap-4 rounded-2xl bg-[#121314] p-6 text-white">
        <div className="rounded-xl bg-[#83E300] p-3 text-[#121314]">
          <ShieldCheck className="h-6 w-6" aria-hidden="true" />
        </div>
        <div>
          <h2 className="font-display text-[15px] font-black uppercase tracking-[0.04em]">Platform owner security</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-white/70">
            Owner access comes from the protected platform role in the database. It cannot be granted from this console, and it is never inferred from an email address, browser storage, a link or a school membership.
          </p>
        </div>
      </section>
      <div className="mt-5">
        <AdminCard title="How the console is set up">
          <dl className="grid gap-4 sm:grid-cols-3">
            {FACTS.map(([label, value]) => (
              <div key={label} className="rounded-xl bg-[#F4F5F1] p-4">
                <dt className="text-[10px] font-black uppercase tracking-[0.14em] text-[#858585]">{label}</dt>
                <dd className="mt-1 font-bold">{value}</dd>
              </div>
            ))}
          </dl>
        </AdminCard>
      </div>
    </>
  );
}
