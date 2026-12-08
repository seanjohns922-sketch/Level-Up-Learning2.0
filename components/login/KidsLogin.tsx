"use client";

import { useEffect, useRef, useState, type FormEvent, type InputHTMLAttributes, type ReactNode, type Ref } from "react";
import Image from "next/image";
import ReliqAdultLogo from "@/components/brand/ReliqAdultLogo";
import { brandFontScope } from "@/lib/brand-fonts";
import { rememberedExplorerKey, type RememberedExplorer, type StudentLoginMethod } from "@/lib/remembered-explorers";

/**
 * The new way in (behind NEW_SIGN_IN_ENABLED): "Who's here?", the valley
 * Explorer sign-in and Welcome back. These only draw; app/login/page.tsx owns
 * the state and the sign-in logic, which is the same as the Tower screen's.
 * Violet belongs to the kids' side, lime to the grown-ups' side.
 */

const HEADING = "font-[family-name:var(--font-brand-heading)] font-black uppercase";
const VALLEY_SRC = "/images/central-valley-stylised/section-1.webp";
const KIDS_LOGO_SRC = "/brand/reliq-logo-on-dark.png";
const KIDS_FOCUS = "focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-white";
const ADULT_FOCUS = "focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-[#4F8A00]";
const KIDS_BUTTON =
  `inline-flex cursor-pointer items-center justify-center rounded-full bg-white text-black ${HEADING} tracking-[0.03em] shadow-[0_6px_0_#c9cbc6] transition-transform active:translate-y-[3px] active:shadow-[0_3px_0_#c9cbc6] disabled:cursor-wait disabled:opacity-70 ${KIDS_FOCUS}`;
const TEXT_SHADOW = "[text-shadow:0_2px_10px_rgba(0,0,0,0.55)]";
// Old school iPads: a solid panel first, the frosted look only where it is supported.
const FROSTED =
  "border-2 border-white/25 bg-[rgba(22,10,52,0.86)] supports-[backdrop-filter]:bg-[rgba(22,10,52,0.6)] supports-[backdrop-filter]:backdrop-blur-md";
const AVATAR_COLOURS = ["#7C3AED", "#0EA5A3", "#D9468F", "#E07A12", "#2F6FD6", "#A23CC7"] as const;

function KidsLogo({ className, priority = false }: { className: string; priority?: boolean }) {
  return (
    <Image
      src={KIDS_LOGO_SRC}
      alt="RELIQ"
      width={1407}
      height={388}
      priority={priority}
      className={`h-auto drop-shadow-[0_4px_12px_rgba(0,0,0,0.45)] ${className}`}
    />
  );
}

/** RELIQ's valley, darkening only towards the bottom so writing stays readable. */
function Valley({ deep = false, sizes }: { deep?: boolean; sizes: string }) {
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[#3B5B3A]">
      <Image fill priority src={VALLEY_SRC} alt="" sizes={sizes} className="object-cover object-[30%_center]" />
      <div
        className={`absolute inset-0 ${
          deep
            ? "bg-[linear-gradient(180deg,rgba(20,10,50,0.15),rgba(16,6,40,0.62))]"
            : "bg-[linear-gradient(180deg,rgba(20,10,50,0.05)_0%,rgba(20,10,50,0.25)_45%,rgba(16,6,40,0.78)_100%)]"
        }`}
      />
    </div>
  );
}

/* ── 1 · Who's here? ── */

type WhoHalfProps = {
  id: string;
  /** Drawn behind the half, filling it. */
  background?: ReactNode;
  logo: ReactNode;
  heading: string;
  intro: ReactNode;
  action: ReactNode;
  note: ReactNode;
  className: string;
};

/** Both halves share these rows, so logos, headings, buttons and notes line up. */
function WhoHalf({ id, background, logo, heading, intro, action, note, className }: WhoHalfProps) {
  return (
    <section
      aria-labelledby={id}
      className={`relative isolate flex flex-1 items-center justify-center overflow-hidden px-6 py-8 text-center ${className}`}
    >
      {background}
      <div className="grid justify-items-center">
        <div className="flex h-[calc(var(--u)*8)] items-center">{logo}</div>
        <div aria-hidden="true" className="h-[calc(var(--u)*9)]" />
        <h2 id={id} className={`flex h-[calc(var(--u)*5)] items-center whitespace-nowrap text-[max(20px,calc(var(--u)*3.4))] leading-none ${HEADING}`}>
          {heading}
        </h2>
        <p className="flex h-[calc(var(--u)*4.4)] items-center text-[max(16px,calc(var(--u)*1.8))]">{intro}</p>
        <div className="flex h-[max(64px,calc(var(--u)*10))] items-center">{action}</div>
        <p className="flex min-h-[max(28px,calc(var(--u)*3.6))] items-center text-[max(15px,calc(var(--u)*1.6))]">{note}</p>
      </div>
    </section>
  );
}

