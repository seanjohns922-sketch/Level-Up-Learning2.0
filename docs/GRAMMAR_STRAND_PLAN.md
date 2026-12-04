# Runehaven Peaks plan: grammar, punctuation and spelling (Ground to Level 8)

Status: **plan only, for Sean to review.** Nothing in this document has been built.
Written 3 December 2026. Revised the same day against the ACARA PDFs Sean supplied.

**Two ground rules from Sean (3 December 2026):**

1. **Every realm works the same way.** Grammar uses exactly the same rules as the maths realms:
   lessons, weekly quizzes, pre-tests, post-tests, pass marks, XP and progression. Only three
   things change from realm to realm: the lesson content, how many weeks it runs, and how it looks.
2. **The Australian Curriculum v9 is the source of truth.** Every week maps to a v9 English
   content description first. NAPLAN is a guide to emphasis only. Other state curricula are not used.
3. **Runehaven Peaks is purely grammar, punctuation and spelling.** It holds nothing else
   (no reading, no writing). Spelling lives here, not in a separate realm.

---

## 1. Summary and recommendation

**Build Runehaven Peaks as one realm covering grammar, punctuation and spelling.** It uses the
same lesson, weekly-quiz, pre-test and post-test system as the maths realms. The table below is
the grammar and punctuation part. Spelling adds its own weeks to each level (section 4A), which
together cover both halves of NAPLAN's Conventions of Language test.

| Level | Weeks | Lessons | Why |
| --- | ---: | ---: | --- |
| Ground | 4 | 12 | Light. Sentences, capital letters, full stops. Everything read aloud, touch and drag only. |
| Level 1 | 6 | 18 | Word classes (noun, verb, adjective, adverb), sentence punctuation. |
| Level 2 | 6 | 18 | Compound sentences, noun groups, commas in lists. This is what Year 3 NAPLAN in March really tests. |
| Level 3 | 8 | 24 | NAPLAN year. Agreement, tense, modal verbs, apostrophes. |
| Level 4 | 8 | 24 | Complex sentences, phrases, dialogue punctuation. |
| Level 5 | 8 | 24 | NAPLAN year. Clauses, noun groups, commas, possession, agreement. |
| Level 6 | 8 | 24 | Embedded clauses, verb tenses, all comma uses. |
| Level 7 | 8 | 24 | NAPLAN year. Compound-complex sentences, tense consistency, colons, brackets. |
| Level 8 | 8 | 24 | Nominalisation, semicolons, dashes, active and passive voice, academic style. |
| **Total** | **64** | **192** | |

Key points:

1. **The early years need only a little, but they do need something.** Ground needs 4 short weeks
   and Levels 1–2 need 6 weeks each. The curriculum asks very little grammar of Foundation students:
   sentences, capitals, full stops. Year 1–2 grammar is small but it matters, because Year 3 NAPLAN
   is sat in **March**, so most of what it tests is Year 2 learning.
