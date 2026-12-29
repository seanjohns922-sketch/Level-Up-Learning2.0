# Art request: Measurelands Ground, Week 5, one picture for each day of the week

**Status:** waiting for Sean to generate the pictures. Code does not draw characters.

## Why

`public/images/measurelands/days-3d/monday.png` to `friday.png` are the same picture: the girl
walking into school. `saturday.png` and `sunday.png` are also the same as each other: the boy kicking a
ball in the park. A child who can't read sees five identical weekday cards. `ART_SPEC.md` section 5
says the days need a colour cue, a position cue and an order cue.

The code now draws the colour band and the 7-dot week trail on every day card
(`lib/measurelands-ground-scenes.ts`, `WEEK_DAYS`). These pictures add the last cue: **a different
routine scene for each day**, with that day's colour as the main colour of the scene.

## Where the files go

Replace these files in place, with the same file names. No code change is needed.

```
public/images/measurelands/days-3d/monday.png
public/images/measurelands/days-3d/tuesday.png
public/images/measurelands/days-3d/wednesday.png
public/images/measurelands/days-3d/thursday.png
public/images/measurelands/days-3d/friday.png
public/images/measurelands/days-3d/saturday.png
public/images/measurelands/days-3d/sunday.png
```

Leave `weekday.png` and `weekend.png` as they are. The Week 5 Lesson 3 guide uses them.

## Rules for all seven

- Match the existing `days-3d` pictures: premium soft 3D animated-film look, warm afternoon light,
  rounded shapes, gentle depth of field, bright but not neon.
- **The same girl in every picture**, the one in today's `monday.png`: about 5 years old, wavy brown
  hair in a high ponytail with a pink bow, big brown eyes, warm smile. Keep her face, hair and bow the
  same in all seven. On weekdays she wears the same school uniform (blue cardigan, white collar, navy
  skirt, white socks, black shoes). On the weekend she wears casual clothes.
- Square, 1254 × 1254 or bigger, PNG.
- She is the clear subject, in the middle, and takes up about half the frame. Keep the background simple.
- **No text of any kind**: no day names, no letters, no numbers, no signs, no calendars with writing,
  no clocks, no UI, no frames, no dots. The app draws the label, the colour band and the week trail.
- Each day's colour must be the main colour in the scene (clothing accent, big props, walls or sky
  objects), so the picture matches the card's colour band. Use the hex as a guide. It doesn't have
  to match exactly, but it must read as that colour at a glance.
- The settings should look Australian: gum trees, a covered outdoor learning area (COLA), a
  brick primary school, an oval, Australian birds (rainbow lorikeets, magpies). Avoid snow and
  American school buses.
- Weekdays are at school. The weekend is away from school.

## Day colours (from the code)

| Day | Colour | Hex |
|---|---|---|
| Monday | blue | `#0072B2` |
| Tuesday | orange | `#E69F00` |
| Wednesday | green | `#00845F` |
| Thursday | pink | `#CC79A7` |
| Friday | yellow | `#F0E442` |
| Saturday | sky blue | `#56B4E9` |
| Sunday | red | `#C8501A` |

The colours come from the Okabe–Ito palette, so children with colour blindness can still tell them
apart. They do not run in rainbow order, so a child can't work out the order of the days from the
colours alone.

## Prompts

Each prompt stands on its own. Paste it as it is, and attach today's `monday.png` as the character
reference.

### Monday: arriving at school (blue `#0072B2`)

