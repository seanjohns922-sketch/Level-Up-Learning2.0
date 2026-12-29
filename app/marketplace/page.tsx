"use client";
import { useConfirmedEconomy } from "@/lib/use-confirmed-economy";

import RealmItemFilter from "@/components/economy/RealmItemFilter";
import { matchesItemRealm, type ItemRealmFilter } from "@/lib/marketplace-realm-filter";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as Icons from "lucide-react";
import { centralWorldCategory, ownedWorldUse, marketplaceDepartment, worldCategoryLabel, marketplaceCategory, MARKETPLACE_CATEGORIES, type MarketplaceDepartment } from "@/lib/marketplace-categories";
import EconomyHeader from "@/components/economy/EconomyHeader";
import TreehouseBackLink from "@/components/world3d/treehouse/TreehouseBackLink";
import MarketplaceItemImage from "@/components/economy/MarketplaceItemImage";
import { AVATAR_LAYER_SLOTS, balanceChange, economyErrorMessage, equipEconomyItem, fetchDemoEconomy, fetchStudentEconomy, getExplorerRank, mergeAvatarOutfit, purchaseEconomyItem, RARITY_STYLES, type EconomyItem, type EconomyState } from "@/lib/economy";
import { isMarketplaceItemAvailable, isMarketplaceItemListed } from "@/lib/marketplace-visuals";
import { DEMO_PREVIEW_SCOPE, useDemoPreviewMode } from "@/lib/demo-mode";
import { getActiveStudentProfile } from "@/lib/studentIdentity";
import { persistCanonicalAvatarAppearance } from "@/lib/avatar-appearance";
import {
  CENTRAL_WORLD_SHOP_ROWS,
  mergeCentralWorldCatalogue,
} from "@/lib/world3d/central-world-customisation-catalog";

