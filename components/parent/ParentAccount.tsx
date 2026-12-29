"use client";

// A parent's own account: sign-in details, a new password, and deleting the account (Apple App Store
// guideline 5.1.1(v): an app that creates accounts must let people delete them from inside it).
// The server decides what deleting removes (delete_my_parent_account); this page shows its preview.

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { SUPPORT_EMAIL } from "@/lib/contact";

type DeletionChild = { studentId: string; firstName: string; displayName: string; yearLevel: string | null; action: "delete" | "unlink" };
type DeletionPreview = { email: string | null; staff: boolean; children: DeletionChild[] };

const MIN_PASSWORD = 8;
const CONFIRM_WORD = "DELETE";

export default function ParentAccount() {
  const router = useRouter();
  const [account, setAccount] = useState<DeletionPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    void (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) {
        router.replace("/login");
        return;
      }
      const { data, error: loadError } = await supabase.rpc("get_my_account_deletion_preview");
      if (loadError || !data) setError("Your account could not be loaded. Please try again.");
      else setAccount(data as DeletionPreview);
    })();
  }, [router]);

  if (error) return <p role="alert" className="rounded-xl bg-white p-6 font-bold text-red-700">{error}</p>;
  if (!account) return <div className="h-64 animate-pulse rounded-2xl bg-white" aria-label="Loading your account" />;

  const deleted = account.children.filter((child) => child.action === "delete");
  const unlinked = account.children.filter((child) => child.action === "unlink");

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-600">Your account</p>
        <h1 className="mt-1 text-3xl font-black sm:text-4xl">Your account</h1>
      </div>

      <section className="space-y-4 rounded-2xl bg-white p-6" aria-labelledby="sign-in-heading">
        <h2 id="sign-in-heading" className="text-xl font-bold">Sign-in details</h2>
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.1em] text-slate-600">Email</p>
          <p className="mt-1 text-[17px]">{account.email ?? "Not available"}</p>
        </div>
        <ChangePassword />
      </section>

      <section className="space-y-4 rounded-2xl border-2 border-red-100 bg-white p-6" aria-labelledby="delete-heading">
        <h2 id="delete-heading" className="text-xl font-bold">Delete your account</h2>
        {account.staff ? (
          <p className="leading-relaxed text-slate-700">This account is also used at a school, so your school removes it. Email <a className="font-bold underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> if you need help.</p>
        ) : (
          <>
            <p className="leading-relaxed text-slate-700">This removes your RELIQ parent account for good. Here&apos;s what happens:</p>
            <ul className="list-disc space-y-1 pl-5 leading-relaxed text-slate-700">
              <li>Your parent sign-in is removed.</li>
              <li>Children you added at home are deleted, with their progress, gems and worlds.</li>
              <li>Children linked from a school, or shared with another parent, are only unlinked. They keep their account.</li>
              <li>Your RELIQ at Home plan is cancelled straight away, so you&apos;re not charged again.</li>
              <li>Paying through Apple? Cancel the subscription in your Apple ID settings, as deleting your account doesn&apos;t stop Apple billing.</li>
            </ul>
            <button type="button" onClick={() => setConfirming(true)} className="min-h-12 rounded-lg border-2 border-red-700 bg-white px-5 font-bold text-red-700 hover:bg-red-50">Delete my account</button>
          </>
        )}
      </section>

      <DeleteAccountDialog open={confirming} email={account.email} deleted={deleted} unlinked={unlinked} onClose={() => setConfirming(false)} />
    </div>
  );
}

function ChangePassword() {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (password.length < MIN_PASSWORD) return setMessage({ ok: false, text: `Use at least ${MIN_PASSWORD} characters.` });
    if (password !== again) return setMessage({ ok: false, text: "The two passwords don't match." });
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (error) return setMessage({ ok: false, text: "Your password couldn't be changed. Please try again." });
    setPassword("");
    setAgain("");
    setOpen(false);
    setMessage({ ok: true, text: "Password changed." });
  }

  if (!open) {
    return (
      <div className="space-y-2">
        <button type="button" onClick={() => { setOpen(true); setMessage(null); }} className="min-h-11 rounded-lg border-2 border-[#121314] px-4 font-bold hover:bg-slate-50">Change password</button>
        {message ? <p role="status" className="text-sm font-bold text-green-800">{message.text}</p> : null}
      </div>
    );
  }
  return (
    <form onSubmit={save} className="max-w-sm space-y-3">
      <label className="block">
        <span className="text-sm font-semibold">New password</span>
        <input type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 px-3" />
      </label>
      <label className="block">
        <span className="text-sm font-semibold">Type it again</span>
        <input type="password" autoComplete="new-password" value={again} onChange={(event) => setAgain(event.target.value)} className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 px-3" />
      </label>
      {message ? <p role="alert" className={`text-sm font-bold ${message.ok ? "text-green-800" : "text-red-700"}`}>{message.text}</p> : null}
      <div className="flex gap-2">
        <button type="button" onClick={() => { setOpen(false); setMessage(null); }} className="min-h-11 rounded-lg border border-slate-300 px-4 font-bold">Cancel</button>
        <button type="submit" disabled={saving} className="min-h-11 rounded-lg bg-[#121314] px-5 font-bold text-white disabled:opacity-50">{saving ? "Saving…" : "Save password"}</button>
      </div>
    </form>
  );
}