const WHO_BUTTON_SIZE = "h-[max(48px,calc(var(--u)*6.2))] w-[max(220px,calc(var(--u)*28))] text-[max(15px,calc(var(--u)*2))]";

export function WhosHere({ onStudent, onGrownUp, onStartTrial, logoHotspot, overlay }: {
  onStudent: () => void;
  onGrownUp: () => void;
  onStartTrial: () => void;
  /** The hidden five-tap demo door, when demo access is switched on. */
  logoHotspot?: ReactNode;
  overlay?: ReactNode;
}) {
  return (
    <main
      data-new-sign-in="whos-here"
      className={`flex min-h-dvh flex-row bg-white [--u:min(1vw,2.2vh,13px)] portrait:flex-col portrait:[--u:min(1.6vw,1vh,13px)] ${brandFontScope}`}
    >
      <h1 className="sr-only">Who&rsquo;s here?</h1>
      <WhoHalf
        id="whos-here-student"
        className={`text-white ${TEXT_SHADOW}`}
        background={<Valley sizes="(orientation: portrait) 100vw, 200vh" />}
        logo={<span className="relative block"><KidsLogo priority className="w-[max(160px,calc(var(--u)*24))]" />{logoHotspot}</span>}
        heading="I’m a student"
        intro="Sign in to your world"
        action={
          <button type="button" onClick={onStudent} className={`${KIDS_BUTTON} ${WHO_BUTTON_SIZE} [text-shadow:none]`}>
            Let’s explore
          </button>
        }
        note="School code, username or QR card"
      />
      <WhoHalf
        id="whos-here-adult"
        className="bg-white text-[#121314]"
        logo={<ReliqAdultLogo variant="onLight" className="w-[max(160px,calc(var(--u)*24))]" />}
        heading="Parent or educator"
        intro={<span className="text-[#55595d]">Follow learning, manage classes and plans</span>}
        action={
          <button
            type="button"
            onClick={onGrownUp}
            className={`inline-flex cursor-pointer items-center justify-center rounded-full border-[3px] border-[#121314] bg-white text-[#121314] tracking-[0.03em] hover:bg-[#F4F5F2] ${HEADING} ${WHO_BUTTON_SIZE} ${ADULT_FOCUS}`}
          >
            Sign in
          </button>
        }
        note={
          <span className="text-[#55595d]">
            New family?{" "}
            <button type="button" onClick={onStartTrial} className={`cursor-pointer rounded font-bold text-[#3D6600] underline-offset-4 hover:underline ${ADULT_FOCUS}`}>
              Start a free trial
            </button>
          </span>
        }
      />
      {overlay}
    </main>
  );
}

/* ── Shared kids' pieces ── */

function KidsBackButton({ onClick, label = "Back" }: { onClick: () => void; label?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`absolute left-4 top-4 z-10 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border-2 border-white/35 bg-[rgba(22,10,52,0.55)] pl-3 pr-4 text-[15px] font-bold text-white sm:left-6 sm:top-6 ${KIDS_FOCUS}`}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15 18l-6-6 6-6" />
      </svg>
      {label}
    </button>
  );
}

/** The valley behind a kids' screen, with room to scroll on short screens. */
function KidsScene({ name, onBack, children, overlay }: { name: string; onBack: () => void; children: ReactNode; overlay?: ReactNode }) {
  return (
    <main data-new-sign-in={name} className={`relative isolate flex min-h-dvh flex-col items-center justify-center px-4 pb-10 pt-20 text-white ${brandFontScope}`}>
      <Valley deep sizes="max(100vw, 200vh)" />
      <KidsBackButton onClick={onBack} />
      {children}
      {overlay}
    </main>
  );
}

