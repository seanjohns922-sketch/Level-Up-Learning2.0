import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const economy = read("lib/economy.ts");
const gems = read("lib/gems.ts");
const vault = read("app/gem-vault/page.tsx");
// The classic 2D home (app/home-base) was retired on 23 Nov; /home-base now redirects to the treehouse.
const home = read("components/world3d/treehouse/TreehouseInterior.tsx");
const nextConfig = read("next.config.ts");
const legends = read("components/home/HallOfLegendsWidget.tsx");
const legendsHall = read("app/legends/page.tsx");
const demoMode = read("lib/demo-mode.ts");

const checks = [
  ["Demo owns every world object and build kit; only premium upgrade steps stay purchasable", economy.includes("function demoKeepsToBuy(item: EconomyItem)") && economy.includes("premiumHomeLevel === \"number\"") && economy.includes("DEMO_PURCHASED_STORAGE_KEY")],
  ["Demo purchases persist locally", economy.includes("purchased.add(itemKey)") && economy.includes("writeDemoPurchasedKeys(purchased)")],
  ["Demo placed world rewards persist by slot", economy.includes("equipped[slot] = itemKey") && economy.includes("(item.metadata as { slot?: string })?.slot")],
  ["Demo economy has a showcase wallet", economy.includes("xp_balance: 999999")],
  ["Demo gem vault marks every active definition owned", gems.includes("owned: activeDefinitions.map")],
  ["Demo gem progress is complete", gems.includes("Number(definition.target ?? 1)")],
  ["Demo gem selection stays local", gems.includes("DEMO_FAVOURITE_GEM_STORAGE_KEY")],
  ["Gem Vault uses the demo-aware vault reader", vault.includes("fetchGemVault(studentId)")],
  ["My Home (the treehouse) loads the demo gem showcase", home.includes('preview || !studentId ? fetchGemVault(studentId ?? "demo-preview")') && nextConfig.includes('"/home-base": "/world/treehouse"')],
  ["My Home unlocks every implemented legend in demo", legends.includes("new Set(getAllLegends().map((legend) => legend.id))")],
  ["Pattern Peaks and Statistica realm cards are live", legendsHall.includes('id: "pattern-peaks"') && legendsHall.includes('id: "statistica"') && (legendsHall.match(/status: "open"/g) ?? []).length >= 5],
  ["Legends page honours teacher preview through the student-scoped shared hook", legendsHall.includes("const demoPreview = useDemoPreviewMode()") && demoMode.includes('get("teacher_preview") === "1"') && demoMode.includes("!activeStudent || activeStudent === DEMO_PREVIEW_SCOPE")],
  ["Opening a collection preserves teacher preview context", legendsHall.includes('`${realm.route}?teacher_preview=1`')],
  ["Demo opens every live Legends collection card", legendsHall.includes("demoPreview && realm.route") && legendsHall.includes('status: "open" as const')],
  // Chronorok's 7 cards (4 Dec) sit outside getAllLegends, so the Hall adds them to the total.
  ["Demo Hall total counts implemented legend cards", legendsHall.includes("const totalLegends = getAllLegends().length + 7;") && (legendsHall.match(/totalLegends: 7,/g) ?? []).length >= 1],
];

console.log("\nDemo Reward Showcase Audit");
console.log("=".repeat(64));
let passed = 0;
for (const [label, ok] of checks) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}`);
  if (ok) passed += 1;
}
console.log("=".repeat(64));
console.log(`${passed}/${checks.length} checks passed.`);
if (passed !== checks.length) process.exit(1);