2. **Put most of the work into Levels 3–8.** Those levels get 8 weeks each, the same length as
   Measurelands and Starpath. NAPLAN's Conventions of Language test is roughly two-thirds grammar
   and one-third punctuation. It draws mainly on one part of the curriculum ("Language for
   expressing and developing ideas"), so that is what this realm covers.
3. **Grammar suits auto-marking unusually well.** NAPLAN marks every grammar and punctuation item by
   machine, using multiple choice, typed answers, drag-and-drop and "tap the word" (hot-text) items.
   RELIQ can use the same kinds of task.
4. **Leave out what can't be auto-marked honestly.** That means open writing, speaking and
   listening, handwriting and visual literacy (how images make meaning). Those belong to the future
   Reading and Writing realms, or to the classroom.

---

## 2. How RELIQ is built and where grammar fits

Grammar plugs into the existing realm system with **no rule changes**. The table shows each
system and confirms grammar uses it as it is. The only things grammar adds are its content,
its week counts and its own look.

| RELIQ system | How it works today | How grammar uses it |
| --- | --- | --- |
| Realm | One strand per realm with its own world, colours, Legends and gems (`lib/realms/realm-registry.ts`) | One new realm. Placeholders already exist (see below). |
| Levels | Ground (Prep) and Levels 1–8 | All nine levels |
| Weeks | Set per realm and level (`lib/program-weeks.ts`). Measurelands and Starpath have 8, Number has 12, Statistica and Chance have 6; Levels 7 and 8 have their own counts | 4 / 6 / 6 / 8 × 6 (table above) |
| Lessons | 3 per week, each with a skill guide (worked examples and read-aloud), then practice | Same |
| Weekly quiz | 15 questions, 5 from each lesson, pass mark 80%, every week except the last | Same |
| Last week | Post-test: 20 questions, 5 forms, pass mark 85% | Same |
| Pre-test | 20 questions, 85% sends the student to the next level's test | Same rules (`lib/assessment-rules.ts`) |
| XP | Lesson 40, quiz 60 (first pass), brain break up to 10 | Same, with no changes |
| Answer kinds | Typed (`text`, `number`, `list`), choices, and a drag "sorter" (`lib/level7-answer.ts`) | `text` and `sorter` can be reused. Three new question types are needed (section 6). These are new ways to answer, not new rules. |
| Read-aloud | Required on every prompt, answer choice and label (AGENTS.md). Miranda voice clips. | Same requirement (section 6.4 covers how to narrate punctuation questions) |

**Placeholders already in the code, and they disagree with each other:**

- `data/programs/genres.ts` maps `grammar` to **Runehaven Peaks**.
- `lib/realms/realm-registry.ts` makes Runehaven Peaks "Advanced Literacy & Lore", and makes
  **Inkwell Wilds** "Writing, Grammar & Spelling".
- The teacher Curriculum Explorer already lists English strands as `reading`, `writing` and `grammar`.

**Decided (3 December 2026): Runehaven Peaks is grammar, punctuation and spelling only.** When
the realm is built, the code labels need to match that decision: the registry's "Advanced
Literacy & Lore" label for Runehaven Peaks, and Inkwell Wilds' "Writing, Grammar & Spelling"
label (which would then be just writing). Those label changes are part of the build, not this
plan.

`docs/LEVEL_UP_LEARNING_ASSESSMENT_FRAMEWORK.md` already says it governs "future Literacy realms".
That means the 20-question tests, 5 forms and 85% / 80% pass marks carry over unchanged.

---

## 3. Curriculum sources

- **Source of truth: Australian Curriculum v9.0 English (ACARA).** Sean supplied the official PDFs,
  which are saved in the repo:
  - `docs/curriculum/english/english-curriculum-content-f-6-v9.pdf` (Foundation to Year 6)
  - `docs/curriculum/english/english-curriculum-content-7-10-v9.pdf` (Years 7 to 10)
  - Every code and description in section 4 has been checked against these PDFs. Any future
    grammar lesson, quiz or test must be checked against them too, following the same practice as
    `docs/CURRICULUM_SOURCE_OF_TRUTH.md` for maths.

NAPLAN sources (a guide to emphasis only, never a replacement for the curriculum):

- **NAPLAN assessment framework (ACARA, updated December 2025):** https://nap.edu.au/docs/default-source/naplan/naplan-assessment-framework.pdf
- **NAPLAN proficiency level descriptions** (lists the grammar and punctuation skills for each year):
  https://nap.edu.au/docs/default-source/naplan/naplan-proficiency-level-descriptions.pdf
- **NAPLAN overview:** https://www.nap.edu.au/naplan/language-conventions
- **NAPLAN 2027 dates (10–22 March 2027):** https://nap.edu.au/naplan/key-dates and
  https://www.nsw.gov.au/education-and-training/nesa/key-dates/naplan

### What NAPLAN Conventions of Language actually is

- It is sat in Years 3, 5, 7 and 9, in **March**. The 2027 window is 10–22 March, and 2028 is 15–27 March.
- It has two sections. Spelling comes first and is then locked. Grammar and punctuation come second.
- The grammar and punctuation section is about **65–75% grammar and 25–35% punctuation**. All of it
  is machine-marked, and harder sentence structure makes items harder.
- Spelling is about 55–65% audio dictation (hear the word, type it), with the rest proofreading
  (fix a marked misspelling, or find and fix one).
- Item types are multiple choice, typed text, drag-and-drop and hot-text (tapping words).
- The test adapts to the student: getting more right leads to harder testlets.
- The grammar and punctuation specification is **the same for every year level**. Only the
  difficulty of the sentences changes.

---

## 4. Level by level (Ground to Level 8)

Only the codes that grammar can teach and auto-mark are listed. Codes left out on purpose:
speaking and listening (LA01), visual literacy (images: FLA07, 1LA08, 2LA08, 3LA09, 4LA10, 5LA07,
6LA07, 7LA07, 8LA07), handwriting (LY08) and open writing (LY06). The writing codes are covered in
part through editing tasks.

### Ground (Foundation): 4 weeks, light

| Code | Plain English |
| --- | --- |
| AC9EFLA05 | A sentence holds one idea |
| AC9EFLA06 | Sentences are made of words that go together in order |
| AC9EFLA09 | Punctuation is not a letter. Names and sentence starts get capitals. A mark goes at the end. |
| AC9EFLY06 (part) | Basic sentence boundary punctuation when editing together |
| AC9EFLY15 (link) | Words can have more than one meaningful part ("dogs" = dog + s, more than one) |

- **NAPLAN link:** none directly. This builds the "Needs additional support" skills for Year 3 (full stops, simple sentences).
- **Format:** all audio, pictures and touch. Children at this age mostly can't read yet.

### Level 1 (Year 1): 6 weeks

| Code | Plain English |
| --- | --- |
| AC9E1LA06 | A simple sentence is one clause: who/what + what's happening (+ where/when/how) |
| AC9E1LA02 (part) | "because" gives a reason. Comparing words (better, faster). |
| AC9E1LA07 | Nouns (and pronouns), verbs, adjectives, adverbs (when, where, how) |
| AC9E1LA10 | Full stops, question marks, exclamation marks. Capitals for names of people and places. |
| AC9E1LY15 (link) | Grammatical endings (-s, -ed, -ing) make word families |

- **NAPLAN link (Year 3):** nouns, verbs, adjectives, pronouns, simple sentences, full stops, question marks, sentence purposes.

### Level 2 (Year 2): 6 weeks

| Code | Plain English |
| --- | --- |
| AC9E2LA04 | Pronouns (he, she, they, their) point back to someone already named |
| AC9E2LA06 | Compound sentences: two ideas joined by and / but / so / or |
| AC9E2LA07 | Noun groups (the two old shoes) and verb groups (was running) |
| AC9E2LA10 | Capitals in titles. Commas separate items in a list. |
| AC9E2LE05 (part) | Adding prepositional phrases to improve a description ("with a long tail") |
| AC9E2LY12 (link) | Prefixes and suffixes build word families |

- **NAPLAN link (Year 3, sat in March):** this is the core of what the test covers. It includes
  articles a/an/the, conjunctions that complete compound sentences, subjects agreeing with verbs,
  capitals, commas in lists, and what a pronoun refers to.

### Level 3 (Year 3, NAPLAN year): 8 weeks

| Code | Plain English |
| --- | --- |
| AC9E3LA02 | Modal verbs (must, might, could) make statements stronger or weaker |
| AC9E3LA04 | Paragraphs group related ideas. A topic sentence leads. |
| AC9E3LA06 | A clause has a subject and a verb, and they must agree (The girl plays / The girls play) |
| AC9E3LA07 | Verb types: doing, saying, thinking/feeling, relating (is, has) |
| AC9E3LA08 | Tense anchors verbs in time, including irregular verbs (catch → caught) |
| AC9E3LA10 (part) | Prefixes and suffixes change a word (different, differently, difference) |
| AC9E3LA11 | Apostrophes: contractions (don't, won't), singular possession (the dog's), plural possession (the bees') |
| AC9E3LY12 (link) | Homophones (their / there / they're) |

- **NAPLAN link:** Year 3 at "Strong" and "Exceeding" levels (quotation marks and contraction apostrophes appear at "Exceeding").

### Level 4 (Year 4): 8 weeks

| Code | Plain English |
| --- | --- |
| AC9E4LA04 | Linking words (first, then, however, therefore) and pronouns/determiners (this, those) connect ideas |
| AC9E4LA06 | Complex sentences: main clause + dependent clause joined by because / when / although / if |
| AC9E4LA07 | Quoted (direct) speech and reported (indirect) speech |
| AC9E4LA08 | Adverb groups and prepositional phrases tell when, where and how |
| AC9E4LA09 | Past, present and future tense, and how tense changes meaning |
| AC9E4LA11 | Synonyms and antonyms |
| AC9E4LA12 | Dialogue punctuation: quotation marks, capitals, commas, end marks |

- **NAPLAN link (Year 5):** quotation marks for direct speech, reported speech, complex sentences, pronoun reference, adverbs.

### Level 5 (Year 5, NAPLAN year): 8 weeks

| Code | Plain English |
| --- | --- |
| AC9E5LA02 | Softening opinions instead of bare assertions (It could be said that…) |
| AC9E5LA04 | Sentence openers guide the reader (cohesion) |
| AC9E5LA05 | Main clause + dependent clause, and using that structure on purpose |
| AC9E5LA06 | Expanded noun groups (two old brown cattle dogs) and adjective groups |
| AC9E5LA09 | Commas after introductory phrases. Apostrophes for plural possession (the students'), names ending in s (James's or James') and joint possession (the cat and kitten's). |
| AC9E5LY10 (link) | Less common plurals (cacti, lice). Suffixes change word class (protect → protection). |

- **NAPLAN link (Year 5 "Strong"/"Exceeding"):** agreement with collective nouns, indefinite
  pronouns and compound subjects. Modal words for degrees of certainty. Main and subordinate
  clauses. Apostrophes for possession. Commas between clauses.

### Level 6 (Year 6): 8 weeks

| Code | Plain English |
| --- | --- |
| AC9E6LA04 | Cohesion through repetition and word associations |
| AC9E6LA05 | Embedded clauses (The town that was flooded…) |
| AC9E6LA06 | Precise verbs, elaborated tenses (has been running, will have finished), adverb groups |
| AC9E6LA09 | Commas: lists, after a dependent clause, in dialogue |

- **NAPLAN link (Year 7):** noun/verb/adjective/adverb groups, subordinate clauses, commas between clauses.
- **Moved to Reading Ridge (Sean, 4 December 2026):** AC9E6LA02 (bias) and AC9E6LA08 (figurative
  language) are reading skills. Weeks 5 and 7 are now refresh weeks for earlier grammar codes.

### Level 7 (Year 7, NAPLAN year): 8 weeks

| Code | Plain English |
| --- | --- |
| AC9E7LA04 | Cohesion devices: overviews, opening and closing paragraphs |
| AC9E7LA05 | Complex and compound-complex sentences |
| AC9E7LA06 | Keeping tense consistent across a sentence or passage |
| AC9E7LA08 | Academic words (factor, hypothesise, issue) and words with both everyday and technical meanings |
| AC9E7LA09 | Colons and brackets |
| AC9E7LY06 (part) | Editing: remove unnecessary repetition, vary sentences, check grammar and punctuation |

- **NAPLAN link (Year 7):** NAPLAN also tests colons, brackets and cutting redundant words, which
  match the codes above. It also tests semicolons and dashes, but those are Year 8 curriculum, so
  they stay in Level 8.
- **Consolidation weeks:** the Year 7 curriculum has only five grammar codes. The spare weeks
  revisit earlier curriculum codes (agreement AC9E3LA06, apostrophes AC9E3LA11 / AC9E5LA09,
  commas AC9E6LA09, modality AC9E3LA02) inside Year 7 sentence types, as AC9E7LA05 and AC9E7LA06
  ask. Nothing outside the curriculum is added.

### Level 8 (Year 8): 8 weeks

| Code | Plain English |
| --- | --- |
| AC9E8LA04 | Strong paragraphs: example, quotation, evidence for a claim |
| AC9E8LA05 | Clause structures, including embedded clauses that add information |
| AC9E8LA06 | Nominalisation (decide → decision) and its effect on tone |
| AC9E8LA08 | Academic vocabulary |
| AC9E8LA09 | Semicolons and dashes |
| AC9E8LE05 (part) | Active and passive voice change tone. Terse vs elaborate sentence patterns. |

- **NAPLAN link (Year 9, the next test):** active and passive voice is tested in Year 9 and is
  already in the Year 8 curriculum (AC9E8LE05), so it gets a full week. Parallel construction is
  not in the Year 8 curriculum, so it is left out.
- **Moved to Reading Ridge (Sean, 4 December 2026):** AC9E8LA02 (layers of meaning: simile,
  metaphor, irony). Week 8 is now a straight review week.

---

## 4A. Spelling in Runehaven Peaks (Ground to Level 8)

Spelling comes from the Literacy strand: "Phonic and word knowledge" (Foundation to Year 6) and
"Word knowledge" (Years 7 and 8). The codes below were checked against the ACARA PDFs. Some of
them were listed as "link" codes in the grammar tables above; they belong to spelling.

| Level | Spelling codes | Plain English |
| --- | --- | --- |
| Ground | AC9EFLY09, FLY10 (spoken), FLY11, FLY12, FLY13, FLY14, FLY15 | Rhymes and sounds in spoken words; letter names and sounds; write CVC words (cat, sun); some high-frequency words (and, my, the); "dogs" = dog + s |
| Level 1 | AC9E1LY09, 1LY10 (spoken), 1LY11, 1LY12, 1LY13, 1LY14, 1LY15 | Blends and digraphs (wish, rest); a letter can make more than one sound; one- and two-syllable words; more high-frequency words; word families (play, plays, played, playground) |
| Level 2 | AC9E2LY09, 2LY10, 2LY11, 2LY12 | Vowel digraphs (ee, ai, oa), silent letters (knife, thumb), "ight", compound words; patterns that aren't spelt as they sound (one, once); prefixes and suffixes (friend, friendly, friendship) |
| Level 3 | AC9E3LY09, 3LY10, 3LY11, 3LY12 | Multisyllabic words; prefixes (undone, misunderstand) and suffix rules (add -es after ss, sh, ch, z); -dge, three-letter blends (str); homophones (break/brake, ate/eight) |
| Level 4 | AC9E4LY09, 4LY10, 4LY11 | Unstressed vowels (builder, animal); suffix rules (hope → hoping, begin → beginning, country → countries); word origins (tri-); homophones in context |
| Level 5 | AC9E5LY08, 5LY09, 5LY10 | Same letters, different sounds (journey, your, tour, sour); base words and origins (vision, television, revision); -able/-ible; unusual plurals (cactus → cacti); suffixes that change word class (protect → protection) |
| Level 6 | AC9E6LY08, 6LY09 | Uncommon letter patterns (pneumonia, resuscitate); Greek and Latin roots (athlete, pentathlon, decathlon); technical words (biodegradable) |
| Level 7 | AC9E7LY08 | Spelling rules and word origins: Greek and Latin roots, base words, prefixes and suffixes |
| Level 8 | AC9E8LY08 | Apply what's been learnt to spell complex words accurately and learn new ones |

Left out on purpose: handwriting (LY08 at Foundation to Year 4). The spoken phonological codes
(FLY09, FLY10, 1LY09, 1LY10) can be auto-marked as listen-and-tap tasks (Miranda says a word,
the child taps the matching picture or the rhyming word), so they are included for the
youngest levels.

### How spelling is asked and marked (same rules, new question types)

| Task | What the student does | Marked how |
| --- | --- | --- |
| **Dictation** (NAPLAN's main spelling item) | Miranda says the word, then a sentence using it, then the word again. The student types it. | Exact match. Capitals ignored unless it's a name. |
| **Proofread, marked** | One word is underlined as misspelt. Type the correct spelling. | Exact match |
| **Proofread, find it** | Tap the misspelt word, then type it correctly | Correct word tapped and correctly spelt |
| **Build the word** (Ground to Level 2) | Drag letter or sound tiles to spell a pictured or spoken word | Exact order |
| **Word parts** | Add or remove a prefix or suffix (hope + ing) | Exact match |
| **Sort by pattern** | Drag words into bins by spelling pattern or rule | Each word in its bin (reuses `sorter`) |

- **Turn off autocorrect and spell-check** on every spelling input, as for grammar (section 6.2),
  or the iPad answers the question for the child.
- **Every spelling word needs a recorded Miranda clip** (word, sentence, word). That is a large
  recording job and should be planned with the voice pipeline from the start.
- **Fixed word lists per week**, written from the codes above, rather than generated words.

### How spelling fits the weeks (proposal)

Under the one-rulebook rule, spelling weeks are ordinary Runehaven weeks: 3 lessons, then the
15-question weekly quiz, with spelling questions also appearing in the level's pre-test and
post-test. The proposal is to add dedicated spelling weeks to each level rather than squeeze a
spelling lesson into every grammar week. That keeps each weekly quiz on one skill area.

The full spelling research, the phonics split with Reading Ridge and a three-lesson plan for
every spelling week are in `docs/RUNEHAVEN_SPELLING_RESEARCH.md`. Its recommended week counts
replace the first draft (23 weeks):

| Level | Grammar and punctuation weeks | Spelling weeks | Total weeks |
| --- | ---: | ---: | ---: |
| Ground | 4 | 4 | 8 |
| Level 1 | 6 | 5 | 11 |
| Level 2 | 6 | 5 | 11 |
| Level 3 | 8 | 4 | 12 |
| Level 4 | 8 | 4 | 12 |
| Level 5 | 8 | 4 | 12 |
| Level 6 | 8 | 3 | 11 |
| Level 7 | 8 | 3 | 11 |
| Level 8 | 8 | 3 | 11 |
| **Total** | **64** | **35** | **99** |

Ground to Level 2 get the most spelling weeks because that is where the sound-to-letter work is
heaviest. Levels 6 to 8 keep at least 3 weeks so Greek and Latin roots can be covered. Spelling
weeks are spread between grammar weeks, not grouped at the end; in NAPLAN years the early
spelling weeks come before March. This is open question 2.

**Phonics split:** Runehaven teaches sounds from the spelling side (hear a word, break it into
sounds, write the letters). Reading Ridge teaches them from the reading side (see letters, blend
the sounds, read the word) and owns the Year 1 Phonics Check practice. Both realms follow the
**Australian Decodables (Decodable Readers Australia)** order of sounds, at their own pace: Levels 1–3
(and the start of 4) in Ground, the rest of 4 to 6 (and the start of 7) in Level 1, the rest of 7 and 8 in Level 2. Runehaven spells a sound only after Reading Ridge has taught it, and copies
the order only, never their books, words or art. Week-by-week pairing: LITERACY_REALMS_JOINT_PLAN.md, section 4.

---

## 5. Week-by-week scope and sequence

Every week follows the RELIQ shape: **3 lessons, then a 15-question weekly quiz (5 from each
lesson)**. The **last week** of each level ends with the **post-test** instead of a quiz.

Before each level there is a **pre-test** (20 questions). Under the test rules, 85% moves the
student straight to the next level's test.

The NAPLAN-heavy weeks are placed first in Levels 3, 5 and 7. A student who starts the level at
the beginning of the school year then covers them before the March test.

### Ground: 4 weeks

| Week | Topic | Lesson 1 | Lesson 2 | Lesson 3 |
| --- | --- | --- | --- | --- |
| 1 | Letters, words and marks | Letter or word? (tap) | Count the words in a sentence (tap each word as Miranda reads) | Letter, word or punctuation mark? (drag to 3 bins) |
| 2 | Building sentences | Put picture-word tiles in order (I / see / a dog) | Does it make sense? (tap thumbs up or down for silly-order sentences) | Finish the sentence (drag the missing picture-word) |
| 3 | Capital letters | Tap the capital at the start | Names get capitals (tap the name) | Fix the start (drag the capital letter tile) |
| 4 | Full stops + review | Drag the full stop to the end | Where does the sentence stop? (tap the gap) | Review → **post-test** |

### Level 1: 6 weeks

| Week | Topic | Lesson 1 | Lesson 2 | Lesson 3 |
| --- | --- | --- | --- | --- |
| 1 | Naming words | Tap the noun (person, place, thing) | Proper nouns need capitals (type the fix) | Pronouns: he, she, it, they (drag to replace the noun) |
| 2 | Doing words | Tap the verb | Add -s, -ed, -ing (type the word) | Who did it? Match subject to verb (drag) |
| 3 | Describing words | Tap the adjective | Add an adjective to make it clearer (drag) | Sort: noun, verb or adjective (drag to bins) |
| 4 | When, where, how | Adverbs: tap the "how" word | When or where? Sort the detail ("in the library", "yesterday") | Build a sentence: who + doing + where (tiles) |
| 5 | Sentence ends | Statement or question? (choice) | Full stop, question mark or exclamation mark (drag) | Capitals for names, places and days (type the fix) |
| 6 | Simple sentences + review | Is it a complete sentence? (yes/no with reason) | Give a reason with "because"; bigger, better, faster (drag) | Review → **post-test** |

### Level 2: 6 weeks

| Week | Topic | Lesson 1 | Lesson 2 | Lesson 3 |
| --- | --- | --- | --- | --- |
| 1 | Articles and noun groups | a, an or the (type) | Build a noun group (the + adjective + noun tiles) | Tap the whole noun group |
| 2 | Verb groups and agreement | Tap the verb group (is running, was touched) | is/are, was/were, has/have (type) | Fix the agreement (type) |
| 3 | Joining ideas | and / but / so / or (drag the conjunction) | Join two sentences into one (tiles) | Simple or compound? (choice: conceptual pair) |
| 4 | Pronouns that point back | Who does "she" refer to? (tap the noun) | Choose the pronoun (type: he/him/their) | Possessive pronouns: my, his, their (type) |
| 5 | Capitals and commas | Capitals in titles (type the fix) | Commas in a list (drag the commas) | Fix the list sentence (type) |
| 6 | Better descriptions + review | Add a prepositional phrase ("with a long tail") (drag) | Mixed edit: fix 1 error (tap, then type) | Review → **post-test** |

### Level 3: 8 weeks (NAPLAN year)

| Week | Topic | Lesson 1 | Lesson 2 | Lesson 3 |
| --- | --- | --- | --- | --- |
| 1 | Clauses: subject + verb | Tap the subject | Tap the verb | Count the clauses (number) |
| 2 | Subject–verb agreement | Singular/plural subjects (type the verb) | Tricky subjects: everyone, the team (type) | Fix the agreement error (tap + type) |
| 3 | Tense | Past/present/future (type the verb) | Irregular past tense (catch → caught) (type) | Tense with time words (yesterday, tomorrow) (type) |
| 4 | Apostrophes: contractions | Make the contraction (type: do not → don't) | Expand the contraction (type) | its/it's, they're/their/there (choice: homophones) |
| 5 | Apostrophes: possession | One owner (the dog's) (type) | Many owners (the bees') (type) | Plural or possessive? (tap the word that needs an apostrophe) |
| 6 | Verb types | Doing vs saying verbs (sort) | Thinking/feeling verbs (tap) | Relating verbs is/has in descriptions (sort) |
| 7 | Modal verbs | Tap the modal | Strongest to weakest (drag to order) | Choose a modal for the meaning (choice: interpretation) |
| 8 | Paragraphs + review | Tap the topic sentence | Which sentence doesn't belong? (tap) | Review → **post-test** |

### Level 4: 8 weeks

| Week | Topic | Lesson 1 | Lesson 2 | Lesson 3 |
| --- | --- | --- | --- | --- |
| 1 | Complex sentences | Tap the subordinating conjunction | Join with because/when/although (tiles) | Tap the main clause |
| 2 | Dialogue punctuation | Drag the quotation marks | Comma and capital inside dialogue (drag) | Punctuate the speech (type the whole line) |
| 3 | Direct and reported speech | Direct or reported? (choice: conceptual pair) | Change direct to reported (type, from an accepted-answer list) | Change reported to direct (tiles) |
| 4 | Phrases: when, where, how | Tap the prepositional phrase | When, where or how? (sort phrases) | Add a phrase to a sentence (drag) |
| 5 | Tense and meaning | Past/present/future of irregular verbs (type) | Informative texts use present tense (choice) | Fix the tense slip (tap + type) |
| 6 | Linking words | Time connectives: first, then, finally (drag to order) | However / therefore / in addition (drag) | This/that/these/those (type) |
| 7 | Synonyms and antonyms | Type a synonym from a word bank | Type the antonym (un-, dis-, or a new word) | Choose the more precise word (choice: interpretation) |
| 8 | Review | Mixed proofreading: tap the error | Fix-the-sentence challenge (type) | Review → **post-test** |

### Level 5: 8 weeks (NAPLAN year)

| Week | Topic | Lesson 1 | Lesson 2 | Lesson 3 |
| --- | --- | --- | --- | --- |
| 1 | Main and dependent clauses | Tap the main clause | Tap the dependent clause | Move the clause to the front, with a comma (tiles) |
| 2 | Agreement, harder cases | Collective nouns (the team is) (type) | Indefinite pronouns (each, neither) (type) | Compound subjects (Sam and Mia are) (type) |
| 3 | Apostrophes, all cases | Plural possessive (the students') (type) | Names ending in s (James's or James') (type) | Joint possession (the cat and kitten's) (choice) |
| 4 | Commas | After an opening phrase (drag) | Between clauses (drag) | Comma or no comma? (tap where commas belong) |
| 5 | Expanded noun groups | Tap the whole noun group | Build one: number + opinion + size + colour + noun (tiles in correct order) | Adjective groups (as pretty as…) (tap) |
| 6 | Modality and softening | Tap the modal words | Rank certainty from low to high (drag) | Bare assertion vs softened (choice: interpretation) |
| 7 | Sentence openers + suffixes | Tap the best sentence opener (choice) | Verb → noun with -tion/-ment (type) | Less common plurals (cactus → cacti) (type) |
| 8 | Review | NAPLAN-style mixed set | Proofread a short paragraph (tap + type) | Review → **post-test** |

### Level 6: 8 weeks

| Week | Topic | Lesson 1 | Lesson 2 | Lesson 3 |
| --- | --- | --- | --- | --- |
| 1 | Embedded clauses | Tap the embedded clause | who / which / that (type) | Combine two sentences with an embedded clause (tiles) |
| 2 | Elaborated tenses | Continuous: is/was/will be running (type) | Perfect: has/had/will have finished (type) | Name the tense (choice: conceptual set) |
| 3 | Precise verbs and adverb groups | Choose the precise verb (cut → slice) (choice) | Tap the adverb group | Add an adverb group (drag) |
| 4 | Commas, all uses | Lists and clauses (drag) | After a dependent clause (drag) | Commas in dialogue (type the line) |
| 5 | Agreement and apostrophes refresh (3LA06, 3LA11, 5LA09) | Hard agreement cases (type) | Possession, all cases (type) | Proofread for agreement and apostrophes (tap + type) |
| 6 | Cohesion | Track the chain: tap every word that refers to the main character | Repetition for effect (choice) | Word associations (sort) |
| 7 | Noun groups and verb groups refresh (5LA06, 6LA06) | Expand the noun group (tiles) | Tap the verb group | Build a sentence with both (tiles) |
| 8 | Review | Mixed sentence-types set | Proofread a paragraph | Review → **post-test** |

### Level 7: 8 weeks (NAPLAN year)

| Week | Topic | Lesson 1 | Lesson 2 | Lesson 3 |
| --- | --- | --- | --- | --- |
| 1 | Sentence types | Simple, compound, complex, compound-complex (choice: conceptual set) | Build a compound-complex sentence (tiles) | Tap each clause |
| 2 | Agreement and pronouns (NAPLAN refresh) | Hard agreement cases (type) | Pronoun reference (tap) | Proofread for agreement (tap + type) |
| 3 | Tense consistency | Spot the tense slip (tap) | Fix it (type) | Keep one tense across 3 sentences (type) |
| 4 | Apostrophes and commas (NAPLAN refresh) | Possession, all cases (type) | Commas between clauses (drag) | Mixed proofreading |
| 5 | Colons and brackets | Colon before a list or explanation (drag) | Brackets for extra information (drag) | Colon, bracket or comma? (choice) |
| 6 | Academic and technical words | Tap the academic word (factor, issue, hypothesise) | Everyday or technical meaning? (choice) | Modality refresh: rank modals (drag) |
| 7 | Cohesion and editing | Tap the topic sentence or concluding paragraph (choice) | Sentence openers and text connectives (drag) | Cut the unnecessary repetition (tap words to remove) |
| 8 | Review | Colons and brackets in a passage (proofread) | Mixed set across Levels 3–7 | Review → **post-test** |

### Level 8: 8 weeks

| Week | Topic | Lesson 1 | Lesson 2 | Lesson 3 |
| --- | --- | --- | --- | --- |
| 1 | Clause structures | Tap the embedded clause | Combine for concision (tiles) | Which version is clearer? (choice: interpretation) |
| 2 | Nominalisation | Verb → noun (type: decide → decision) | Rewrite a clause as a noun group (tiles) | Effect on tone (choice: interpretation) |
| 3 | Semicolons | Join related clauses (drag) | Semicolons in complex lists (drag) | Semicolon, comma or full stop? (choice) |
| 4 | Dashes, colons, brackets | Dash for emphasis or an interruption (drag) | Choose the mark (choice) | Punctuate the sentence (type) |
| 5 | Academic vocabulary | Formal or informal? (sort) | Swap a casual word for an academic one (type, from a word bank) | Cut redundancy (tap to remove) |
| 6 | Building strong paragraphs | Order a claim, evidence and explanation (drag) | Tap the evidence sentence | Best quotation for the claim (choice: interpretation) |
| 7 | Active and passive voice | Active or passive? (choice: conceptual pair) | Change active to passive (tiles) | Terse or elaborate: effect on tone (choice: interpretation) |
| 8 | Review | Punctuation across Levels 6–8 in a passage (proofread) | Mixed proofreading | Review → **post-test** |

---

## 6. How each skill is auto-marked

### 6.1 Task types, from youngest to oldest

| Task type | What the student does | Marked how | Exists today? |
| --- | --- | --- | --- |
| **Tap the word** (NAPLAN "hot-text") | Taps one or more words in a sentence (the noun, the error, every pronoun) | Exact set of tapped word positions | **New.** Similar to `NumberLineTap` / `ClickableDots`. |
| **Drag the mark** | Drags `,` `.` `?` `'` `" "` `:` `;` into gaps between words | Exact gap positions and marks | **New.** |
| **Word tiles** (build a sentence) | Puts word tiles in order, or joins sentences with a conjunction tile | Exact order, or any order from an accepted list | **New**, with a similar pattern to `NumberOrder` |
| **Sort** | Drags words or phrases into bins (noun / verb / adjective) | Each item in its bin | **Reuse** the Level 7 `sorter` |
| **Typed word** | Types one word (past tense, contraction, plural, nominalisation) | Exact match after tidying | **Reuse** `text` answers |
| **Typed sentence** (fix it) | Retypes a sentence with the error fixed | Exact match after tidying, against an accepted-answer list | **Reuse** `text`, with stricter marking rules (below) |
| **Choice** | Picks an answer | Exact choice | Exists. Use **only for interpretation** (effect, tone, best word) or fixed conceptual sets (simple/compound/complex, simile/metaphor, active/passive), the same way Level 8 maths uses "Rational / Irrational". |

### 6.2 How typed answers are compared

These are not new rules. Pass marks and progression stay exactly the same. They are settings on
each question that decide how a typed answer is checked, which matters more for sentences than
for numbers.

- **Capitals and punctuation count** whenever they are the skill being tested. The usual "ignore
  case" tidying must be switched off for those questions.
- **Treat curly and straight apostrophes and quotes as the same** (’ = ', “ = "). iPads insert
  curly ones automatically.
- **Turn off iPad autocorrect, auto-capitalise and spell-check** on grammar input boxes
  (`autocapitalize="off"`, `autocorrect="off"`, `spellcheck="false"`). Otherwise the iPad fixes
  the sentence for the child, or "fixes" a correct answer into a wrong one.
- Squash extra spaces. Accept one or two spaces after a full stop.
- "Fix the sentence" questions must have **exactly one error** and a short **accepted-answer list**.
  Never mark free rewriting.

### 6.3 Hard to auto-mark, and the workaround

| Skill | Problem | Workaround |
| --- | --- | --- |
| Open writing (LY06), paragraphs (3LA04, 8LA04) | No single right answer | Tap the topic sentence, order the sentences into a paragraph, remove the sentence that doesn't belong, or pick the best evidence (choice: interpretation) |
| Direct → reported speech, active → passive | Several correct wordings | Word tiles (only one order is valid), or a typed answer checked against an accepted list |
| Tone, effect of nominalisation | Judgement | Choice items. Allowed under the "interpretation only" rule. |
| Synonyms and precise vocabulary | Many valid words | Give a word bank, then type or tap from it |
| Speaking, listening, images, handwriting | Not grammar, and can't be auto-marked | Out of scope for this realm |

### 6.4 Read-aloud for grammar

AGENTS.md requires read-aloud on every prompt, and Miranda's voice gives Ground and Level 1 access
to everything. Grammar needs three extra rules:

1. **Punctuation questions must be narrated flat.** Miranda must not sound like she is asking a
   question when the task is "add the question mark", and must not pause where the missing comma
   goes. Those clips need a "neutral read" direction.
2. **"Tap the error" or proofreading sentences:** read the sentence as written, or say "this
   sentence has a mistake" without reading the wrong word aloud. Agree which approach to use.
3. **Use fixed banks of authored sentences, not randomly generated ones.** Every sentence then
   gets a pre-recorded clip through the `voice:clips` pipeline. Maths questions can be generated
   from numbers; grammar sentences can't be generated safely and still sound natural.

### 6.5 Assessment framework quotas

The framework caps selected-response (choice) items at Ground 50% and falling to Level 6 5% (of 20).
**Open question:** does "tap the word in a sentence" count as selected or as constructed? NAPLAN
treats hot-text as its own item type. Suggested rule: it counts as constructed when the student
must tap all and only the correct words in a sentence of six or more words.

---

## 7. Fitting it into the product

- **One realm, same engine.** Use the same program file, week plan, lesson IDs
  (`y3-grammar-w2-l1`), weekly quiz builder, pre-test and post-test routing, XP and teacher
  reporting. The only new parts are the three interactions in 6.1 and the typed-answer rules in 6.2.
- **The realm is mostly built like a new maths realm.** `mathsRealms.ts` and the Gem Vault are
  "maths-only" by design. Decide whether grammar gems and Legends join the same vault (open
  question 3). The registry also assumes 7 Legends for Prep–Year 6, and Runehaven spans 9 levels.
- **Placement.** The level pre-test works as it does in maths (85% moves the student up a test).
  New students start at their school year's level. Ground has a pre-test, as it does in maths.
- **Content volume** is the real cost. 192 lessons need enough authored sentences that weekly
  quizzes don't repeat (roughly 40 or more per lesson). Each level also needs 2 tests × 5 forms
  × 20 questions = 200 assessment items, which is about 1,800 for the whole realm.
- **Spelling is part of Runehaven Peaks** (section 4A). NAPLAN Conventions of Language is half
  spelling, and Miranda makes audio dictation possible, which is NAPLAN's main spelling item
  type. The 35 spelling weeks add 105 lessons, plus a fixed word list and Miranda clips for every
  week.
- **Build order.** Start with Level 3, then Level 5, then Level 2. These are the NAPLAN levels and
  the level that feeds Year 3 NAPLAN, which is what parents and schools are asking about. Then
  build Levels 4 and 6, then 7 and 8, then Ground and Level 1 last, since they are the lightest
  and need the most audio.
- **Wording caution.** "NAPLAN" belongs to ACARA. Using "covers the skills tested in NAPLAN
  Conventions of Language" in marketing is probably fine. Check before calling anything a
  "NAPLAN practice test".

---

## 8. Open questions for Sean

1. **Grammar week counts:** are 4 / 6 / 6 / 8 / 8 / 8 / 8 / 8 / 8 right? Level 7 has the fewest
   grammar codes (five), so it could drop to 6 weeks without its two consolidation weeks.
2. **Spelling weeks:** are the spelling weeks in section 4A right (99 weeks in total for the
   realm)? Should they be spread through each level or come as a block?
3. **Rewards:** do grammar gems, RELIQ cards and Legends join the existing maths collections, or
   get their own literacy vault? How many Legends (9 levels)?
4. **Tap-the-word items:** do they count as constructed answers for the assessment quotas?
5. **NAPLAN timing:** should Levels 3, 5 and 7 offer a short "conventions warm-up" in February and
   March for students who haven't reached those weeks yet?

Settled on 3 December 2026: the Australian Curriculum v9 is the only curriculum used (no state
versions, no content beyond it), the ACARA PDFs are saved as the English source of truth, and
grammar follows the same rules as every other realm. Runehaven Peaks is the realm, and it covers
grammar, punctuation and spelling only.

---

## 9. Things not verified

- The AC v9 codes and wording in section 4 were checked against the ACARA PDFs saved in
  `docs/curriculum/english/`.
- NAPLAN item types, content proportions and proficiency skills come from ACARA's framework
  (updated December 2025) and the proficiency descriptions PDF. Its grammar skill lists by year
  are taken from the "Developing", "Strong" and "Exceeding" descriptions. NAPLAN publishes no
  grammar syllabus for each year.
- The 2027 NAPLAN dates come from NSW and QCAA pages quoted in search results.
- All lesson and week splits are proposals. They are not taken from an existing RELIQ document.
