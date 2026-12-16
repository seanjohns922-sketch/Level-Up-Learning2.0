import ReliqStudentLogo from "@/components/brand/ReliqStudentLogo";
import { getReliqsColor } from "@/lib/reliqs-brand";

/** RELIQ logo for a realm's pages: white RELI with the Q in the realm's colour,
 * the same colours as the realm's RELIQS in Hall of Legends. Fixed, trusted
 * artwork paths; nothing external is injected. */

const REALM_SLUG: Record<string, string> = {
  number: "number-nexus",
  measurement: "measurelands",
  space: "starpath",
  pattern: "pattern-peaks",
  statistics: "statistica",
  chance: "chance-hollow",
};

const REALM_NAME: Record<string, string> = {
  number: "Number Nexus",
  measurement: "Measurelands",
  space: "Starpath",
  pattern: "Pattern Peaks",
  statistics: "Statistica",
  chance: "Chance Hollow",
};

/** The kids' brand violet Q (the student logo artwork, public/brand/reliq-logo-on-dark.png). */
export const RELIQ_KIDS_VIOLET = "#C94DF2";

/** "Pattern Peaks" for "pattern"; null for anything that isn't a realm. */
export function reliqRealmName(realmId: string): string | null {
  return REALM_NAME[realmId] ?? null;
}

export function reliqRealmColor(realmId: string): string {
  return getReliqsColor(REALM_SLUG[realmId] ?? realmId);
}

export default function ReliqRealmLogo({ realmId, levelLabel, className = "", align = "right", qColor, labelColor }: { realmId: string; levelLabel?: string; className?: string; align?: "left" | "right"; /** Overrides the realm-coloured Q, e.g. the kids' violet. */ qColor?: string; labelColor?: string }) {
  const color = reliqRealmColor(realmId);
  const label = [levelLabel, reliqRealmName(realmId)].filter(Boolean).join(" · ");
  const push = align === "left" ? "" : "ml-auto";
  return (
    <div className={`${align === "left" ? "text-left" : "text-right"} ${className}`}>
      <ReliqStudentLogo
        qColor={qColor ?? color}
        fullClassName={`${push} block h-auto w-[132px] drop-shadow-[0_4px_12px_rgba(0,0,0,0.55)] portrait:hidden sm:w-[168px]`}
        qClassName={`${push} hidden h-11 w-auto drop-shadow-[0_4px_12px_rgba(0,0,0,0.55)] portrait:block sm:h-14`}
      />
      {label ? (
        <p className="mt-1.5 text-[10px] font-black uppercase tracking-[0.22em] drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]" style={{ color: labelColor ?? color }}>
          {label}
        </p>
      ) : null}
    </div>
  );
}