function DeleteAccountDialog({ open, email, deleted, unlinked, onClose }: { open: boolean; email: string | null; deleted: DeletionChild[]; unlinked: DeletionChild[]; onClose: () => void }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [word, setWord] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  function close() {
    setWord("");
    setError(null);
    onClose();
  }

  async function confirm() {
    setDeleting(true);
    setError(null);
    // The server cancels any RELIQ at Home plan first, then deletes.
    const { data: session } = await supabase.auth.getSession();
    const response = await fetch("/api/parent/delete-account", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.session?.access_token ?? ""}` },
      body: JSON.stringify({ confirmation: word.trim().toUpperCase() }),
    }).catch(() => null);
    if (!response?.ok) {
      setDeleting(false);
      setError(response?.status === 403 ? "This account is used at a school, so your school removes it." : `Your account couldn't be deleted. Please try again, or email ${SUPPORT_EMAIL}.`);
      return;
    }
    // The sign-in no longer exists: clear it from this device too.
    await supabase.auth.signOut({ scope: "local" });
    router.replace("/account-deleted");
  }

  const ready = word.trim().toUpperCase() === CONFIRM_WORD && !deleting;

  return (
    <dialog ref={dialog} onClose={close} aria-labelledby="delete-account-title" className="m-auto w-[min(560px,calc(100vw-32px))] rounded-2xl bg-white p-0 text-[#121314] shadow-2xl backdrop:bg-[#121314]/60">
      {open ? (
        <div className="space-y-4 p-6 sm:p-8">
          <h2 id="delete-account-title" className="font-display text-2xl font-black">Delete your account?</h2>
          <p className="leading-relaxed text-slate-700">This can&apos;t be undone. These will be deleted for good:</p>
          <ul className="space-y-2">
            {deleted.map((child) => (
              <li key={child.studentId} className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3">
                <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--reliq-lime)] font-bold">{child.firstName.slice(0, 1)}</span>
                <span><span className="block font-bold">{child.displayName}</span><span className="block text-sm text-slate-600">{child.yearLevel ? `${child.yearLevel} home learner` : "Home learner"} · progress, gems and their world</span></span>
              </li>
            ))}
            <li className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3">
              <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#121314] font-bold text-white">@</span>
              <span><span className="block font-bold">Your parent sign-in</span>{email ? <span className="block text-sm text-slate-600">{email}</span> : null}</span>
            </li>
          </ul>
          {unlinked.length ? <p className="text-sm leading-relaxed text-slate-700">{unlinked.map((child) => child.firstName).join(", ")} {unlinked.length === 1 ? "keeps their" : "keep their"} account and will only be unlinked from you.</p> : null}
          <label className="block">
            <span className="font-semibold">To confirm, type {CONFIRM_WORD}</span>
            <input value={word} onChange={(event) => setWord(event.target.value)} autoComplete="off" autoCapitalize="characters" className="mt-1 block min-h-12 w-full rounded-lg border-2 border-[#121314] px-3 text-lg font-semibold tracking-[0.08em]" />
          </label>
          {error ? <p role="alert" className="text-sm font-bold text-red-700">{error}</p> : null}
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" onClick={close} className="min-h-12 rounded-lg border-2 border-[#121314] bg-white px-5 font-bold">Keep my account</button>
            <button type="button" onClick={confirm} disabled={!ready} className="min-h-12 rounded-lg border-2 border-red-700 bg-red-700 px-5 font-bold text-white disabled:opacity-40">{deleting ? "Deleting…" : "Delete account"}</button>
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
