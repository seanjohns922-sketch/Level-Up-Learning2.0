import Link from "next/link";
import ReliqAdultLogo from "@/components/brand/ReliqAdultLogo";

export const metadata = { title: "Account deleted · RELIQ" };

/** Where a parent lands after deleting their account (they're signed out by then). */
export default function AccountDeletedPage() {
  return (
    <div className="reliq-adult flex min-h-screen flex-col bg-[#F4F4F1] text-[#121314]">
      <header className="flex h-20 items-center bg-[#121314] px-6 sm:px-16"><ReliqAdultLogo className="w-[126px]" /></header>
      <main className="flex flex-1 items-center justify-center p-4">
        <section className="w-full max-w-[520px] space-y-4 rounded-2xl border-t-[6px] border-[var(--reliq-lime)] bg-white p-8 sm:p-10">
          <h1 className="font-display text-3xl font-black">Your account has been deleted</h1>
          <p className="text-[17px] leading-relaxed text-slate-700">Your parent sign-in and your home learners&apos; accounts have been removed from RELIQ.</p>
          <p className="text-[17px] leading-relaxed text-slate-700">If you paid through Apple, remember to cancel the subscription in your Apple ID settings.</p>
          <p className="text-[17px] leading-relaxed text-slate-700">Thanks for learning with us.</p>
          <Link href="/login" className="mt-2 inline-flex min-h-12 items-center rounded-lg bg-[#121314] px-6 font-bold text-white">Back to RELIQ</Link>
        </section>
      </main>
    </div>
  );
}
