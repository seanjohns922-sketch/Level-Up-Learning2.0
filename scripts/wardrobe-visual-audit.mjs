import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const avatar = read("components/avatar/StudentAvatar.tsx");
const wardrobe = read("app/wardrobe/page.tsx");
const results = [];
const check = (label, ok) => results.push({ label, ok });

const premiumStart = wardrobe.indexOf("function premiumCards");
const premiumEnd = wardrobe.indexOf("\n  }\n\n  return (", premiumStart);
const premiumCards = wardrobe.slice(premiumStart, premiumEnd);
const itemNameIndex = premiumCards.indexOf("{item.name}");
const rarityIndex = premiumCards.indexOf("rarity.label}");

check("Face and hairstyle choices come from the shared explorer catalogue", /FACE_OPTIONS\.map/.test(wardrobe) && /HAIR_STYLE_OPTIONS\.map/.test(wardrobe));
check("Face and hairstyle selectors use a head-and-shoulders crop", /<HeadThumb outfit=\{\{ \.\.\.merged, face: value/.test(wardrobe) && /framing="head"/.test(wardrobe) && /framing\?: "full" \| "head"/.test(avatar));
check("Hair selectors remove hats and glasses", /hairStyle: value, hat: "none", glasses: "none"/.test(wardrobe));
check("The main preview is the live 3D explorer", /<ExplorerStage /.test(wardrobe));
check("Explorer pictures are snapshots of the 3D explorer", /requestPortrait\(/.test(avatar) && !/<svg/.test(avatar));
check("Premium cards reserve a taller information layout", /h-\[116px\] w-\[82px\]/.test(premiumCards));
check("XP remains the only top-right purchase badge", /absolute right-1 top-1/.test(premiumCards) && !/absolute left-1 top-1/.test(premiumCards));
check("Rarity is a non-overlapping footer below the item name", itemNameIndex >= 0 && rarityIndex > itemNameIndex && !/absolute[^>]*\{rarity\.label\}/.test(premiumCards));

console.log("\nWardrobe Visual Audit");
console.log("=".repeat(64));
for (const result of results) console.log(`${result.ok ? "PASS" : "FAIL"}  ${result.label}`);
console.log("=".repeat(64));
const passed = results.filter((result) => result.ok).length;
console.log(`${passed}/${results.length} checks passed.`);
if (passed !== results.length) process.exitCode = 1;
