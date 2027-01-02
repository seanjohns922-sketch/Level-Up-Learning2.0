"use client";
// Daily quests and XP bonuses on screen: the hub's quest card, the reward pop-ups and celebrations, and the
// parent's read-only card. The server decides and pays everything (lib/xp-quests.ts).
import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  BookCopy, BookOpen, Check, ChevronDown, ChevronRight, ChevronUp, Crosshair, DoorOpen, Gift, Hammer, Map as MapIcon, Moon, ScrollText, ShoppingBag,
  Swords, Target, Zap, type LucideIcon,
} from "lucide-react";
import FinishCard from "@/components/finish/FinishCard";
import { RealmBadge } from "@/components/quests/RealmBadge";
import {
  REALM_QUEST_PANEL_CSS, RealmBadgeStrip, RealmQuestSection, RealmQuestsOverview, realmSectionSpoken,
} from "@/components/quests/RealmQuestParts";
import { FinishActions, FinishKicker, FinishReward, FinishTitle } from "@/components/finish/FinishParts";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import { HUD_BELOW_TOP_BAR_MEDIA, HUD_TOP_BAR_MEDIA } from "@/lib/world3d/hud-layout";
import { GOLD, GREEN, HEADING, LILAC, VIOLET, panelStyle, stopHub } from "@/components/world3d/friends/FriendBits";
import { getCrystalReveal, subscribeCrystalReveal } from "@/lib/chrono-crystals";
import { getRevealQueue, subscribeReveal } from "@/lib/gem-reveal";
import { getStreakReward, subscribeLearningStreak } from "@/lib/learning-streak";
import {
  REALM_BADGES, huntFoundIn, isQuestRealm, realmQuestsComingSoon, startRealmQuest, useHunt, useRealmQuests, type QuestRealm,
} from "@/lib/realm-quests";
import {
  dismissXpAward, levelName, questTitle, questsDone, realmName, useDailyQuests, useXpAward,
  type DailyQuests, type Quest, type QuestId, type XpAward,
} from "@/lib/xp-quests";

const FOLDED_KEY = "reliq:quests:folded";
/** Folded unless opened today; on smaller screens it starts folded so the hub stays clear. Realms remember their own. */
const readFolded = (key: string, day: string) => {
  try {
    const saved = localStorage.getItem(key);
    if (saved === day) return true;
    if (saved === `open:${day}`) return false;
  } catch { /* fall through */ }
  return typeof window !== "undefined" && window.matchMedia("(max-width: 1180px)").matches;
};
const writeFolded = (key: string, day: string, folded: boolean) => { try { localStorage.setItem(key, folded ? day : `open:${day}`); } catch { /* per-device, fine to lose */ } };

/** What a quest row opens when tapped. Only rows with a handler are buttons. */
export type QuestAction = "lesson" | "battle" | "visit" | "build";
export type QuestActions = Partial<Record<QuestAction, () => void>>;

const QUEST_LOOK: Record<QuestId, { Icon: LucideIcon; action?: QuestAction }> = {
  lesson: { Icon: BookOpen, action: "lesson" },
  two_lessons: { Icon: BookCopy, action: "lesson" },
  sharp_lesson: { Icon: Crosshair, action: "lesson" },
  two_realms: { Icon: MapIcon, action: "lesson" },
  battle: { Icon: Swords, action: "battle" },
  visit: { Icon: DoorOpen, action: "visit" },
  build: { Icon: Hammer, action: "build" },
  rex: { Icon: Zap },
};
const ACTION_WORD: Record<QuestAction, string> = { lesson: "Start a lesson", battle: "Open Battles", visit: "Open Friends", build: "Start building" };

