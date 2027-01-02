import type { FormEvent, InputHTMLAttributes, ReactNode } from "react";
import CurrentYear from "@/components/CurrentYear";
import { brandFontScope } from "@/lib/brand-fonts";
import type { LoginAudience } from "@/lib/login-audience";
import { WEBSITE_URL } from "@/lib/website";

/**
 * Building blocks for the educator and parent login screens, from the Reliq
 * Website design canvas. They only draw; app/login/page.tsx owns the state and
 * the sign-in logic. Students keep the Tower screen (or, with the new sign-in
 * flag on, the screens in KidsLogin.tsx).
 */

export type AdultAudience = Exclude<LoginAudience, "student">;

const COPY: Record<AdultAudience, { name: string; intro: string }> = {
  teacher: { name: "Educator", intro: "For teachers and school leaders." },
  parent: { name: "Parent", intro: "Follow your child’s learning." },
};

const GROWN_UP_COPY = { name: "Parent or educator", intro: "Follow learning, manage classes and plans." };

const FOCUS = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#4F8A00]";
const HEADING = "font-[family-name:var(--font-brand-heading)]";

type ShellProps = {
  audience: AdultAudience;
  /** Replaces "<Audience> log in", for the password reset step. */
  title?: string;
  /** Omitted during a password reset, which belongs to one account. */
  onSwitch?: (audience: LoginAudience) => void;
  /**
   * The new sign-in's grown-up card (NEW_SIGN_IN_ENABLED): one page for both
   * adults, with one Parent / Educator switch on the card. The two logins stay
   * separate because they route differently after sign-in; creating a parent
   * account or activating a teacher invite is a link under the form
   * (AdultModeLink). Omitted during a password reset.
   */
  grownUp?: GrownUpChoices;
  children: ReactNode;
};

type GrownUpChoices = {
  onAudienceChange: (audience: AdultAudience) => void;
  onStudent: () => void;
};

const GROWN_UP_AUDIENCES: ReadonlyArray<{ value: AdultAudience; label: string }> = [
  { value: "parent", label: COPY.parent.name },
  { value: "teacher", label: COPY.teacher.name },
];

export function AdultLoginShell({ audience, title, onSwitch, grownUp, children }: ShellProps) {
  const { name, intro } = grownUp ? GROWN_UP_COPY : COPY[audience];
  const other: AdultAudience = audience === "teacher" ? "parent" : "teacher";
  const switchClass = `rounded font-bold text-black underline hover:text-[#4F8A00] ${FOCUS}`;

  return (
    <div data-adult-login className={`flex min-h-screen flex-col bg-[#F5F3F7] text-lg leading-[1.45] text-black ${brandFontScope}`}>
      <header className="border-b border-[#E6E2EA] bg-white">
        <div className="mx-auto flex max-w-[1100px] flex-wrap items-center justify-between gap-4 px-6 py-[22px]">
          <a href={WEBSITE_URL} aria-label="Reliq home" className={`rounded ${FOCUS}`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- a small static SVG gains nothing from next/image */}
            <img src="/brand/reliq-logo-ink-green.svg" alt="Reliq" className="block h-[34px] w-auto" />
          </a>
          <a href={WEBSITE_URL} className={`rounded py-2 text-sm font-extrabold text-black hover:text-[#4F8A00] ${HEADING} ${FOCUS}`}>
            ← Back to home
          </a>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1100px] flex-1 flex-col items-center gap-7 px-6 pb-[72px] pt-10 md:pt-16">
        <div className="flex flex-col items-center gap-2.5 text-center">
          <p className="flex items-center gap-2.5 text-base font-bold uppercase tracking-[0.08em]">
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[#83E300]" />
            {name}
          </p>
          <h1 className={`text-[clamp(34px,4.4vw,48px)] font-black leading-[1.05] ${HEADING}`}>{title ?? (grownUp ? "Sign in" : `${name} log in`)}</h1>
          <p className="text-[#555555]">{intro}</p>
        </div>

        <div className="w-full max-w-[480px] overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_12px_40px_rgba(60,20,80,0.08)]">
          <div className="h-1.5 bg-[#83E300]" />
          <div className="flex flex-col gap-[18px] px-5 py-8 sm:px-9">
            {grownUp ? (
              <AdultModeSwitch label="Who is signing in?" value={audience} options={GROWN_UP_AUDIENCES} onChange={grownUp.onAudienceChange} />
            ) : null}
            {children}
          </div>
        </div>

        {grownUp ? (
          <p className="text-center text-[15px] text-[#555555]">
            Student?{" "}
            <button type="button" onClick={grownUp.onStudent} className={switchClass}>Explorer sign-in</button>
          </p>
        ) : null}

        {onSwitch ? (
          <p className="text-center text-[15px] text-[#555555]">
            Logging in as someone else?{" "}
            <button type="button" onClick={() => onSwitch("student")} className={switchClass}>Student</button>
            {" · "}
            <button type="button" onClick={() => onSwitch(other)} className={switchClass}>{COPY[other].name}</button>
          </p>
        ) : null}
      </main>

      <footer className="mx-auto w-full max-w-[1100px] px-6 pb-8 text-xs text-[#666666]">
        © <CurrentYear /> RELIQ. All rights reserved.{" "}
        <a href={`${WEBSITE_URL}/terms`} className="hover:text-[#4F8A00]">Terms of Use</a>.{" "}
        <a href={`${WEBSITE_URL}/privacy`} className="hover:text-[#4F8A00]">Privacy Policy</a>
      </footer>
    </div>
  );
}

