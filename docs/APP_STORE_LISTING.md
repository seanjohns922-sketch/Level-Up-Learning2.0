# RELIQ App Store listing (draft)

Draft for App Store Connect, 8 December 2026, refreshed 16 December (town building, play places, friends). Fill it in once the company developer account exists
(see `docs/NATIVE_APP_PLAN.md`). Character counts are against Apple's limits.

Rules followed: listed under **Education**, not Kids, so never write "for kids" or "for children"
(Apple reserves them for the Kids section). No web prices and no mention that the website is cheaper
(Apple's anti-steering rules). iPad only.

**Two versions (Sean, 8 Dec):** RELIQ is maths AND literacy, but literacy probably won't be ready by
the app's first release. Apple requires the listing to match the app at submission and doesn't allow
"coming soon" promises, so:
- **At launch (maths only):** the name stays "RELIQ: Learning Adventures" (it fits both), with the
  launch subtitle, promotional text, keywords and description below, and no literacy realms.
- **When literacy goes live:** ship an app update and switch to the "with literacy" subtitle,
  promotional text, keywords and description section. Add only the literacy realms that are live.

## App information

| Field | Value | Limit |
|---|---|---|
| Name | RELIQ: Learning Adventures | 26 / 30 |
| Subtitle (launch) | Maths adventures in 3D worlds | 29 / 30 |
| Subtitle (with literacy) | Maths & literacy adventures | 27 / 30 |
| Bundle ID | au.reliq.app | |
| Primary category | Education | |
| Secondary category | Games › Educational | |
| Age rating | 4+ (answers below) | |
| Devices | iPad only | |
| Support URL | https://reliq.au/contact | |
| Marketing URL | https://reliq.au | |
| Privacy Policy URL | https://reliq.au/privacy | |
| Terms (EULA) | https://reliq.au/terms (link it in the description and in the app's plan screen) | |
| Copyright | © 2026 [Pty Ltd name] | |

## Promotional text (170)

Launch:

> Six 3D maths realms, lessons at your own level, daily realm quests and collectable RELIQ cards. Prep to Year 8, built on the Australian Curriculum.

147 / 170.

With literacy:

> Maths and literacy realms in 3D, lessons at your own level, daily realm quests and collectable RELIQ cards. Prep to Year 8, built on the Australian Curriculum.

159 / 170. This can be changed any time without a new review, so use it for news (e.g. new realms).

## Keywords (100)

Launch (98 / 100):

```
math,numeracy,times tables,fractions,geometry,curriculum,australia,primary,year 8,homework,algebra
```

With literacy:

```
math,numeracy,reading,spelling,grammar,writing,phonics,times tables,curriculum,australia,primary
```

96 / 100. "Maths", "literacy", "RELIQ", "learning" and "adventures" are left out because the name and
subtitle already count for search.

## Description (4000)

> Maths that feels like an adventure. (With literacy: "Maths and literacy that feel like an adventure.")
>
> RELIQ turns learning into a world to explore. Students walk through 3D realms, learn new skills in short lessons, and earn rewards that make them want to come back tomorrow.
>
> MATHS REALMS
> • Number Nexus: place value, operations and number sense
> • Measurelands: length, mass, time, area and more
> • Pattern Peaks: patterns, sequences and early algebra
> • Statistica: data, graphs and statistics
> • Chance Hollow: chance and probability
> • Starpath: shape, space and geometry
>
> LITERACY REALMS (add only once live)
> • Reading Ridge: phonics, reading and understanding what you read
> • Runehaven Peaks: grammar, punctuation and spelling
> • Inkwell Wilds: writing stories, persuasive and informative texts
>
> LEARNING AT THE RIGHT LEVEL
> A short pre-test finds where each student is ready to start, from Prep to Year 8. Every week has clear lessons and a quiz, built on the Australian Curriculum (Version 9). Most answers are typed rather than picked from a list, and every question has a read-aloud button, so younger students and those still learning to read can play on their own.
>
> REWARDS THAT KEEP THEM COMING BACK
> • Daily quests and realm quests: finish a lesson to unlock hunts, puzzles and the Fog to banish
> • Realm badges that evolve from Explorer to Legendary
> • Collectable RELIQ cards, gems, XP and learning streaks
> • Friendly maths battles with friends, at each student's own level
>
> BUILD YOUR OWN TOWN
> Everything students earn goes into a world of their own. Paint roads and watch them turn into real streets with footpaths, crossings, street lamps and trees. Place homes, shops, parks and town buildings, then upgrade them. Unlock play places to actually play: mini golf, a water park, a roller coaster, a BMX track, bowling, and a plane to fly.
>
> FRIENDS
> Add friends with a friend code and visit each other's worlds. A friend knocks first, and the owner chooses whether they can look around or help build. There's no chat and no free text, and parents and teachers can switch friends off.
>
> FOR PARENTS
> See which realms and weeks your child is working on and how they're going, all from the parent dashboard. Grown-up areas sit behind a separate parent sign-in.
>
> FOR SCHOOLS
> RELIQ is used in Australian primary schools. School students sign in with their class code. Teachers see live class progress, placement and results from the teacher dashboard.
>
> SUBSCRIPTIONS
> Home access is a subscription with a 7-day free trial: choose how many children to cover in one household (1 to 5), billed monthly or yearly. Payment is charged to your Apple Account when the trial ends. Subscriptions renew automatically unless cancelled at least 24 hours before the end of the current period, and can be managed or cancelled in your Apple Account settings. Families and schools who already have RELIQ can simply sign in.
>
> Terms of Use: https://reliq.au/terms
> Privacy Policy: https://reliq.au/privacy

About 2,980 / 4,000. Check every feature claim against the live app before submitting.

## In-app purchases (auto-renewing subscriptions, one group "RELIQ Home")

| Reference name | Product ID | Price (AUD) | Display name |
|---|---|---|---|
| Home 1 Child monthly | au.reliq.home.child.monthly | 14.99 | RELIQ Home: 1 Child |
| Home 1 Child yearly | au.reliq.home.child.yearly | 149.99 | RELIQ Home: 1 Child (yearly) |

Before submission, confirm monthly and yearly prices and distinct product IDs for each of 2, 3, 4 and 5 children. Each purchase covers exactly the selected number of children. Keep all counts in the same subscription group.

Introductory offer: 7-day free trial on each, new subscribers only. Product IDs are suggestions and can't
be changed once created.

## App Privacy ("nutrition label")

Tracking: **No**. Nothing is used to track people across other companies' apps or websites, and there
are no third-party ads or analytics.

| Data type | Collected | Linked to the user | Used for |
|---|---|---|---|
| Contact info: name | Yes (parent/teacher name, child's first name) | Yes | App functionality |
| Contact info: email address | Yes (parents and teachers) | Yes | App functionality |
| User content: other | Yes (answers, lesson progress, world builds) | Yes | App functionality |
| Identifiers: user ID | Yes | Yes | App functionality |
| Purchases: purchase history | Yes (subscription status) | Yes | App functionality |
| Usage data: product interaction | Yes (lessons, quizzes, quests, XP) | Yes | App functionality, analytics (first-party only) |
| Everything else (location, contacts, photos, audio, health, browsing, diagnostics, financial info) | No | | |

Recheck before submitting: Apple Pay or payment details are handled by Apple, not RELIQ; check whether
crash or diagnostic data is collected by then.

## Age rating answers

Cartoon or fantasy violence: None (battles are quiz contests; the Fog is "banished" with answers).
Realistic violence, sexual content, profanity, horror, drugs, alcohol, gambling, contests: None.
Unrestricted web access: No. User-generated content shared with others: No (friends can visit each
other's worlds and see or help with builds made from RELIQ's own items, but there's no chat, messaging,
free text or uploaded pictures; friends see only a first name).
Parental controls: Yes (teachers and parents can switch friends and battles off).
Expected result: **4+**.

## App Review notes (draft)

> RELIQ is a maths learning app for Australian students from Prep to Year 8, used by schools and families.
>
> Demo accounts:
> • Student: [class code] / [username] / [4-digit password]
> • Parent: [email] / [password]
>
> The student demo account above has home access, so every feature works at any time.
>
> Grown-up features (parent dashboard, subscriptions) are behind the separate "Parent or educator" sign-in on the first screen.
>
> Families who subscribed on our website sign in with the same account ("Already paid? Sign in"). In-app purchase is offered to everyone who hasn't subscribed.

The demo accounts need creating on the live system shortly before submission.

## Screenshots (iPad only)

Required: 13-inch iPad (2064 × 2752 portrait or 2752 × 2064 landscape). Apple scales these for smaller
iPads. Up to 10; the first 3 matter most. Use landscape. Show current models only, no retired village
homes or Realmies, and no demo or preview labels.

Final set 16 Dec: real screens from the demo student Sam on the live site, captioned in style A
(Carbon #121314, white Montserrat caps with the key words in lime #83E300, the real lime-Q logo top
left, Barlow line underneath, screenshot in a rounded frame). Sean picked A over kids violet.
Files: ~/Downloads/RELIQ App Store screenshots (captioned, 16 Dec)/ (raw shots in "(final, 16 Dec)").

1. Hub with daily quests: "Daily quests reward learning" · Finish lessons to earn XP, gems and streaks
2. Tower of Knowledge, inside: "Step into the Tower of Knowledge" · Every realm starts here
3. Number Nexus with realm quests: "Explore six maths realms" · Prep to Year 8, built on the Australian Curriculum
4. Level 2, Week 1, Lesson 1 practice question inside the lesson, "What number is shown by the MAB blocks?": "Lessons at your level" · Hands-on maths with MAB blocks, read aloud on every step
5. Sam's Level 4 pre-test result (75%, personalised path Weeks 3, 6, 8, 10, 11): "A pre-test finds the right level" · Then a personalised path skips what they already know
6. Sam's town with smart streets: "Build your own town" · Everything you earn by learning goes into your world
7. Mini Golf: "Play what you unlock" · Mini golf, a water park, a roller coaster and more
8. Battle Arena mid-battle vs Demo Mia (Sean's image, RELIQ-insta-shots/slide9-battle-in-progress-full): "Battle your friends" · Quick maths battles, with every player at their own level
9. Number Nexus card vault (Numbot cards, 4 of 7): "Collect every RELIQ" · A card for every level you master, in every realm
10. Sean's 3/4J teacher dashboard (student names, class code and school logo blurred) with Sam's parent dashboard overlapping: "Parents & teachers see the progress" · Class dashboards for teachers, weekly updates for parents

Gems moved out for the battle. The teacher dashboard shows Reading, Writing and Grammar as SOON chips; fine as real UI, but recapture after literacy ships.
Literacy: not in the screenshots or text until it ships (Apple checks against the app at submission);
switch to the "with literacy" wording above in the update that ships it.

Re-check the numbers (52 gems, 42 RELIQS) and that each screen still looks the same before submitting.

An App Preview video (15–30 s) is optional but worth it later; the intro film footage could be cut down.