function QuestRow({ quest, onGo }: { quest: Quest; onGo?: () => void }) {
  const { Icon, action } = QUEST_LOOK[quest.id];
  const partial = !quest.done && quest.target > 1;
  const go = quest.done || !action ? undefined : onGo;
  const body = (
    <>
      <span className="hubQuestIcon" aria-hidden="true">
        <Icon size={20} strokeWidth={2.4} />
        {quest.done ? <span className="hubQuestTick"><Check size={11} strokeWidth={4} /></span> : null}
      </span>
      <span className="hubQuestText">
        <span className="hubQuestTitle">{questTitle(quest.id)}</span>
        {partial ? (
          <span className="hubQuestProgress">
            <span className="hubQuestBar"><span style={{ width: `${(quest.progress / quest.target) * 100}%` }} /></span>
            <span>{quest.progress}/{quest.target}</span>
          </span>
        ) : quest.done ? <span className="hubQuestNote">Done!</span> : null}
      </span>
      <span className="hubQuestXp">{quest.done ? <Check size={13} strokeWidth={3.5} aria-hidden="true" /> : null}+{quest.xp} XP</span>
      {go ? <ChevronRight className="hubQuestGo" size={18} aria-hidden="true" /> : null}
    </>
  );
  return (
    <li>
      {go && action ? (
        <button type="button" className="hubQuestRow" onClick={go}
          aria-label={`${questTitle(quest.id)}, ${quest.xp} XP${partial ? `, ${quest.progress} of ${quest.target}` : ""}. ${ACTION_WORD[action]}.`}>{body}</button>
      ) : <div className="hubQuestRow" data-done={quest.done || undefined}>{body}</div>}
    </li>
  );
}

const questsSpoken = (quests: DailyQuests, done: number) => [
  "Today's quests.",
  ...quests.quests.map((q) => `${questTitle(q.id)}. ${q.xp} X P.${q.done ? " Done!" : q.target > 1 ? ` ${q.progress} of ${q.target}.` : ""}`),
  done === quests.quests.length
    ? `All ${done} done! Bonus plus ${quests.bonusXp} X P banked.`
    : `All ${quests.quests.length} bonus. ${done} of ${quests.quests.length} done. Plus ${quests.bonusXp} X P.`,
  "New quests at midnight.",
].join(" ");

/** The daily quest rows and the all-three bonus. */
function DailyQuestList({ quests, goFor }: { quests: DailyQuests; goFor: (quest: Quest) => (() => void) | undefined }) {
  const total = quests.quests.length;
  const done = questsDone(quests.quests);
  const all = done === total;
  return (
    <>
      <ul className="hubQuestsList">
        {quests.quests.map((quest) => <QuestRow key={quest.id} quest={quest} onGo={goFor(quest)} />)}
      </ul>
      <div className="hubQuestsBonus" data-done={all || undefined}>
        <span className="hubQuestsChest" aria-hidden="true"><Gift size={22} strokeWidth={2.3} /></span>
        <span className="hubQuestsBonusText">
          <span>{all ? "BONUS BANKED!" : `ALL ${total} BONUS`}</span>
          <span className="hubQuestsSteps" role="img" aria-label={`${done} of ${total} quests done`}>
            {quests.quests.map((quest, index) => <span key={quest.id} data-on={index < done || undefined} />)}
          </span>
        </span>
        <span className="hubQuestsBonusXp">{all ? <Check size={14} strokeWidth={3.5} aria-hidden="true" /> : null}+{quests.bonusXp} XP<small>{done}/{total}</small></span>
      </div>
    </>
  );
}