type ModeSwitchProps<Mode extends string> = {
  label: string;
  value: Mode;
  options: ReadonlyArray<{ value: Mode; label: string }>;
  onChange: (mode: Mode) => void;
};

/** The two-way switch at the top of the card, such as Parent / Educator. */
export function AdultModeSwitch<Mode extends string>({ label, value, options, onChange }: ModeSwitchProps<Mode>) {
  return (
    <div role="group" aria-label={label} className="grid grid-cols-2 gap-1 rounded-xl bg-[#F0F0F0] p-1">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`min-h-11 cursor-pointer rounded-[9px] px-2 text-[13px] font-extrabold uppercase tracking-[0.04em] ${HEADING} ${FOCUS} ${
              active ? "bg-white text-black shadow-[0_1px_4px_rgba(0,0,0,0.15)]" : "text-[#555555]"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * The new sign-in's way between a login and its sign-up step, under the form:
 * "New family? Start a free trial", "Teachers: your school sends your invite.
 * Activate it here", and the way back to signing in.
 */
export function AdultModeLink({ prompt, action, onClick }: { prompt: string; action: string; onClick: () => void }) {
  return (
    <p className="text-center text-[15px] text-[#555555]">
      {prompt}{" "}
      <button type="button" onClick={onClick} className={`inline-flex min-h-11 cursor-pointer items-center rounded font-bold text-black underline underline-offset-2 hover:text-[#4F8A00] ${FOCUS}`}>
        {action}
      </button>
    </p>
  );
}

export function AdultForm({ onSubmit, children }: { onSubmit: () => Promise<void>; children: ReactNode }) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void onSubmit();
  }
  // noValidate: the page shows its own messages.
  return <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-[18px]">{children}</form>;
}

type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "className"> & {
  id: string;
  label: string;
  /** Lighter text after the label, such as "(first login only)". */
  labelNote?: string;
  help?: string;
  /** A control beside the label, such as Forgot password. */
  action?: ReactNode;
  inputClassName?: string;
};

export function AdultField({ id, label, labelNote, help, action, inputClassName = "", ...input }: FieldProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2.5">
        <label htmlFor={id} className="text-[15px] font-semibold">
          {label}
          {labelNote ? <span className="font-medium text-[#555555]"> {labelNote}</span> : null}
        </label>
        {action}
      </div>
      <input
        {...input}
        id={id}
        aria-describedby={help ? `${id}-help` : undefined}
        className={`min-h-12 w-full rounded-[10px] border-[1.5px] border-[#CCCCCC] bg-white px-4 text-[17px] font-medium text-black placeholder:text-[#767676] focus:border-black ${FOCUS} ${inputClassName}`}
      />
      {help ? <span id={`${id}-help`} className="text-sm text-[#555555]">{help}</span> : null}
    </div>
  );
}

export function AdultForgotPassword({ sending, onClick }: { sending: boolean; onClick: () => Promise<void> }) {
  return (
    <button
      type="button"
      onClick={() => void onClick()}
      disabled={sending}
      className={`cursor-pointer rounded text-sm font-semibold text-[#555555] hover:text-[#4F8A00] disabled:opacity-50 ${FOCUS}`}
    >
      {sending ? "Sending reset link..." : "Forgot password?"}
    </button>
  );
}

export function AdultInfo({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-[10px] bg-[#E6F9CC] px-4 py-3.5 text-[15px] leading-[1.4] text-[#222222]">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-px flex-none">
        <circle cx="12" cy="12" r="10" />
        <path d="M12 16v-4" />
        <path d="M12 8h.01" />
      </svg>
      <span>{children}</span>
    </div>
  );
}

/** The result of the last attempt: an error, or a notice such as "reset link sent". */
export function AdultMessages({ error, notice }: { error: string | null; notice: string | null }) {
  return (
    <>
      {error ? <p role="alert" className="rounded-[10px] bg-[#FDECEC] px-4 py-3 text-[15px] font-semibold text-[#8A1C1C]">{error}</p> : null}
      {notice ? <p role="status" className="rounded-[10px] bg-[#E6F9CC] px-4 py-3 text-[15px] font-semibold text-[#222222]">{notice}</p> : null}
    </>
  );
}

export function AdultSubmit({ busy, busyLabel = "Please wait...", children }: { busy: boolean; busyLabel?: string; children: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={busy}
      className={`min-h-[50px] cursor-pointer rounded-[10px] bg-black px-4 text-[15px] font-extrabold uppercase tracking-[0.04em] text-white hover:bg-[#222222] disabled:cursor-wait disabled:opacity-60 ${HEADING} ${FOCUS}`}
    >
      {busy ? busyLabel : children}
    </button>
  );
}