export default function MarketplacePage() {
  const router = useRouter();
  const student = useMemo(() => getActiveStudentProfile(), []);
  const preview = useDemoPreviewMode() || student?.studentId === DEMO_PREVIEW_SCOPE;
  const studentId = student?.studentId ?? (preview ? "demo-preview" : null);
  const confirmed = useConfirmedEconomy(preview ? null : studentId);
  const [realmFilter, setRealmFilter] = useState<ItemRealmFilter>("all");
  const [loaded, setState] = useState<EconomyState | null>(null);
  const state = useMemo(() => confirmed ? mergeCentralWorldCatalogue(confirmed) : loaded, [confirmed, loaded]);
  const [department, setDepartment] = useState<MarketplaceDepartment>("world");
  const [category, setCategory] = useState("all");
  const [selection, setSelected] = useState<EconomyItem | null>(null);
  // Resolve against the refreshed catalogue so the action and shelf agree.
  const selected = state?.items.find(item => item.item_key === selection?.item_key) ?? null;
  const [brokenArtworkIds, setBrokenArtworkIds] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [outfitDestination, setOutfitDestination] = useState<string | null>(null);
  const sessionMessage = studentId ? null : "Log in as a student to open the Marketplace.";

  useEffect(() => {
    if (!studentId) return;
    const request = preview
      ? fetchDemoEconomy(CENTRAL_WORLD_SHOP_ROWS)
      : fetchStudentEconomy(studentId);
    request.then((next) => {
      next = mergeCentralWorldCatalogue(next);
      setState(next);
      persistCanonicalAvatarAppearance(studentId, next);
      setSelected(next.items.find((item) => isMarketplaceItemListed(item) && centralWorldCategory(item) === "buildings") ?? next.items.find((item) => isMarketplaceItemListed(item)) ?? null);
    }).catch((error) => setMessage(economyErrorMessage(error)));
  }, [preview, studentId]);

  const owned = useMemo(() => new Set(state?.inventory.map((entry) => entry.item_key) ?? []), [state?.inventory]);
  const equipped = useMemo(() => new Set(Object.values(state?.equipped ?? {})), [state?.equipped]);
  // In each shelf, items show in their sort order, so the newest premium pieces lead.
  const items = useMemo(() => (state?.items ?? []).filter((item) => isMarketplaceItemListed(item) && matchesItemRealm(item, realmFilter) && marketplaceDepartment(item) === department && (category === "all" || marketplaceCategory(item) === category)).sort((a, b) => a.sort_order - b.sort_order), [category, department, realmFilter, state?.items]);
  useEffect(() => {
    if (!items.some((item) => item.item_key === selected?.item_key)) setSelected(items[0] ?? null);
  }, [items, selected?.item_key]);
  const selectedOwned = selected ? owned.has(selected.item_key) : false;
  const selectedEquipped = selected ? equipped.has(selected.item_key) : false;
  const selectedIsWorldReward = selected ? centralWorldCategory(selected) !== null : false;
  const selectedWorldUse = selected && selectedOwned ? ownedWorldUse(selected) : null;
  const selectedUnavailable = selected
    ? !isMarketplaceItemAvailable(selected) || brokenArtworkIds.has(selected.item_key)
    : true;
  const currentAvatarOutfit = state ? mergeAvatarOutfit(state) : {};
  // Preview an avatar item layered over the student's current look. Other
  // categories use the same current look for their contextual preview.
  const previewOutfit = selected?.category === "avatar" && state
    ? mergeAvatarOutfit({ ...state, equipped: { ...state.equipped,
        [String(selected.metadata?.slot ?? "avatar")]: selected.item_key,
      } })
    : currentAvatarOutfit;

  async function act() {
    if (!studentId || !selected || busy || selectedUnavailable) return;
    setBusy(true); setMessage(null); setOutfitDestination(null);
    try {
      if (selectedWorldUse) {
        const query = [preview ? "teacher_preview=1" : null, selectedWorldUse.kind === "place" ? `build=${encodeURIComponent(selected.item_key)}` : null].filter(Boolean).join("&");
        router.push(query ? `/world?${query}` : "/world");
        return;
      }
      const next = selectedOwned
        ? await equipEconomyItem(studentId, selected.item_key, CENTRAL_WORLD_SHOP_ROWS, preview)
        : await purchaseEconomyItem(studentId, selected.item_key, CENTRAL_WORLD_SHOP_ROWS, preview, selected.firstBuild);
      const merged = mergeCentralWorldCatalogue(next);
      setState(merged);
      persistCanonicalAvatarAppearance(studentId, merged);
      const avatarSlot = String(selected.metadata?.slot ?? '');
      const isAvatarLayer = AVATAR_LAYER_SLOTS.some(slot => slot === avatarSlot);
      if (isAvatarLayer) setOutfitDestination(`/wardrobe#wardrobe-${avatarSlot}`);
      setMessage(selectedOwned ? `${selected.name} is now equipped.` : `${selected.name} added to your ${isAvatarLayer ? 'outfit collection' : 'collection'}.` + balanceChange(state?.wallet.xp_balance, merged));
    } catch (error) { setMessage(economyErrorMessage(error)); }
    finally { setBusy(false); }
  }

  return (
    <main className="min-h-screen bg-[#f5f3ed] text-slate-900">
      <EconomyHeader xp={state?.wallet.xp_balance} essence={state?.wallet.essence} rankLevel={getExplorerRank(state?.wallet.xp_earned ?? 0).level} />
      <div className="mx-auto max-w-[1600px] px-4 py-6 md:px-6">
        <TreehouseBackLink tone="light" />
        <header className="mb-7">
          <p className="text-xs font-black uppercase tracking-[0.22em] text-[#6c765f]">Made possible by your learning</p>
          <h1 className="mt-2 text-4xl font-black tracking-tight md:text-5xl">Make it yours.</h1>
          <p className="mt-3 text-sm text-slate-600">Spend your earned XP on a world to build and a look of your own.</p>
          <div className="mt-6 grid max-w-2xl grid-cols-2 gap-3" role="tablist" aria-label="Marketplace departments">
            {(["world","avatar"] as const).map(id=>{const active=department===id;const Icon=id==="world"?Icons.House:Icons.Shirt;return <button key={id} id={`shop-${id}-tab`} role="tab" aria-selected={active} aria-controls="shop-products" tabIndex={active?0:-1} type="button" onKeyDown={event=>{
              if(!["ArrowLeft","ArrowRight","Home","End"].includes(event.key))return;
              event.preventDefault();const next=event.key==="Home"?"world":event.key==="End"?"avatar":department==="world"?"avatar":"world";
              setDepartment(next);setCategory("all");setSelected(null);
              event.currentTarget.parentElement?.querySelector<HTMLButtonElement>(`#shop-${next}-tab`)?.focus();
            }} onClick={()=>{setDepartment(id);setCategory("all");setSelected(null);}} className={`flex items-center gap-3 rounded-2xl border px-4 py-4 text-left transition ${active?"border-[#293f34] bg-[#293f34] text-[#fff8e8] shadow-md":"border-[#d8dbce] bg-white text-[#405144] hover:border-[#84947b]"}`}>
              <Icon className="h-6 w-6 shrink-0"/><span><span className="block text-lg font-black">{id==="world"?"World":"Avatar"}</span><span className={`mt-0.5 block text-xs ${active?"text-[#ced8c7]":"text-slate-500"}`}>{id==="world"?"Buildings, trains & wildlife":"Outfits, companions & effects"}</span></span>
            </button>;})}
          </div>
          <div className="mt-5"><RealmItemFilter value={realmFilter} onChange={setRealmFilter}/></div>
          <div className="mt-5 flex gap-2 overflow-x-auto pb-2" aria-label="Marketplace categories">{MARKETPLACE_CATEGORIES[department].map(item=><button type="button" key={item.id} onClick={()=>setCategory(item.id)} aria-pressed={category===item.id} className={`shrink-0 rounded-full border px-4 py-2 text-xs font-bold ${category===item.id?"border-[#c5a96b] bg-[#f0dfb5] text-[#4b3b1f]":"border-[#d8dbce] bg-white text-slate-600 hover:border-[#84947b]"}`}>{item.label}</button>)}</div>
          {department === "world" && category === "trains" ? <p className="mt-3 text-sm text-slate-600">Build your tracks for free in Edit World → Décor. Unlock a train with XP, then place it on your rails. Carriages shown are included.</p> : null}
        </header>
        {message || sessionMessage ? <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-900" role="status">{message ?? sessionMessage}{outfitDestination ? <Link href={outfitDestination} className="ml-3 underline underline-offset-2">Open Outfit</Link> : null}</div> : null}
        <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
          <section id="shop-products" role="tabpanel" aria-labelledby={`shop-${department}-tab`} className="grid content-start grid-cols-1 gap-4 min-[480px]:grid-cols-2 xl:grid-cols-3" aria-label="Marketplace items">
            {items.map((item) => { const rarity = RARITY_STYLES[item.rarity]; const isOwned = owned.has(item.item_key); const isEquipped = equipped.has(item.item_key); const unavailable = !isMarketplaceItemAvailable(item) || brokenArtworkIds.has(item.item_key); return (
              <button type="button" key={item.item_key} onClick={() => setSelected(item)} className={`min-h-[260px] overflow-hidden rounded-2xl border bg-white p-3 text-left transition hover:-translate-y-0.5 hover:shadow-lg ${selected?.item_key === item.item_key ? "border-[#667d5e] ring-2 ring-[#667d5e]/20" : "border-slate-200"}`}>
                <div className="relative mb-4 flex aspect-[5/4] items-center justify-center overflow-hidden rounded-xl" style={{ background: "#e9e6dc" }}>
                  <MarketplaceItemImage item={item} context="card" onArtworkError={(itemKey) => setBrokenArtworkIds((current) => new Set(current).add(itemKey))} />
                </div>
                <div className="flex items-start justify-between gap-2"><h2 className="text-base font-black leading-tight">{item.name}</h2>{isOwned ? <Icons.Check className="h-4 w-4 shrink-0 text-emerald-600" /> : null}</div>
                <div className="mt-2 flex items-center justify-between gap-2"><span className="rounded px-1.5 py-0.5 text-[10px] font-black uppercase" style={{ color: rarity.color, background: rarity.background }}>{rarity.label}</span><span className={`text-xs font-black ${unavailable ? "text-slate-400" : isEquipped ? "text-emerald-700" : "text-amber-700"}`}>{unavailable ? "Unavailable" : isEquipped ? "Equipped" : isOwned ? "Owned" : `${item.price} XP`}</span></div>
              </button>
            ); })}
            {state && items.length === 0 ? <div className="col-span-full rounded-md border border-dashed border-slate-300 bg-white p-10 text-center text-sm font-bold text-slate-500">No items match this realm and category. Try All realms or another category.</div> : null}
          </section>
          <aside className="h-fit rounded-2xl border border-[#d8dbce] bg-white p-4 shadow-sm lg:sticky lg:top-20">
            {selected ? <>
              <div className="relative flex aspect-[5/4] items-center justify-center overflow-hidden rounded-xl" style={{ background: "#e9e6dc" }}>
                <MarketplaceItemImage key={selected.item_key} item={selected} context="preview" avatarOutfit={previewOutfit} onArtworkError={(itemKey) => setBrokenArtworkIds((current) => new Set(current).add(itemKey))} />
                <span className="absolute left-3 top-3 rounded bg-black/40 px-2 py-1 text-[10px] font-black uppercase text-white">{selectedIsWorldReward ? "World item" : "Try the look"}</span>
              </div>
              <div className="mt-5 flex items-center justify-between gap-3"><p className="text-xs font-black uppercase tracking-[0.16em]" style={{ color: selected.accent }}>{worldCategoryLabel(selected) ?? selected.category.replace("_", " ")}</p><span className="rounded px-2 py-1 text-[10px] font-black uppercase" style={{ color: RARITY_STYLES[selected.rarity].color, background: RARITY_STYLES[selected.rarity].background }}>{RARITY_STYLES[selected.rarity].label}</span></div>
              <h2 className="mt-1 text-2xl font-black">{selected.name}</h2><p className="mt-2 text-sm leading-6 text-slate-600">{selected.description}</p>
              {selected.metadata?.slot === "avatar_outfit" && ["top", "bottom", "footwear"].some(slot => state?.equipped[slot]) ? <p className="mt-2 text-sm text-slate-600">Your separately equipped clothing overrides parts of this outfit. Remove those pieces in the wardrobe to wear the full set.</p> : null}
              {typeof selected.metadata?.gridSize === "string" ? <p className="mt-3 inline-flex items-center gap-2 rounded bg-slate-100 px-2 py-1 text-[11px] font-black uppercase text-slate-600"><Icons.Grid3X3 className="h-3.5 w-3.5" /> {selected.metadata.gridSize}</p> : null}
              {!preview && !selectedOwned && !selectedUnavailable && selected.price != null && state && (
                <p className="mt-3 text-sm font-bold" aria-live="polite">
                  {state.wallet.xp_balance >= selected.price
                    ? `After purchase · ${state.wallet.xp_balance} → ${state.wallet.xp_balance - selected.price} XP`
                    : `Earn ${selected.price - state.wallet.xp_balance} more XP`}
                </p>
              )}
              <button type="button" disabled={busy || selectedUnavailable || (!selectedIsWorldReward && selectedEquipped) || (!selectedOwned && (state?.wallet.xp_balance ?? 0) < (selected.price ?? 0))} onClick={act} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-3 text-sm font-black text-slate-950 hover:bg-amber-300 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500">
                {busy ? "Checking…" : selectedUnavailable ? "Artwork unavailable" : selectedWorldUse ? selectedWorldUse.kind === "place" ? <><Icons.Move3D className="h-4 w-4" /> Place in world</> : selectedWorldUse.label : selectedEquipped ? <><Icons.Check className="h-4 w-4" /> Equipped</> : selectedOwned ? "Equip item" : <><Icons.Zap className="h-4 w-4" /> Buy for {selected.price} XP</>}
              </button>
              {selectedWorldUse?.kind === "go" ? <p className="mt-2 text-sm text-slate-600">{selectedWorldUse.hint}</p> : null}
            </> : <div className="py-16 text-center text-sm font-bold text-slate-500">Select an item to preview it.</div>}
          </aside>
        </div>
      </div>
    </main>
  );
}
