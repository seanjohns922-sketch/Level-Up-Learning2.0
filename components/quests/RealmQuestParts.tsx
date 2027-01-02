"use client";
// Realm quests on screen: the realm's section of the quest panel, the hub's six-realm overview, the cards that
// open over a realm (quests unlocked, quest complete, Realm Master) and the badge wall. The server decides and
// pays everything (lib/realm-quests.ts). Kids' style: violet glass, gold accents, each realm's own colour.
import { useState } from "react";
import {
  Check, ChevronRight, ClipboardList, Clover, CloudFog, Cog, Coins, Crown, DoorClosed, Gem, Hammer, Lock, MapPinned, Medal, Play, Ruler, Star, Telescope, Timer, X, type LucideIcon,
} from "lucide-react";
import FinishCard from "@/components/finish/FinishCard";
import { FinishActions, FinishKicker, FinishReward, FinishTitle } from "@/components/finish/FinishParts";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import { GOLD, HEADING, LILAC } from "@/components/world3d/friends/FriendBits";
import { RealmBadge } from "@/components/quests/RealmBadge";
import {
  QUEST_REALMS, REALM_BADGES, REALM_MASTER_XP, REALM_QUEST_XP, badgeStage, closeBadgeWall, dismissRealmQuestAward, markUnlockedCardSeen, openBadgeWall,
  huntFoundIn, realmQuestDef, realmQuestsComingSoon, realmQuestsFor, stageReached, startRealmQuest, unlockedCardSeen, useActiveRealmQuest, useBadgeWallOpen,
  useHunt, useRealmQuestAward, useRealmQuests, type QuestRealm, type RealmQuestDef, type RealmQuestIcon, type RealmQuestKind, type RealmQuestRealm, type RealmQuestState,
} from "@/lib/realm-quests";

/** The Fog and the villagers look the same everywhere; each realm's explore quest wears the realm's colour. */
const KIND_LOOK: Record<Exclude<RealmQuestKind, "explore">, { from: string; to: string }> = {
  learn: { from: "#c084fc", to: "#7c3aed" },
  helper: { from: "#f9a8d4", to: "#db2777" },
};
export const QUEST_ICONS: Record<RealmQuestIcon, LucideIcon> = {
  gem: Gem, fog: CloudFog, cog: Cog, clock: Timer, gate: DoorClosed, map: MapPinned, clover: Clover, star: Star,
  ruler: Ruler, hammer: Hammer, clipboard: ClipboardList, coin: Coins, telescope: Telescope,
};

const badgeCount = (state: RealmQuestState) => QUEST_REALMS.filter((realm) => state.realms[realm].total > 0).length;

function QuestIcon({ realm, quest, done, size = 40 }: { realm: QuestRealm; quest: RealmQuestDef; done?: boolean; size?: number }) {
  const colour = REALM_BADGES[realm].colour;
  const { from, to } = quest.kind === "explore" ? { from: `color-mix(in srgb, ${colour} 55%, white)`, to: `color-mix(in srgb, ${colour} 80%, black)` } : KIND_LOOK[quest.kind];
  const Icon = QUEST_ICONS[quest.icon];
  return (
    <span className="hubQuestIcon" aria-hidden="true" style={{ width: size, height: size, background: `linear-gradient(160deg,${from},${to})` }}>
      <Icon size={size * 0.5} strokeWidth={2.4} />
      {done ? <span className="hubQuestTick"><Check size={11} strokeWidth={4} /></span> : null}
    </span>
  );
}

/** "Badge: Explorer. 9 more quests to Bronze." */
export function badgeLine(realm: QuestRealm, total: number) {
  const { stage, next, toNext } = badgeStage(total);
  const name = REALM_BADGES[realm].name;
  if (!stage) return `Finish one quest to win the ${name} badge!`;
  return next ? `${name} badge: ${stage}. ${toNext} more ${toNext === 1 ? "quest" : "quests"} to ${next.name}.` : `${name} badge: ${stage}! The highest stage.`;
}