> Premium soft 3D animated-film illustration, square format. A cheerful 5-year-old girl with wavy brown hair in a high ponytail with a pink bow, big brown eyes, wearing a blue school cardigan with a white collar, navy skirt, white socks and black shoes, walks happily through the open front gate of an Australian primary school in the morning, waving goodbye over her shoulder, with a bright blue backpack. Behind her: a red-brick school building with big blue doors, a blue painted gate, gum trees, a magpie on the fence. Deep blue (#0072B2) is the main colour of the scene: backpack, doors, gate, uniform. Warm morning sunlight, soft shadows, gentle depth of field, clean simple background, she is the clear subject in the centre. No text, no letters, no numbers, no signs, no clocks, no UI, no border.

### Tuesday: the school library (orange `#E69F00`)

> Premium soft 3D animated-film illustration, square format. The same cheerful 5-year-old girl (wavy brown hair, high ponytail, pink bow, big brown eyes, blue school cardigan with white collar, navy skirt) sits on a big round orange beanbag in a cosy Australian primary-school library, holding open a large picture book with only pictures on the pages, smiling with wonder. Low wooden shelves of colourful books with plain spines and no writing, an orange rug, warm lamp light. Orange (#E69F00) is the main colour of the scene: beanbag, rug, book cover, cushions. Soft warm light, gentle depth of field, clean simple background, she is the clear subject in the centre. No text, no letters, no numbers, no writing on books or posters, no signs, no UI, no border.

### Wednesday: sport on the oval (green `#00845F`)

> Premium soft 3D animated-film illustration, square format. The same cheerful 5-year-old girl (wavy brown hair, high ponytail, pink bow, big brown eyes) wears a green school sport polo shirt, navy shorts and sneakers, and runs joyfully across a green school oval holding a red relay baton, with green marker cones on the grass and gum trees at the edge of the oval. A bright sunny Australian school sports afternoon. Green (#00845F) is the main colour of the scene: polo shirt, cones, grass, trees. Soft shadows, gentle depth of field, clean simple background, she is the clear subject in the centre. No text, no letters, no numbers on clothing, no scoreboards, no signs, no UI, no border.

### Thursday: art class (pink `#CC79A7`)

> Premium soft 3D animated-film illustration, square format. The same cheerful 5-year-old girl (wavy brown hair, high ponytail, pink bow, big brown eyes, blue school cardigan with the sleeves pushed up, covered by a pink art smock) paints a big flower picture at a child-height easel in a bright Australian classroom art corner, holding a chunky paintbrush, with pink paint splashes on her smock and pots of paint beside her. Pink (#CC79A7) is the main colour of the scene: smock, paint pots, flowers in the painting, easel tray. Soft daylight from a window, gentle depth of field, clean simple background, she is the clear subject in the centre. No text, no letters, no numbers, no writing on the painting or walls, no UI, no border.

### Friday: fruit break under the shade sail (yellow `#F0E442`)

> Premium soft 3D animated-film illustration, square format. The same cheerful 5-year-old girl (wavy brown hair, high ponytail, pink bow, big brown eyes, blue school cardigan with white collar, navy skirt) sits on a bench under a bright yellow shade sail in an Australian school playground, happily biting a slice of fresh fruit, with an open yellow lunchbox full of banana, pineapple and apple slices beside her. Sunny end-of-week mood, gum tree and a rainbow lorikeet nearby. Yellow (#F0E442) is the main colour of the scene: shade sail, lunchbox, fruit, bench. Warm sunshine, soft shadows, gentle depth of field, clean simple background, she is the clear subject in the centre. No text, no letters, no numbers, no signs, no UI, no border.

### Saturday: the park and the swings (sky blue `#56B4E9`)

> Premium soft 3D animated-film illustration, square format. The same cheerful 5-year-old girl (wavy brown hair, high ponytail, pink bow, big brown eyes) in casual weekend clothes, a sky-blue T-shirt and denim shorts with sneakers, laughs as she swings high on a playground swing in a sunny Australian local park, with a sky-blue slide and a clear blue sky with a few soft clouds, gum trees and green grass. No school uniform and no school buildings. Sky blue (#56B4E9) is the main colour of the scene: T-shirt, slide, swing seat, sky. Bright weekend morning light, soft shadows, gentle depth of field, clean simple background, she is the clear subject in the centre. No text, no letters, no numbers, no signs, no UI, no border.

### Sunday: family time at home (red `#C8501A`)

> Premium soft 3D animated-film illustration, square format. The same cheerful 5-year-old girl (wavy brown hair, high ponytail, pink bow, big brown eyes) in a cosy red jumper and leggings sits at a backyard picnic table on a red-and-white checked tablecloth, helping make pancakes with a grown-up family member whose face is out of frame or turned away. She holds a mixing bowl and smiles. Behind her is an Australian backyard with a veranda, a lemon tree and a red watering can. Relaxed, calm Sunday mood, with no school uniform and no school. Red (#C8501A) is the main colour of the scene: jumper, tablecloth, watering can, bowl. Warm late-morning light, soft shadows, gentle depth of field, clean simple background, she is the clear subject in the centre. No text, no letters, no numbers, no signs, no UI, no border.

## Checks before the files go in

- Put all seven side by side. Each should be easy to tell apart by its scene and its main colour,
  with the same girl in all of them.
- There is no text anywhere. Zoom in on books, posters, shirts and signs.
- The weekday pictures are clearly at school, and the weekend pictures are clearly not.
- Run `md5 -q public/images/measurelands/days-3d/*.png`. No two day files should match.
- Open a Week 5 lesson and check that each card's picture matches its colour band.
