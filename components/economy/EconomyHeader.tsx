"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, Gem, House, Medal, Shirt, ShoppingBag, Sparkles, UserRound, Zap } from "lucide-react";
import { FullscreenToggle } from "@/components/FullscreenToggle";
import { StreakFlame } from "@/components/streak/StreakParts";
import { RELIQ_LETTERS_PATH, RELIQ_Q_PATH } from "@/lib/brand-reliq-logo-paths";
import { useDemoPreviewMode } from "@/lib/demo-mode";
import { useLearningStreak } from "@/lib/learning-streak";

/* The same glass bar as the in-world HUD top bar (components/world3d/WorldHUD.tsx): dark glass, violet underline, flat 44px buttons. */
const BAR =
  "flex h-14 items-center gap-0.5 rounded-[20px] border border-white/[0.16] bg-[rgba(16,14,24,0.9)] px-1.5 text-white shadow-[0_12px_30px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.12),inset_0_-2px_0_rgba(201,77,242,0.8)] backdrop-blur-[14px]";
const FLAT = "flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl transition hover:bg-white/[0.12] active:bg-white/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E9B8FA]";
const STAT = "flex h-11 shrink-0 items-center gap-1.5 px-2.5 text-sm font-black";
const DIVIDER = "mx-1.5 h-[26px] w-px shrink-0 bg-white/[0.16]";

export default function EconomyHeader({ xp, essence = 0, rankLevel = 1 }: { xp?: number | null; essence?: number; rankLevel?: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const preview = useDemoPreviewMode();
  const streak = useLearningStreak();
  const destinations = [
    // The treehouse is home; its entry sends students on the 2D world to /home-base.
    { href: preview ? "/world?teacher_preview=1" : "/world/treehouse", label: preview ? "My World" : "My Home", icon: House },
    { href: "/wardrobe", label: "Explorer Outfit", icon: Shirt },
    { href: "/marketplace", label: "Marketplace", icon: ShoppingBag },
    { href: "/gem-vault", label: "Gem Vault", icon: Gem },
  ];

  return (
    <header className="sticky top-0 z-30 px-3 pb-2 pt-[max(12px,env(safe-area-inset-top))] md:px-4">
      <div className={`mx-auto max-w-[1440px] ${BAR}`}>
        <button type="button" onClick={() => router.back()} className={`${FLAT} w-11 text-[#E9B8FA]`} aria-label="Back" title="Back">
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <svg viewBox="0 0 279 79" className="mx-2 hidden h-auto w-[74px] shrink-0 xl:block" role="img" aria-label="RELIQ">
          <path fill="#fff" d={RELIQ_LETTERS_PATH} />
          <path fill="#C94DF2" d={RELIQ_Q_PATH} />
        </svg>
        {/* iPad landscape: the full logo doesn't fit beside the tab names, so just the Q. */}
        <svg viewBox="211 1 69 77" className="mx-2 hidden h-7 w-auto shrink-0 lg:block xl:hidden" role="img" aria-label="RELIQ">
          <path fill="#C94DF2" d={RELIQ_Q_PATH} />
        </svg>
        <span className={DIVIDER} aria-hidden="true" />

        <nav className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto" aria-label="Rewards destinations">
          {destinations.map((destination) => {
            const active = pathname === destination.href;
            return (
              <button
                key={destination.href}
                type="button"
                onClick={() => router.push(destination.href)}
                aria-current={active ? "page" : undefined}
                title={destination.label}
                className={`${FLAT} min-w-11 px-3 text-[13px] font-extrabold ${active ? "bg-gradient-to-br from-[#D86BF7] to-[#8C2EAC] text-white shadow-[0_6px_16px_rgba(140,46,172,0.45),inset_0_1px_0_rgba(255,255,255,0.35)]" : "text-[#ECE8F4]"}`}
              >
                <destination.icon className="h-[18px] w-[18px]" aria-hidden="true" />
                <span className="sr-only lg:not-sr-only">{destination.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-0.5 pl-1">
          <span className={`${STAT} hidden text-[#C9F7D8] xl:flex`} title="Explorer rank">
            <Medal className="h-4 w-4 text-[#6EE7A0]" aria-hidden="true" />Rank {rankLevel}
          </span>
          {streak ? (
            <Link
              href="/earn-xp"
              className={`${FLAT} px-2.5 text-sm font-black text-[#FFF4D6]`}
              aria-label={`${streak.streak}-day learning streak${streak.todayDone ? "" : ", not done today"}. See ways to earn XP`}
              title="Ways to earn XP"
            >
              <StreakFlame className={`h-4 w-4 ${streak.streak > 0 ? "text-[#FF9A3C]" : "text-[#FF9A3C]/50"}`} filled={streak.todayDone || streak.streak > 0} />
              {streak.streak}
            </Link>
          ) : null}
          <span className={`${STAT} hidden text-[#D6ECFF] sm:flex`} title="Essence">
            <Sparkles className="h-4 w-4 text-[#7CC4FF]" aria-hidden="true" />{essence.toLocaleString()}
          </span>
          <span className="mx-1 flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-br from-[#F7C948] to-[#F59E0B] pl-3 pr-3.5 text-sm font-black text-[#2A1700] shadow-[0_6px_16px_rgba(245,158,11,0.35)]" title="Experience points">
            <Zap className="h-4 w-4" aria-hidden="true" />{xp == null ? "—" : xp.toLocaleString()} XP
          </span>
        </div>

        <span className={DIVIDER} aria-hidden="true" />
        <FullscreenToggle icon className={`${FLAT} w-11 text-[#E9B8FA]`} />
        <button
          type="button"
          onClick={() => router.push("/profile")}
          className="mx-1 grid h-[38px] w-[38px] shrink-0 place-items-center rounded-full border border-white/30 bg-[#C94DF2] text-white transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E9B8FA]"
          aria-label="Open student profile"
          title="Student profile"
        >
          <UserRound className="h-[19px] w-[19px]" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