/** One realm quest a day in each realm (Sean, 2 Jan 2027): the words the panel and cards use. */
const LOCKED_LINE = "Finish a lesson here to unlock today's realm quest. Pick one of these:";
const PICK_LINE = "Pick one quest for today.";
const DONE_TODAY_LINE = "That's today's realm quest here. New quests at midnight.";

export function realmSectionSpoken(realm: QuestRealm, entry: RealmQuestRealm, found: number) {
  const name = REALM_BADGES[realm].name;
  const quests = realmQuestsFor(realm);
  if (!entry.unlocked) {
    return `${name} quests. ${LOCKED_LINE} ${quests.map((q) => `${q.title}: ${q.line}.`).join(" ")} ${REALM_QUEST_XP} X P. ${badgeLine(realm, entry.total)}`;
  }
  if (entry.claimedToday) {
    const done = entry.quests.find((row) => row.done);
    const def = done ? realmQuestDef(realm, done.id) : undefined;
    return `${name} quests. ${def?.rowTitle ?? def?.title ?? "Today's quest"}: done! ${DONE_TODAY_LINE} ${badgeLine(realm, entry.total)}`;
  }
  return `${name} quests. ${PICK_LINE} ${entry.quests.map((row) => {
    const def = realmQuestDef(realm, row.id);
    const progress = def?.count && found > 0 ? ` ${found} of ${def.count} ${def.unit} found.` : "";
    return `${def?.rowTitle ?? def?.title}. ${REALM_QUEST_XP} X P.${progress}`;
  }).join(" ")} ${badgeLine(realm, entry.total)}`;
}

/** The realm's part of the quest panel: locked (what finishing a lesson opens), today's three to pick one from,
 *  or today's done quest with the other two waiting for tomorrow. */
