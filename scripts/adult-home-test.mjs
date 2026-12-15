// A signed-in parent opening the front page goes to their parent page, not the teacher dashboard.
import assert from "node:assert/strict";
import fs from "node:fs";
import { adultHomeFor } from "../lib/adult-home.ts";

assert.equal(adultHomeFor({ user_metadata: { role: "parent" } }), "/parent");
assert.equal(adultHomeFor({ user_metadata: { role: "teacher" } }), "/teacher/dashboard");
assert.equal(adultHomeFor({ user_metadata: {} }), "/teacher/dashboard");
assert.equal(adultHomeFor({ user_metadata: null }), "/teacher/dashboard");
assert.ok(fs.readFileSync("app/page.tsx", "utf8").includes("router.replace(adultHomeFor(data.session.user))"), "the front page must route adults with adultHomeFor");
console.log("Adult front-page routing passed.");