/** A folded section inside the panel ("Daily quests 1/3", "Realm quests"), opened with a tap. */
function FoldSection({ label, count, children, spoken }: { label: string; count?: string; children: React.ReactNode; spoken: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="rqFoldWrap" style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <button type="button" className="rqFoldRow" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span>{label}</span>{count ? <small>{count}</small> : null}{open ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
        </button>
        <ReadAloudBtn text={spoken} />
      </div>
      {open ? children : null}
    </>
  );
}

/**
 * The quest log under the top bar's QUESTS chip. Folds to the chip (remembered for the day). Rows with an `actions`
 * handler open what they need (a lesson, Battles, Friends, building).
 * In a realm with realm quests (`realmId`), the chip shows that realm's quest for today ("NEXUS 0/1") and the panel opens on
 * them, with the daily quests folded below. In the hub it opens on the daily quests, with the six realms folded below
 * (`onGoRealm` goes to one). Before the realm quests migration runs, only the daily quests show, as before.
 */
export function HubQuestCard({ actions = {}, realmId, onGoRealm }: { actions?: QuestActions; realmId?: string | null; onGoRealm?: (realm: QuestRealm) => void }) {
  const quests = useDailyQuests();
  const realmQuests = useRealmQuests();
  const hunt = useHunt();
  const realm = isQuestRealm(realmId) ? realmId : null;
  const realmEntry = realm && realmQuests ? realmQuests.realms[realm] : null;
  // The realm's own quests lead in a realm that has them; elsewhere the daily quests lead.
  const realmFirst = Boolean(realm && realmEntry && !realmQuestsComingSoon(realmEntry));
  const day = quests?.day ?? realmQuests?.day ?? "";
  const foldKey = realm ? `${FOLDED_KEY}:realm` : FOLDED_KEY;
  // A tap this session wins; otherwise what was remembered for today.
  const [choice, setChoice] = useState<{ day: string; folded: boolean } | null>(null);
  const hasDaily = Boolean(quests && quests.quests.length);
  if (!hasDaily && !realmFirst) return null;
  const folded = choice?.day === day ? choice.folded : readFolded(foldKey, day);
  const total = quests?.quests.length ?? 0;
  const done = quests ? questsDone(quests.quests) : 0;
  const all = hasDaily && done === total;
  const fold = (next: boolean) => { setChoice({ day, folded: next }); writeFolded(foldKey, day, next); };
  const goFor = (quest: Quest) => {
    const action = QUEST_LOOK[quest.id].action;
    const run = action ? actions[action] : undefined;
    return run ? () => { fold(true); run(); } : undefined;
  };

  // One realm quest a day in each realm: the chip counts today's one.
  const realmDone = realmEntry?.claimedToday ? 1 : 0;
  const realmTotal = realmEntry?.quests.length ? 1 : 0;
  const realmColour = realm ? REALM_BADGES[realm].colour : undefined;
  const found = realm && realmQuests ? huntFoundIn(hunt, realm, realmQuests.day) : 0;
  const chip = realmFirst && realm
    ? { word: REALM_BADGES[realm].short.toUpperCase(), count: `${realmDone}/${realmTotal}`, all: realmTotal > 0 && realmDone === realmTotal, fresh: realmDone === 0, label: `${REALM_BADGES[realm].name} quests, ${realmDone ? "today's quest done" : "today's quest not done yet"}` }
    : { word: "QUESTS", count: `${done}/${total}`, all, fresh: done === 0, label: `Quests, ${done} of ${total} done` };
  const dailySpoken = quests ? questsSpoken(quests, done) : "";

  return (
    <section aria-label={realmFirst ? "Realm quests" : "Today's quests"} className="hubQuests" data-open={folded ? undefined : true} data-realm={realmFirst || undefined}
      style={realmColour ? ({ "--rq-colour": realmColour } as React.CSSProperties) : undefined} {...stopHub}>
      {/* The chip stays in the one-line top bar while the panel is open; narrower screens swap it for the panel. */}
      <button type="button" onClick={() => fold(!folded)} className="hubQuestsPill" aria-expanded={!folded} aria-label={chip.label}
        data-all={chip.all || undefined} data-fresh={chip.fresh || undefined}>
        <span className="hubQuestsChipEmblem" aria-hidden="true">{chip.all ? <Check size={15} strokeWidth={3.5} /> : <ScrollText size={15} strokeWidth={2.5} />}</span>
        <span className="hubQuestsWord">{chip.word}</span>
        <span className="hubQuestsCount">{chip.count}</span>
        {folded ? <ChevronDown size={15} aria-hidden="true" /> : <ChevronUp size={15} aria-hidden="true" />}
      </button>
      {folded ? null : (
        <div className="hubQuestsCard" data-all={all || undefined}>
          {realmFirst && realm && realmEntry && realmQuests ? (
            <>
              <header className="hubQuestsHead">
                <RealmBadge realm={realm} total={realmEntry.total} size={40} />
                <span className="hubQuestsHeading">
                  <span style={{ color: realmColour }}>{REALM_BADGES[realm].name.toUpperCase()} QUESTS</span>
                  <small><Moon size={11} aria-hidden="true" />New quests at midnight</small>
                </span>
                <ReadAloudBtn text={`${realmSectionSpoken(realm, realmEntry, found)} New quests at midnight.`} />
                <button type="button" className="hubQuestsFold" onClick={() => fold(true)} aria-label="Fold quests away" aria-expanded="true"><ChevronUp size={18} /></button>
              </header>
              <RealmQuestSection realm={realm} entry={realmEntry} day={realmQuests.day} onStart={(quest) => { fold(true); startRealmQuest(realm, quest.id); }} />
              <RealmBadgeStrip realm={realm} total={realmEntry.total} />
              {quests && hasDaily ? (
                <FoldSection label="Daily quests" count={`${done}/${total}`} spoken={dailySpoken}>
                  <DailyQuestList quests={quests} goFor={goFor} />
                </FoldSection>
              ) : null}
            </>
          ) : quests ? (
            <>
              <header className="hubQuestsHead">
                <span className="hubQuestsEmblem" aria-hidden="true"><ScrollText size={20} strokeWidth={2.4} /></span>
                <span className="hubQuestsHeading">
                  <span>TODAY&apos;S QUESTS</span>
                  <small><Moon size={11} aria-hidden="true" />New quests at midnight</small>
                </span>
                <ReadAloudBtn text={dailySpoken} />
                <button type="button" className="hubQuestsFold" onClick={() => fold(true)} aria-label="Fold quests away" aria-expanded="true"><ChevronUp size={18} /></button>
              </header>
              <DailyQuestList quests={quests} goFor={goFor} />
              {realm && realmQuests ? (
                <div className="rqSoon"><span>{REALM_BADGES[realm].name}: realm quests coming soon</span><ReadAloudBtn text={`${REALM_BADGES[realm].name}. Realm quests coming soon.`} /></div>
              ) : realmQuests ? (
                <FoldSection label="Realm quests" spoken="Realm quests. Tap to see each realm's quests.">
                  <RealmQuestsOverview state={realmQuests} onGoRealm={onGoRealm ? (target) => { fold(true); onGoRealm(target); } : undefined} />
                </FoldSection>
              ) : null}
            </>
          ) : null}
        </div>
      )}
      <style>{`
        .hubQuests{position:fixed;right:max(16px,2vw);top:max(84px,calc(env(safe-area-inset-top) + 72px));z-index:38;pointer-events:auto}
        .hubQuestsPill{display:flex;align-items:center;gap:7px;border:2px solid ${VIOLET}99;border-radius:14px;padding:8px 12px;background:rgba(20,14,40,.92);color:#fff;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.35)}
        /* The chip echoes the panel: the gold scroll emblem, a heavy QUESTS label and a gold count pill. Fonts sit on the
           spans because the HUD resets button fonts. Done: green like the panel's done rows. None done yet: a small dot. */
        .hubQuestsChipEmblem{position:relative;width:28px;height:28px;flex:none;display:grid;place-items:center;border-radius:9px;color:#3a2600;background:linear-gradient(160deg,#ffe58a,${GOLD} 55%,#f29d1f);box-shadow:0 2px 0 #a8620b}
        .hubQuestsPill[data-fresh] .hubQuestsChipEmblem::after{content:"";position:absolute;top:-3px;right:-3px;width:9px;height:9px;border-radius:99px;background:#fff;border:2px solid ${VIOLET}}
        .hubQuestsPill[data-all] .hubQuestsChipEmblem{color:#0f3a18;background:linear-gradient(160deg,#b6ffbf,${GREEN});box-shadow:0 2px 0 #2f9a3c,0 0 12px rgba(125,255,138,.55)}
        .hubQuestsWord{font:900 13px ${HEADING};letter-spacing:.07em;line-height:1}
        .hubQuestsCount{padding:3px 7px;border-radius:99px;font:900 12px ${HEADING};line-height:1.1;color:#3a2600;background:linear-gradient(180deg,#ffe58a,${GOLD});box-shadow:0 2px 0 #a8620b}
        .hubQuestsPill[data-all] .hubQuestsCount{color:${GREEN};background:rgba(125,255,138,.14);box-shadow:inset 0 0 0 1px rgba(125,255,138,.55)}
        .hubQuestsCard{width:min(344px,calc(100vw - 32px));max-height:calc(100dvh - 210px);overflow-y:auto;box-sizing:border-box;padding:12px;display:flex;flex-direction:column;gap:10px;border-radius:22px;color:#fff;font-family:var(--font-sans),Barlow,Inter,sans-serif;
          background:radial-gradient(120% 70% at 50% 0%,rgba(201,77,242,.28),transparent 62%),linear-gradient(180deg,rgba(40,22,78,.96),rgba(18,11,38,.97));
          border:1.5px solid rgba(233,184,250,.38);box-shadow:0 22px 54px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.14),inset 0 0 0 1px rgba(201,77,242,.18);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
        .hubQuestsHead{display:flex;align-items:center;gap:9px}
        .hubQuestsEmblem{width:38px;height:38px;flex:none;display:grid;place-items:center;border-radius:12px;color:#3a2600;background:linear-gradient(160deg,#ffe58a,${GOLD} 55%,#f29d1f);box-shadow:0 3px 0 #a8620b,0 0 18px rgba(255,207,74,.35)}
        .hubQuestsHeading{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
        .hubQuestsHeading>span{font:900 15px ${HEADING};letter-spacing:.07em;line-height:1.1}
        .hubQuestsHeading small{display:flex;align-items:center;gap:4px;font-size:12px;font-weight:600;color:${LILAC};opacity:.85}
        .hubQuestsFold{width:44px;height:44px;flex:none;display:grid;place-items:center;border:0;border-radius:12px;background:rgba(255,255,255,.09);color:#fff;cursor:pointer}
        .hubQuestsList{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:7px}
        .hubQuestRow{width:100%;min-height:56px;box-sizing:border-box;display:flex;align-items:center;gap:10px;padding:8px 10px 8px 8px;border-radius:15px;border:1px solid rgba(255,255,255,.1);background:linear-gradient(180deg,rgba(255,255,255,.08),rgba(255,255,255,.04));color:#fff;font:inherit;text-align:left}
        button.hubQuestRow{cursor:pointer;transition:background .15s,border-color .15s,transform .1s}
        button.hubQuestRow:hover{border-color:rgba(233,184,250,.5);background:linear-gradient(180deg,rgba(201,77,242,.2),rgba(201,77,242,.08))}
        button.hubQuestRow:active{transform:scale(.985)}
        .hubQuestRow[data-done]{border-color:rgba(125,255,138,.42);background:linear-gradient(90deg,rgba(125,255,138,.2),rgba(125,255,138,.05));box-shadow:0 0 16px rgba(125,255,138,.12) inset}
        .hubQuestIcon{position:relative;width:40px;height:40px;flex:none;display:grid;place-items:center;border-radius:12px;color:#fff;background:linear-gradient(160deg,#a65bf0,#6a2cc4);box-shadow:inset 0 1px 0 rgba(255,255,255,.3),0 3px 0 rgba(0,0,0,.28)}
        .hubQuestRow[data-done] .hubQuestIcon{color:#0f3a18;background:linear-gradient(160deg,#b6ffbf,${GREEN})}
        .hubQuestTick{position:absolute;right:-5px;bottom:-5px;width:19px;height:19px;display:grid;place-items:center;border-radius:99px;background:${GREEN};color:#0f3a18;border:2px solid #1d1240}
        .hubQuestText{flex:1;min-width:0;display:flex;flex-direction:column;gap:5px}
        .hubQuestTitle{font-size:15px;font-weight:700;line-height:1.2}
        .hubQuestNote{font:900 11px ${HEADING};letter-spacing:.08em;color:${GREEN};text-transform:uppercase}
        .hubQuestProgress{display:flex;align-items:center;gap:7px;font-size:12px;font-weight:800;color:${GOLD}}
        .hubQuestBar{flex:1;height:8px;border-radius:99px;background:rgba(255,255,255,.13);overflow:hidden;box-shadow:inset 0 1px 2px rgba(0,0,0,.4)}
        .hubQuestBar>span{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,${GOLD},#ff9d2e);box-shadow:0 0 8px rgba(255,190,60,.6)}
        .hubQuestXp{flex:none;display:inline-flex;align-items:center;gap:3px;padding:5px 9px;border-radius:99px;font:900 12px ${HEADING};color:#3a2600;background:linear-gradient(180deg,#ffe58a,${GOLD});box-shadow:0 2px 0 #a8620b;white-space:nowrap}
        .hubQuestRow[data-done] .hubQuestXp{color:${GREEN};background:rgba(125,255,138,.14);box-shadow:inset 0 0 0 1px rgba(125,255,138,.5)}
        .hubQuestGo{flex:none;margin-left:-4px;opacity:.7}
        .hubQuestsBonus{display:flex;align-items:center;gap:10px;padding:9px 10px 9px 9px;border-radius:15px;border:1px dashed rgba(255,207,74,.45);background:rgba(255,207,74,.07)}
        .hubQuestsBonus[data-done]{border-style:solid;border-color:rgba(255,207,74,.8);background:linear-gradient(90deg,rgba(255,207,74,.26),rgba(255,157,46,.1));box-shadow:0 0 22px rgba(255,207,74,.25)}
        .hubQuestsChest{width:40px;height:40px;flex:none;display:grid;place-items:center;border-radius:12px;color:rgba(255,255,255,.55);background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14)}
        .hubQuestsBonus[data-done] .hubQuestsChest{color:#3a2600;border-color:transparent;background:linear-gradient(160deg,#ffe58a,${GOLD} 55%,#f29d1f);box-shadow:0 3px 0 #a8620b,0 0 20px rgba(255,207,74,.6);animation:hubQuestsGlow 1.8s ease-in-out infinite}
        .hubQuestsBonusText{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px}
        .hubQuestsBonusText>span:first-child{font:900 12px ${HEADING};letter-spacing:.08em;color:${GOLD}}
        .hubQuestsSteps{display:flex;gap:4px}
        .hubQuestsSteps>span{flex:1;height:8px;border-radius:99px;background:rgba(255,255,255,.14)}
        .hubQuestsSteps>span[data-on]{background:linear-gradient(90deg,${GOLD},#ff9d2e);box-shadow:0 0 8px rgba(255,190,60,.55)}
        .hubQuestsBonusXp{flex:none;display:flex;flex-direction:column;align-items:flex-end;font:900 15px ${HEADING};color:${GOLD};line-height:1.1}
        .hubQuestsBonusXp small{font:800 11px var(--font-sans),Barlow,sans-serif;color:rgba(255,255,255,.65)}
        .hubQuestsBonus[data-done] .hubQuestsBonusXp{flex-direction:row;align-items:center;gap:3px}
        .hubQuestsBonus[data-done] .hubQuestsBonusXp small{display:none}
        @keyframes hubQuestsGlow{50%{box-shadow:0 3px 0 #a8620b,0 0 30px rgba(255,207,74,.9)}}
        .hubQuests[data-realm] .hubQuestsChipEmblem{color:#062c28;background:linear-gradient(160deg,#ffffff,var(--rq-colour) 60%);box-shadow:0 2px 0 rgba(0,0,0,.35),0 0 12px color-mix(in srgb,var(--rq-colour) 60%,transparent)}
        .hubQuests[data-realm] .hubQuestsWord{color:var(--rq-colour)}
        .hubQuests[data-realm] .hubQuestsCard{border-color:color-mix(in srgb,var(--rq-colour) 55%,transparent)}
        ${REALM_QUEST_PANEL_CSS}
        @media (prefers-reduced-motion:reduce){.hubQuestsBonus[data-done] .hubQuestsChest{animation:none}}
        @media ${HUD_BELOW_TOP_BAR_MEDIA}{.hubQuests[data-open] .hubQuestsPill{display:none}}
        @media ${HUD_TOP_BAR_MEDIA}{.hubQuests{position:relative;top:auto;right:auto;flex:none;z-index:41}.hubQuestsPill{height:46px;box-sizing:border-box;border-radius:999px;padding:0 14px;white-space:nowrap}.hubQuestsCard{position:absolute;top:calc(100% + 8px);right:0}}
        @media ${HUD_BELOW_TOP_BAR_MEDIA}{.hubQuests{top:auto;bottom:calc(env(safe-area-inset-bottom) + 180px);right:12px;display:flex;flex-direction:column;align-items:flex-end}.hubQuestsCard{max-height:calc(100dvh - 280px)}}
      `}</style>
    </section>
  );
}

function awardText(award: XpAward): { title: string; line: string; tag?: string } {
  switch (award.kind) {
    case "quest": return { title: "Quest done!", line: questTitle(award.quest) };
    case "accuracy": return award.perfect ? { title: "Sharp!", line: "Every answer right first go" } : { title: "Great accuracy!", line: "80% or more right first go" };
    case "quests_all": return { title: "All quests done!", line: "New quests tomorrow." };
    case "week": return { tag: realmName(award.realm).toUpperCase(), title: `Week ${award.week} cleared!`, line: `Every lesson in Week ${award.week} done. On to the next week!` };
    case "level": return { tag: realmName(award.realm).toUpperCase(), title: `${levelName(award.level)} cleared!`, line: "That's a whole level. Brilliant work!" };
  }
}

const NONE: never[] = [];
/** Rewards as they land: small ones as a pop at the top, big ones as a celebration. Waits for gem,
 *  Chrono Crystal and streak reveals to close first. Mounted once for the whole app. */
export function XpRewardReveal() {
  const router = useRouter();
  const award = useXpAward();
  const gemsWaiting = useSyncExternalStore(subscribeReveal, getRevealQueue, () => NONE).length > 0;
  const crystalShowing = useSyncExternalStore(subscribeCrystalReveal, getCrystalReveal, () => null) !== null;
  const streakShowing = useSyncExternalStore(subscribeLearningStreak, getStreakReward, () => null) !== null;
  const small = award?.kind === "quest" || award?.kind === "accuracy";
  const blocked = gemsWaiting || crystalShowing || streakShowing;

  useEffect(() => {
    if (!award || !small || blocked) return;
    const timer = window.setTimeout(dismissXpAward, 3600);
    return () => window.clearTimeout(timer);
  }, [award, small, blocked]);

  if (!award || blocked) return null;
  const text = awardText(award);

  if (small) {
    return (
      <div role="status" aria-live="polite" onClick={dismissXpAward} style={{ ...panelStyle, position: "fixed", left: "50%", transform: "translateX(-50%)", top: "max(16px, env(safe-area-inset-top))", zIndex: 2147482990, width: "min(400px, calc(100vw - 32px))", boxSizing: "border-box", padding: "12px 14px", display: "flex", alignItems: "center", gap: 12, borderColor: GREEN, borderRadius: 20, cursor: "pointer" }}>
        <span aria-hidden="true" style={{ width: 36, height: 36, flex: "none", borderRadius: 99, background: GREEN, color: "#103a17", display: "grid", placeItems: "center" }}><Check size={20} strokeWidth={3.5} /></span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontFamily: HEADING, fontWeight: 900, fontSize: 15, letterSpacing: ".04em", textTransform: "uppercase" }}>{text.title}</span>
          <span style={{ display: "block", fontSize: 13, fontWeight: 700, opacity: .85 }}>{text.line}</span>
        </span>
        <span style={{ fontFamily: HEADING, fontWeight: 900, fontSize: 20, color: GOLD }}>+{award.xp}</span>
      </div>
    );
  }

  const big = award.kind === "level";
  const spoken = `${text.tag ? `${text.tag}. ` : ""}${text.title} You earned ${award.xp} X P. ${text.line}`;
  // The big button always keeps the child learning; spending XP is the quiet choice.
  return (
    <div role="dialog" aria-modal="true" aria-label={text.title} className="fixed inset-0 z-[2147482990]">
      <FinishCard tone="best" accent={"realm" in award ? award.realm : null} speech={spoken}>
        {text.tag ? <FinishKicker>{text.tag}</FinishKicker> : null}
        <FinishTitle size={big ? "lg" : "md"}>{text.title}</FinishTitle>
        <FinishReward amount={award.xp} size="lg" delay={0.5} />
        <p className="text-lg font-bold text-[var(--ink)]">{text.line}</p>
        <FinishActions
          delay={0.8}
          primary={{ label: "Keep learning", onClick: dismissXpAward }}
          secondary={big ? [{ label: "Spend my XP", icon: ShoppingBag, onClick: () => { dismissXpAward(); router.push("/marketplace"); } }] : []}
        />
      </FinishCard>
    </div>
  );
}