/**
 * The valley with nothing on it yet, while the page reads which children this device
 * remembers (it cannot know on the server). Then Welcome back or the Explorer sign-in
 * takes its place over the same background, so neither flashes up first.
 */
export function KidsSceneLoading({ onBack }: { onBack: () => void }) {
  return (
    <KidsScene name="loading" onBack={onBack}>
      <p role="status" className="sr-only">Loading sign-in…</p>
    </KidsScene>
  );
}

type KidsFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "className"> & {
  id: string;
  label: string;
  inputRef?: Ref<HTMLInputElement>;
  inputClassName?: string;
  trailing?: ReactNode;
};

/** Browsers paint autofilled boxes white or light blue; keep the frosted look instead. */
const AUTOFILL_CLEAR = "autofill:shadow-[inset_0_0_0_1000px_rgb(43,26,74)] autofill:[-webkit-text-fill-color:#fff] autofill:[caret-color:#fff]";

function KidsField({ id, label, inputRef, inputClassName = "", trailing, ...rest }: KidsFieldProps) {
  return (
    <div className="flex items-center gap-2 rounded-2xl border-2 border-white/30 bg-white/10 px-4 py-2 text-left focus-within:border-white focus-within:bg-white/15">
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="block text-[12px] font-bold uppercase tracking-[0.1em] text-[#E2D6FF]">
          {label}
        </label>
        <input
          {...rest}
          ref={inputRef}
          id={id}
          className={`w-full bg-transparent py-0.5 text-[19px] font-semibold text-white placeholder:text-white/55 focus:outline-none disabled:opacity-60 ${AUTOFILL_CLEAR} ${inputClassName}`}
        />
      </div>
      {trailing}
    </div>
  );
}

function ShowPinButton({ shown, onToggle }: { shown: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={shown ? "Hide password" : "Show password"}
      aria-pressed={shown}
      className={`grid h-11 w-11 flex-none cursor-pointer place-items-center rounded-full text-white/70 hover:text-white ${KIDS_FOCUS}`}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
        <circle cx="12" cy="12" r="3" />
        {shown ? null : <path d="M3 3l18 18" />}
      </svg>
    </button>
  );
}

function KidsError({ message }: { message: string | null }) {
  return message ? (
    <p role="alert" className="rounded-xl bg-[rgba(220,50,50,0.28)] px-3 py-2 text-center text-[15px] font-bold text-white">
      {message}
    </p>
  ) : null;
}

function submitWith(onSubmit: () => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit();
  };
}

/** The student password: four digits, hidden unless the child asks to see it. */
type PinProps = { pin: string; onPinChange: (value: string) => void; showPin: boolean; onToggleShowPin: () => void };

function PinField({ id, label, pin, onPinChange, showPin, onToggleShowPin, disabled, inputRef }: PinProps & { id: string; label: string; disabled: boolean; inputRef?: Ref<HTMLInputElement> }) {
  return (
    <KidsField
      id={id}
      label={label}
      inputRef={inputRef}
      value={pin}
      onChange={(event) => onPinChange(event.target.value)}
      placeholder="••••"
      type={showPin ? "text" : "password"}
      inputMode="numeric"
      // "off" is ignored for password boxes; a one-time code stops browsers and password
      // managers filling a grown-up's saved login on a shared device.
      autoComplete="one-time-code"
      data-1p-ignore
      data-lpignore="true"
      maxLength={4}
      disabled={disabled}
      inputClassName="tracking-[0.4em]"
      trailing={<ShowPinButton shown={showPin} onToggle={onToggleShowPin} />}
    />
  );
}

/* ── 2 · Explorer sign-in ── */

type ExplorerSignInProps = PinProps & {
  mode: StudentLoginMethod;
  onModeChange: (mode: StudentLoginMethod) => void;
  classCode: string;
  onClassCodeChange: (value: string) => void;
  username: string;
  onUsernameChange: (value: string) => void;
  busy: boolean;
  error: string | null;
  onSubmit: () => void;
  onBack: () => void;
  /** The hidden five-tap demo door, when demo access is switched on. */
  logoHotspot?: ReactNode;
  overlay?: ReactNode;
};

const LOGIN_MODES: ReadonlyArray<{ value: StudentLoginMethod; label: string }> = [
  { value: "school", label: "At school" },
  { value: "home", label: "At home" },
];