export function RealmQuestSection({ realm, entry, day, onStart }: { realm: QuestRealm; entry: RealmQuestRealm; day: string; onStart: (quest: RealmQuestDef) => void }) {
  const hunt = useHunt();
  const active = useActiveRealmQuest();
  const quests = realmQuestsFor(realm);
  const found = huntFoundIn(hunt, realm, day);
  if (!entry.unlocked) {
    const spoken = `${LOCKED_LINE} ${quests.map((q) => `${q.title}: ${q.line}.`).join(" ")} ${REALM_QUEST_XP} X P. ${entry.total ? badgeLine(realm, entry.total) : "The first one wins the badge."}`;
    return (
      <div className="rqLocked">
        <div className="rqLockedHead">
          <span className="rqLockIcon" aria-hidden="true"><Lock size={18} strokeWidth={2.6} /></span>
          <strong>Finish a lesson here to unlock today&apos;s realm quest (pick 1 of {quests.length})</strong>
          <ReadAloudBtn text={spoken} />
        </div>
        <ul className="rqPreview">
          {quests.map((quest) => (
            <li key={quest.id}><QuestIcon realm={realm} quest={quest} size={28} /><span><b>{quest.title}:</b> {quest.line}</span></li>
          ))}
        </ul>
        <div className="rqChips"><span>+{REALM_QUEST_XP} XP</span><span>{entry.total ? `Badge: ${badgeStage(entry.total).stage}` : "First one wins the badge"}</span></div>
      </div>
    );
  }
  return (
    <ul className="hubQuestsList">
      <li className="rqPickNote">{entry.claimedToday ? DONE_TODAY_LINE : PICK_LINE}</li>
      {entry.quests.map((row) => {
        const def = realmQuestDef(realm, row.id);
        if (!def) return null;
        // Once today's quest here is done, the other two wait for tomorrow.
        if (entry.claimedToday && !row.done) {
          return (
            <li key={row.id}>
              <div className="hubQuestRow" data-waiting>
                <QuestIcon realm={realm} quest={def} />
                <span className="hubQuestText">
                  <span className="hubQuestTitle">{def.rowTitle ?? def.title}</span>
                  <span className="hubQuestNote rqNote">Back tomorrow</span>
                </span>
                <Lock size={15} aria-hidden="true" className="rqWaitLock" />
              </div>
            </li>
          );
        }
        const playing = active?.realm === realm && active.quest === row.id;
        const count = def.count ?? 0, hunting = count > 0 && !row.done && found > 0;
        const body = (
          <>
            <QuestIcon realm={realm} quest={def} done={row.done} />
            <span className="hubQuestText">
              <span className="hubQuestTitle">{def.rowTitle ?? def.title}</span>
              {row.done ? <span className="hubQuestNote">Done!</span> : hunting ? (
                <span className="hubQuestProgress">
                  <span className="hubQuestBar"><span style={{ width: `${(found / count) * 100}%` }} /></span>
                  <span>{found}/{count}</span>
                </span>
              ) : <span className="hubQuestNote rqNote">{playing ? "Playing now" : "Not started"}</span>}
            </span>
            <span className="hubQuestXp">{row.done ? <Check size={13} strokeWidth={3.5} aria-hidden="true" /> : null}+{REALM_QUEST_XP} XP</span>
            {row.done ? null : <ChevronRight className="hubQuestGo" size={18} aria-hidden="true" />}
          </>
        );
        return (
          <li key={row.id}>
            {row.done ? <div className="hubQuestRow" data-done>{body}</div> : (
              <button type="button" className="hubQuestRow" onClick={() => onStart(def)} aria-label={`${def.rowTitle ?? def.title}, ${REALM_QUEST_XP} XP. ${playing ? "Playing now." : "Start."}`}>{body}</button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** The badge strip under a realm's quests, with the way to the badge wall. */
export function RealmBadgeStrip({ realm, total }: { realm: QuestRealm; total: number }) {
  const line = badgeLine(realm, total);
  return (
    <div className="rqBadgeStrip">
      <RealmBadge realm={realm} total={total} size={36} />
      <span className="rqBadgeText">{line}</span>
      <button type="button" className="rqBadgesBtn" onClick={openBadgeWall}><Medal size={15} aria-hidden="true" />Badges</button>
      <ReadAloudBtn text={`${line} My badges button.`} />
    </div>
  );
}

function overviewStatus(state: RealmQuestState, realm: QuestRealm) {
  const entry = state.realms[realm];
  if (realmQuestsComingSoon(entry)) return { text: "Coming soon", spoken: "Coming soon" };
  if (!entry.unlocked) return { text: "Locked · do a lesson", spoken: "Locked. Do a lesson there to unlock." };
  return entry.claimedToday ? { text: "Done today ✓", spoken: "Today's quest done" } : { text: "Pick 1 quest", spoken: "Open. Pick one quest" };
}

/** The hub's look at all six realms: each realm's quests today; tapping one goes there. */
export function RealmQuestsOverview({ state, onGoRealm }: { state: RealmQuestState; onGoRealm?: (realm: QuestRealm) => void }) {
  const spoken = `Realm quests. Do a lesson in a realm to unlock its quest for today: pick one of 3. ${QUEST_REALMS.map((realm) => `${REALM_BADGES[realm].name}: ${overviewStatus(state, realm).spoken}.`).join(" ")} You have ${badgeCount(state)} of 6 realm badges.`;
  return (
    <div className="rqOverview">
      <div className="rqOverviewHead"><span>Do a lesson in a realm to unlock its quest for today (pick 1 of 3).</span><ReadAloudBtn text={spoken} /></div>
      <ul className="rqOverviewList">
        {QUEST_REALMS.map((realm) => {
          const entry = state.realms[realm], soon = realmQuestsComingSoon(entry), status = overviewStatus(state, realm);
          const go = !soon && onGoRealm ? () => onGoRealm(realm) : undefined;
          const body = (
            <>
              <RealmBadge realm={realm} total={entry.total} size={30} comingSoon={soon} />
              <span className="rqOverviewName" style={{ color: REALM_BADGES[realm].colour }}>{REALM_BADGES[realm].name}</span>
              <span className="rqOverviewStatus" data-soon={soon || undefined}>{!soon && !entry.unlocked ? <Lock size={12} aria-hidden="true" /> : null}{status.text}</span>
              {go ? <ChevronRight size={16} aria-hidden="true" className="hubQuestGo" /> : null}
            </>
          );
          return <li key={realm}>{go ? <button type="button" className="rqOverviewRow" onClick={go} aria-label={`${REALM_BADGES[realm].name}, ${status.spoken}. Go there.`}>{body}</button> : <div className="rqOverviewRow">{body}</div>}</li>;
        })}
      </ul>
      <button type="button" className="rqBadgesBtn rqBadgesWide" onClick={openBadgeWall}><Medal size={15} aria-hidden="true" />My badges · {badgeCount(state)} of 6</button>
    </div>
  );
}

/** Styles for the panel parts above; rendered once inside the quest panel. */
export const REALM_QUEST_PANEL_CSS = `
  .rqLocked{display:flex;flex-direction:column;gap:8px;padding:10px;border-radius:15px;border:1px solid color-mix(in srgb,var(--rq-colour) 45%,transparent);background:linear-gradient(180deg,color-mix(in srgb,var(--rq-colour) 12%,transparent),rgba(255,255,255,.03))}
  .rqLockedHead{display:flex;align-items:center;gap:10px}
  .rqLockedHead strong{flex:1;font-size:14.5px;font-weight:800;line-height:1.25}
  .rqLockIcon{width:38px;height:38px;flex:none;display:grid;place-items:center;border-radius:12px;color:var(--rq-colour);border:1.5px solid var(--rq-colour);background:rgba(0,0,0,.25)}
  .rqPreview{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:5px}
  .rqPreview li{display:flex;align-items:center;gap:9px;padding:5px 8px;border-radius:11px;background:rgba(0,0,0,.22);font-size:13px;line-height:1.25;color:rgba(255,255,255,.86)}
  .rqPreview li .hubQuestIcon{opacity:.7}
  .rqPreview b{color:#fff}
  .rqChips{display:flex;flex-wrap:wrap;gap:6px}
  .rqChips span{padding:4px 10px;border-radius:99px;font:900 11px ${HEADING};letter-spacing:.04em;color:${LILAC};background:rgba(201,77,242,.16);border:1px solid rgba(233,184,250,.3)}
  .rqNote{color:rgba(255,255,255,.6)!important}
  .rqPickNote{padding:0 4px;font-size:12.5px;font-weight:700;color:${LILAC}}
  .hubQuestRow[data-waiting]{opacity:.6}
  .rqWaitLock{flex:none;color:rgba(255,255,255,.6)}
  .rqBadgeStrip{display:flex;align-items:center;gap:9px;padding:8px 9px;border-radius:15px;border:1px solid color-mix(in srgb,var(--rq-colour) 40%,transparent);background:rgba(0,0,0,.22)}
  .rqBadgeText{flex:1;min-width:0;font-size:12px;font-weight:700;line-height:1.25}
  .rqBadgesBtn,.hubQuests .rqBadgesBtn{display:inline-flex;align-items:center;justify-content:center;gap:5px;min-height:44px;padding:0 11px;border-radius:12px;border:1px solid rgba(255,207,74,.55);background:rgba(255,207,74,.12);color:${GOLD};font:900 12px ${HEADING};letter-spacing:.05em;text-transform:uppercase;cursor:pointer;white-space:nowrap}
  .rqBadgesWide{width:100%}
  .rqFoldRow,.hubQuests .rqFoldRow{width:100%;min-height:48px;display:flex;align-items:center;gap:8px;padding:0 12px;border-radius:14px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.05);color:#fff;cursor:pointer;font:900 13px ${HEADING};letter-spacing:.06em;text-transform:uppercase}
  .rqFoldRow>span:first-of-type{flex:1;text-align:left}
  .rqFoldRow small{padding:2px 8px;border-radius:99px;font:900 11px ${HEADING};color:#3a2600;background:linear-gradient(180deg,#ffe58a,${GOLD})}
  .rqSoon{display:flex;align-items:center;gap:9px;padding:9px 10px;border-radius:14px;border:1px dashed rgba(233,184,250,.35);color:${LILAC};font-size:13px;font-weight:700}
  .rqSoon>span{flex:1}
  .rqOverview{display:flex;flex-direction:column;gap:7px}
  .rqOverviewHead{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700;color:${LILAC}}
  .rqOverviewHead>span{flex:1}
  .rqOverviewList{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:5px}
  .rqOverviewRow{width:100%;min-height:46px;box-sizing:border-box;display:flex;align-items:center;gap:9px;padding:5px 9px;border-radius:13px;border:1px solid rgba(255,255,255,.09);background:rgba(255,255,255,.05);color:#fff;font:inherit;text-align:left}
  button.rqOverviewRow{cursor:pointer}
  button.rqOverviewRow:hover{border-color:rgba(233,184,250,.5)}
  .rqOverviewName{flex:1;min-width:0;font:900 13px ${HEADING};letter-spacing:.04em;text-transform:uppercase}
  .rqOverviewStatus{display:inline-flex;align-items:center;gap:4px;font-size:12.5px;font-weight:800;color:#fff}
  .rqOverviewStatus[data-soon]{color:rgba(255,255,255,.5)}
`;

/* ───────────── Cards over the world ───────────── */

function UnlockedCard({ realm, entry, onClose }: { realm: QuestRealm; entry: RealmQuestRealm; onClose: () => void }) {
  const name = REALM_BADGES[realm].name;
  const quests = realmQuestsFor(realm);
  const line = entry.total ? `Pick one for today: +${REALM_QUEST_XP} XP, and it grows your ${name} badge.` : `Pick one for today: +${REALM_QUEST_XP} XP, and it wins the ${name} badge!`;
  const start = (quest: RealmQuestDef) => { onClose(); startRealmQuest(realm, quest.id); };
  return (
    <div role="dialog" aria-modal="true" aria-label="Realm quest unlocked" className="fixed inset-0 z-[2147482980]">
      <FinishCard tone="best" accent={realm} speech={`${name}. Realm quest unlocked! ${line.replace(/XP/g, "X P")} ${quests.map((q) => `${q.title}. ${q.line}.`).join(" ")}`}>
        <RealmBadge realm={realm} total={entry.total} size={84} />
        <FinishKicker>{name}</FinishKicker>
        <FinishTitle size="md">REALM QUEST UNLOCKED!</FinishTitle>
        <p className="flex items-center gap-2 text-base font-bold text-white/90">{line}<ReadAloudBtn text={line.replace(/XP/g, "X P")} /></p>
        <ul className="flex w-full flex-col gap-2 text-left">
          {quests.map((quest) => (
            <li key={quest.id} className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/[.07] p-2.5">
              <QuestIcon realm={realm} quest={quest} size={44} />
              <span className="min-w-0 flex-1">
                <span className="block font-[family-name:var(--font-display)] text-[15px] font-black uppercase tracking-wide text-white">{quest.title}</span>
                <span className="block text-sm font-semibold leading-snug text-white/80">{quest.line}</span>
              </span>
              <ReadAloudBtn text={`${quest.title}. ${quest.line}`} />
              <button type="button" onClick={() => start(quest)} className="flex min-h-[48px] items-center gap-1.5 rounded-xl px-4 font-[family-name:var(--font-display)] text-sm font-black uppercase tracking-wide text-[#062c28]" style={{ background: `linear-gradient(180deg,color-mix(in srgb, ${REALM_BADGES[realm].colour} 50%, white),${REALM_BADGES[realm].colour})`, boxShadow: "0 3px 0 rgba(0,0,0,.3)" }}>
                <Play size={14} fill="currentColor" aria-hidden="true" />Start
              </button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={onClose} className="min-h-[52px] rounded-2xl border border-white/25 bg-white/10 px-8 font-[family-name:var(--font-display)] text-base font-black uppercase tracking-wider text-white">Later</button>
      </FinishCard>
    </div>
  );
}

function BadgeRow({ state }: { state: RealmQuestState }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-1.5">
      {QUEST_REALMS.map((realm) => <RealmBadge key={realm} realm={realm} total={state.realms[realm].total} size={30} comingSoon={realmQuestsComingSoon(state.realms[realm])} />)}
      <span className="ml-2 text-sm font-extrabold text-white/85">{badgeCount(state)} of 6 realm badges</span>
    </div>
  );
}

function CompleteCard({ state, onBadges, onClose }: { state: RealmQuestState; onBadges: () => void; onClose: () => void }) {
  const award = useRealmQuestAward();
  if (!award) return null;
  const name = REALM_BADGES[award.realm].name;
  const def = realmQuestDef(award.realm, award.quest);
  const reached = award.xp > 0 ? stageReached(award.total) : null;
  const message = reached === "Explorer"
    ? `You earned the ${name} badge! It is on your badge wall. Do more quests to make it grow.`
    : reached ? `Your ${name} badge grew to ${reached}!` : badgeLine(award.realm, award.total);
  const spoken = `${def?.title ?? "Realm quest"}. Quest complete! ${award.xp ? `You earned ${award.xp} X P.` : "Already done today."} ${message} ${DONE_TODAY_LINE}`;
  return (
    <div role="dialog" aria-modal="true" aria-label="Quest complete" className="fixed inset-0 z-[2147482980]">
      <FinishCard tone="best" accent={award.realm} speech={spoken}>
        <RealmBadge realm={award.realm} total={award.total} size={reached ? 120 : 92} />
        <FinishKicker>{def?.title ?? "Realm quest"}</FinishKicker>
        <FinishTitle size="md">QUEST COMPLETE!</FinishTitle>
        {award.xp ? <FinishReward amount={award.xp} size="lg" delay={0.4} /> : <p className="font-bold text-white/80">Already done today</p>}
        <p className="flex items-center gap-3 rounded-2xl bg-black/25 px-4 py-3 text-left text-base font-bold text-white">{message}<ReadAloudBtn text={message} /></p>
        <p className="text-sm font-semibold text-white/75">{DONE_TODAY_LINE}</p>
        <BadgeRow state={state} />
        <FinishActions
          delay={0.7}
          primary={{ label: "Keep exploring", onClick: onClose }}
          secondary={[{ label: "See my badges", icon: Medal, onClick: () => { onClose(); onBadges(); } }]}
        />
      </FinishCard>
    </div>
  );
}

function RealmMasterCard({ onClose }: { onClose: () => void }) {
  const line = "You earned a badge in all 6 realms. You are a Realm Master!";
  return (
    <div role="dialog" aria-modal="true" aria-label="Realm Master" className="fixed inset-0 z-[2147482980]">
      <FinishCard tone="best" accent={null} speech={`Realm Master! ${line} You earned ${REALM_MASTER_XP} X P.`}>
        <Crown size={96} strokeWidth={1.6} color={GOLD} fill="rgba(255,207,74,.25)" aria-hidden="true" />
        <FinishKicker>All 6 realm badges</FinishKicker>
        <FinishTitle size="lg">REALM MASTER!</FinishTitle>
        <FinishReward amount={REALM_MASTER_XP} size="lg" delay={0.5} />
        <p className="flex items-center gap-3 text-lg font-bold text-white">{line}<ReadAloudBtn text={line} /></p>
        <FinishActions delay={0.8} primary={{ label: "Keep exploring", onClick: onClose }} secondary={[{ label: "See my badges", icon: Medal, onClick: () => { onClose(); openBadgeWall(); } }]} />
      </FinishCard>
    </div>
  );
}

/** The badge wall: all six realm badges, each one's stage and the way to the next, and the Realm Master line. */
export function BadgeWall({ state, onClose }: { state: RealmQuestState; onClose: () => void }) {
  const count = badgeCount(state);
  const lineFor = (realm: QuestRealm) => {
    const total = state.realms[realm].total, { stage, next, toNext } = badgeStage(total);
    if (realmQuestsComingSoon(state.realms[realm]) && !stage) return "Realm quests coming soon";
    if (!stage) return `Finish one ${REALM_BADGES[realm].name} quest`;
    return next ? `${stage} · ${toNext} more to ${next.name}` : `${stage} · the highest stage!`;
  };
  const master = state.realmMaster ? "You are a Realm Master!" : "Collect all 6 to become Realm Master";
  const spoken = `My realm badges. ${count} of 6 collected. Finish one realm quest to earn its badge. ${QUEST_REALMS.map((realm) => `${REALM_BADGES[realm].name}: ${lineFor(realm)}.`).join(" ")} ${master}.`;
  return (
    <div role="dialog" aria-modal="true" aria-label="My realm badges" className="rqWallBack" onClick={onClose}>
      <section className="rqWall" onClick={(event) => event.stopPropagation()}>
        <header className="rqWallHead">
          <span className="rqWallEmblem" aria-hidden="true"><Medal size={24} strokeWidth={2.4} /></span>
          <span className="rqWallTitle"><strong>MY REALM BADGES</strong><small>Your badge wall · {count} of 6 collected · Finish one realm quest to earn its badge</small></span>
          <ReadAloudBtn text={spoken} size="md" />
          <button type="button" className="rqWallClose" onClick={onClose} aria-label="Close my badges"><X size={22} /></button>
        </header>
        <ul className="rqWallGrid">
          {QUEST_REALMS.map((realm) => {
            const total = state.realms[realm].total, colour = REALM_BADGES[realm].colour, { stage, next } = badgeStage(total);
            return (
              <li key={realm}>
                <RealmBadge realm={realm} total={total} size={112} comingSoon={realmQuestsComingSoon(state.realms[realm]) && !stage} />
                <span className="rqWallPlate">
                  <b style={{ color: colour }}>{REALM_BADGES[realm].name}</b>
                  <ReadAloudBtn text={`${REALM_BADGES[realm].name}. ${lineFor(realm)}.`} />
                </span>
                <span className="rqWallLine">{lineFor(realm)}</span>
                {stage && next ? <span className="rqWallBar" aria-hidden="true"><i style={{ width: `${Math.min(100, (total / next.at) * 100)}%`, background: colour }} /></span> : null}
              </li>
            );
          })}
        </ul>
        <footer className="rqWallMaster" data-master={state.realmMaster || undefined}>
          <Crown size={34} color={GOLD} aria-hidden="true" />
          <span><strong>{state.realmMaster ? "REALM MASTER!" : "COLLECT ALL 6 TO BECOME REALM MASTER"}</strong><small>{state.realmMaster ? "You have a badge in every realm." : `+${REALM_MASTER_XP} XP and a big celebration`}</small></span>
          <span className="rqWallPips" aria-hidden="true">{QUEST_REALMS.map((realm) => <i key={realm} style={{ background: state.realms[realm].total > 0 ? REALM_BADGES[realm].colour : `${REALM_BADGES[realm].colour}40` }} />)}</span>
          <ReadAloudBtn text={state.realmMaster ? "Realm Master! You have a badge in every realm." : `Collect all 6 to become Realm Master. ${REALM_MASTER_XP} X P and a big celebration. You have ${count}.`} />
        </footer>
      </section>
      <style>{`
        .rqWallBack{position:fixed;inset:0;z-index:2147482985;display:grid;place-items:center;padding:16px;background:rgba(8,4,20,.62);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);font-family:var(--font-sans),Barlow,sans-serif;color:#fff}
        .rqWall{width:min(940px,100%);max-height:calc(100dvh - 32px);overflow-y:auto;box-sizing:border-box;border-radius:26px;border:2px solid rgba(255,207,74,.65);
          background:linear-gradient(180deg,rgba(64,34,108,.97),rgba(30,16,56,.98));box-shadow:0 30px 80px rgba(0,0,0,.6),inset 0 1px 0 rgba(255,255,255,.15)}
        .rqWallHead{display:flex;align-items:center;gap:12px;padding:16px 18px;border-bottom:1px solid rgba(255,207,74,.3)}
        .rqWallEmblem{width:48px;height:48px;flex:none;display:grid;place-items:center;border-radius:14px;color:#3a2600;background:linear-gradient(160deg,#ffe58a,${GOLD} 55%,#f29d1f);box-shadow:0 3px 0 #a8620b}
        .rqWallTitle{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
        .rqWallTitle strong{font:900 22px ${HEADING};letter-spacing:.06em}
        .rqWallTitle small{font-size:13px;font-weight:700;color:${LILAC}}
        .rqWallClose{width:48px;height:48px;flex:none;display:grid;place-items:center;border:0;border-radius:14px;background:rgba(255,255,255,.1);color:#fff;cursor:pointer}
        .rqWallGrid{list-style:none;margin:0;padding:18px 18px 8px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px 12px;
          background:repeating-linear-gradient(180deg,rgba(120,72,40,.18) 0 2px,transparent 2px 64px)}
        .rqWallGrid li{display:flex;flex-direction:column;align-items:center;gap:7px;text-align:center}
        .rqWallPlate{display:inline-flex;align-items:center;gap:8px;padding:5px 6px 5px 12px;border-radius:12px;background:rgba(20,10,8,.62);border:1px solid rgba(255,255,255,.12)}
        .rqWallPlate b{font:900 13px ${HEADING};letter-spacing:.06em;text-transform:uppercase}
        .rqWallLine{font-size:13px;font-weight:700;color:rgba(255,255,255,.85)}
        .rqWallBar{width:120px;height:6px;border-radius:99px;background:rgba(255,255,255,.14);overflow:hidden}
        .rqWallBar i{display:block;height:100%;border-radius:99px}
        .rqWallMaster{display:flex;align-items:center;gap:12px;margin:8px 18px 18px;padding:12px 14px;border-radius:18px;border:1.5px dashed rgba(255,207,74,.55);background:rgba(255,207,74,.07)}
        .rqWallMaster[data-master]{border-style:solid;background:linear-gradient(90deg,rgba(255,207,74,.25),rgba(255,157,46,.1))}
        .rqWallMaster>span:nth-of-type(1){flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
        .rqWallMaster strong{font:900 14px ${HEADING};letter-spacing:.06em;color:${GOLD}}
        .rqWallMaster small{font-size:12.5px;font-weight:700;color:rgba(255,255,255,.78)}
        .rqWallPips{display:flex;gap:5px}
        .rqWallPips i{width:26px;height:9px;border-radius:99px}
        @media (max-width:700px){.rqWallGrid{grid-template-columns:repeat(2,minmax(0,1fr))}.rqWallPips{display:none}}
      `}</style>
    </div>
  );
}

/**
 * Everything realm quests open over a world: the badge wall, a quest's celebration (then Realm Master), and in a
 * realm with quests the "realm quest unlocked" card, once a day after the lesson that opened them.
 * `hold` keeps the unlocked card back while the realm's arrival flyover plays.
 */
export function RealmQuestOverlays({ realm, hold = false }: { realm?: QuestRealm | null; hold?: boolean }) {
  const state = useRealmQuests();
  const award = useRealmQuestAward();
  const active = useActiveRealmQuest();
  const wallOpen = useBadgeWallOpen();
  const [master, setMaster] = useState(false);
  const [closedDay, setClosedDay] = useState<string | null>(null);
  if (!state) return null;
  if (wallOpen) return <BadgeWall state={state} onClose={closeBadgeWall} />;
  if (master) return <RealmMasterCard onClose={() => setMaster(false)} />;
  if (award) {
    const finish = () => { if (award.realmMaster) setMaster(true); dismissRealmQuestAward(); };
    return <CompleteCard state={state} onClose={finish} onBadges={openBadgeWall} />;
  }
  const entry = realm ? state.realms[realm] : null;
  if (realm && entry && !hold && !active && entry.unlocked && entry.quests.length && !entry.claimedToday && closedDay !== state.day && !unlockedCardSeen(realm, state.day)) {
    return <UnlockedCard realm={realm} entry={entry} onClose={() => { markUnlockedCardSeen(realm, state.day); setClosedDay(state.day); }} />;
  }
  return null;
}

/** "My badges" for places outside the worlds' HUD (the treehouse): the button and the wall it opens. Hidden until
 *  realm quests are available. */
export function BadgeWallLauncher({ className }: { className: string }) {
  const state = useRealmQuests();
  const wallOpen = useBadgeWallOpen();
  if (!state) return null;
  return (
    <>
      <button type="button" onClick={openBadgeWall} className={className}><Medal size={16} aria-hidden="true" />My badges</button>
      {wallOpen ? <BadgeWall state={state} onClose={closeBadgeWall} /> : null}
    </>
  );
}