/** The parent's read-only card: today's quests for their child. Adult styling (black, white, lime). */
export function ParentQuestCard({ firstName, quests }: { firstName: string; quests: DailyQuests }) {
  if (!quests.quests.length) return null;
  const done = questsDone(quests.quests);
  return (
    <section aria-label="Today's quests" className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-start sm:p-6">
      <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-[#121314] text-[var(--reliq-lime)]">
        <Target className="h-8 w-8" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="font-display text-xl font-black">Today&apos;s quests: {done} of {quests.quests.length} done</h3>
        <p className="mt-1 text-slate-700">Small daily goals that earn {firstName} extra XP. All {quests.quests.length} earn a +{quests.bonusXp} XP bonus.</p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-3">
          {quests.quests.map((quest) => (
            <li key={quest.id} className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-sm ${quest.done ? "border-slate-900 bg-slate-50" : "border-slate-200"}`}>
              <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border ${quest.done ? "border-slate-900 bg-slate-900 text-[var(--reliq-lime)]" : "border-slate-300"}`}>{quest.done ? <Check className="h-3 w-3" strokeWidth={3.5} aria-hidden="true" /> : null}</span>
              <span className="min-w-0"><span className="block font-bold text-slate-900">{questTitle(quest.id)}</span><span className="text-slate-600">+{quest.xp} XP{quest.done ? " · done" : ""}</span></span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