export function ExplorerSignIn({
  mode,
  onModeChange,
  classCode,
  onClassCodeChange,
  username,
  onUsernameChange,
  pin,
  onPinChange,
  showPin,
  onToggleShowPin,
  busy,
  error,
  onSubmit,
  onBack,
  logoHotspot,
  overlay,
}: ExplorerSignInProps) {
  const [showCardHelp, setShowCardHelp] = useState(false);

  return (
    <KidsScene name="explorer" onBack={onBack} overlay={overlay}>
      <div className={`w-[min(520px,100%)] rounded-[28px] px-6 py-7 text-center shadow-[0_24px_60px_rgba(0,0,0,0.4)] sm:px-10 sm:py-9 ${FROSTED}`}>
        <div className="relative mx-auto mb-4 w-[220px]">
          <KidsLogo priority className="w-full" />
          {logoHotspot}
        </div>
        <h1 className={`mb-6 text-[clamp(26px,3.2vw,36px)] leading-none ${HEADING}`}>Explorer sign-in</h1>

        <div role="group" aria-label="Where are you signing in?" className="mb-5 grid grid-cols-2 gap-1 rounded-full bg-white/12 p-1.5">
          {LOGIN_MODES.map((option) => {
            const active = option.value === mode;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => onModeChange(option.value)}
                className={`min-h-11 cursor-pointer rounded-full text-[14px] tracking-[0.06em] ${HEADING} font-extrabold ${KIDS_FOCUS} ${
                  active ? "bg-white text-[#2E1065]" : "text-[#E2D6FF] hover:text-white"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <form noValidate onSubmit={submitWith(onSubmit)} className="flex flex-col gap-3">
          {mode === "school" ? (
            <KidsField
              id="explorer-class-code"
              label="Class code"
              value={classCode}
              onChange={(event) => onClassCodeChange(event.target.value)}
              placeholder="e.g. K9F2Q"
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              disabled={busy}
              // The code is typed in capitals; the "e.g." hint stays as written.
              inputClassName="uppercase tracking-[0.2em] placeholder:normal-case placeholder:tracking-normal"
            />
          ) : null}
          <KidsField
            id="explorer-username"
            label="Username"
            value={username}
            onChange={(event) => onUsernameChange(event.target.value)}
            placeholder="Your username"
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            disabled={busy}
          />
          <PinField
            id="explorer-password"
            label="Password"
            disabled={busy}
            pin={pin}
            onPinChange={onPinChange}
            showPin={showPin}
            onToggleShowPin={onToggleShowPin}
          />
          <KidsError message={error} />
          <button type="submit" disabled={busy} className={`${KIDS_BUTTON} mt-2 min-h-[60px] w-full text-[19px]`}>
            {busy ? "Loading your world..." : "Let’s go!"}
          </button>
        </form>

        <div className="mt-5 text-[16px] font-semibold text-[#E2D6FF]">
          Got a login card?{" "}
          <button
            type="button"
            aria-expanded={showCardHelp}
            aria-controls="explorer-card-help"
            onClick={() => setShowCardHelp((shown) => !shown)}
            className={`inline-flex min-h-11 cursor-pointer items-center rounded font-bold text-white underline decoration-white/70 decoration-2 underline-offset-4 ${KIDS_FOCUS}`}
          >
            Scan the QR code
          </button>
          {showCardHelp ? (
            <p id="explorer-card-help" className="mt-1 text-[15px] font-medium text-white">
              Open the camera and point it at the QR code on your card. It brings you back here with your class code filled in.
            </p>
          ) : null}
        </div>
      </div>
    </KidsScene>
  );
}

/* ── 3 · Welcome back ── */

type WelcomeBackProps = PinProps & {
  explorers: readonly RememberedExplorer[];
  selectedKey: string | null;
  onSelect: (explorer: RememberedExplorer) => void;
  onForget: (key: string) => void;
  onSomeoneElse: () => void;
  busy: boolean;
  error: string | null;
  onSubmit: () => void;
  onBack: () => void;
  onGrownUp: () => void;
  /** The hidden five-tap demo door, when demo access is switched on. */
  logoHotspot?: ReactNode;
  overlay?: ReactNode;
};

export function WelcomeBack({
  explorers,
  selectedKey,
  onSelect,
  onForget,
  onSomeoneElse,
  pin,
  onPinChange,
  showPin,
  onToggleShowPin,
  busy,
  error,
  onSubmit,
  onBack,
  onGrownUp,
  logoHotspot,
  overlay,
}: WelcomeBackProps) {
  const selected = explorers.find((explorer) => rememberedExplorerKey(explorer) === selectedKey) ?? null;
  const pinRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (selectedKey) pinRef.current?.focus();
  }, [selectedKey]);

  return (
    <KidsScene name="welcome-back" onBack={onBack} overlay={overlay}>
      <div className={`flex w-full max-w-[920px] flex-col items-center text-center ${TEXT_SHADOW}`}>
        <div className="relative mb-6 w-[min(260px,60vw)]">
          <KidsLogo priority className="w-full" />
          {logoHotspot}
        </div>
        <h1 className={`text-[clamp(32px,4.6vw,54px)] leading-[1.05] ${HEADING}`}>Welcome back!</h1>
        <p className="mb-7 mt-2 text-[clamp(18px,1.9vw,22px)]">Who&rsquo;s exploring today?</p>

        <ul className="flex flex-wrap justify-center gap-4 [text-shadow:none]">
          {explorers.map((explorer, index) => {
            const key = rememberedExplorerKey(explorer);
            const active = key === selectedKey;
            return (
              <li key={key} className="relative">
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelect(explorer)}
                  className={`flex h-[176px] w-[156px] cursor-pointer flex-col items-center justify-center rounded-[26px] px-3 ${FROSTED} ${KIDS_FOCUS} ${
                    active ? "border-white shadow-[0_0_0_6px_rgba(201,77,242,0.55)]" : "hover:border-white/60"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`mb-3 grid h-[76px] w-[76px] place-items-center rounded-full border-4 border-white/85 text-[34px] ${HEADING}`}
                    style={{ backgroundColor: AVATAR_COLOURS[index % AVATAR_COLOURS.length] }}
                  >
                    {explorer.firstName.charAt(0).toUpperCase()}
                  </span>
                  <span className={`max-w-full truncate text-[20px] normal-case ${HEADING}`}>{explorer.firstName}</span>
                  {explorer.yearLabel ? <span className="text-[15px] text-[#E2D6FF]">{explorer.yearLabel}</span> : null}
                </button>
                <button
                  type="button"
                  onClick={() => onForget(key)}
                  aria-label={`Remove ${explorer.firstName} from this device`}
                  className={`group absolute -right-3 -top-3 grid h-11 w-11 cursor-pointer place-items-center rounded-full ${KIDS_FOCUS}`}
                >
                  <span className="grid h-7 w-7 place-items-center rounded-full border-2 border-white/60 bg-[#1A0B3D] text-white group-hover:bg-[#3A1C7A]">
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
                      <path d="M6 6l12 12M18 6L6 18" />
                    </svg>
                  </span>
                </button>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={onSomeoneElse}
              className={`flex h-[176px] w-[156px] cursor-pointer items-center justify-center rounded-[26px] border-dashed px-3 text-[18px] font-bold ${FROSTED} ${KIDS_FOCUS} hover:border-white/60`}
            >
              + Someone else
            </button>
          </li>
        </ul>

        {selected ? (
          <form noValidate onSubmit={submitWith(onSubmit)} className="mt-8 flex w-[min(460px,100%)] flex-col gap-3 [text-shadow:none]">
            <div className="flex items-stretch gap-3">
              <div className="min-w-0 flex-1">
                <PinField
                  id="welcome-password"
                  label={`${selected.firstName}’s password`}
                  disabled={busy}
                  inputRef={pinRef}
                  pin={pin}
                  onPinChange={onPinChange}
                  showPin={showPin}
                  onToggleShowPin={onToggleShowPin}
                />
              </div>
              <button type="submit" disabled={busy} className={`${KIDS_BUTTON} w-[120px] flex-none text-[19px]`}>
                {busy ? "..." : "Go!"}
              </button>
            </div>
            <KidsError message={error} />
          </form>
        ) : null}

        <p className="mt-10 text-[16px]">
          Not a student?{" "}
          <button type="button" onClick={onGrownUp} className={`inline-flex min-h-11 cursor-pointer items-center rounded font-bold underline decoration-2 underline-offset-4 ${KIDS_FOCUS}`}>
            Parent or educator sign in
          </button>
        </p>
      </div>
    </KidsScene>
  );
}
