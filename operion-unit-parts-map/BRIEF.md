# Unit parts map: brief for Claude Code

Goal: show the parts installed on a unit as pins and lines on a photo of that unit, in place of a plain table. This folder is a working HTML mockup. Use it as the reference for behaviour and layout, not as production code.

## Run it

Open `index.html` in a browser. There is no build step. Fonts need internet; everything else is local.

| File | What it is |
|---|---|
| `index.html` | Layout, styles and behaviour |
| `parts.js` | Sample data: parts, pin positions, photos. Edit this first |
| `unit.webp` | AK photo with the background removed |
| `gearbox.svg` | Placeholder diagram until the opened gearbox photo arrives |
| other `.webp` | Part photos cut from the unit photo |

All part codes, dates, conditions and lifespans are invented samples.

## Behaviour to keep

1. A switch shows External or Internal parts. Internal fades the unit photo.
2. Each part has a photo box, a line and a pin. Tapping the pin or the box selects it and shows its photo, code, install date, time on unit and remaining life.
3. Tapping an assembly's pin (Gearbox) opens a second view with its own image, pins and lines. Tapping its box selects it and shows an Open button. "Back to unit" returns with the assembly selected.
4. An assembly takes the worst condition of itself and everything inside it. A worn gear set turns the Gearbox pin red.
5. Conditions: Good, Due soon (over 85% of expected life), Replace (at or past expected life), No lifespan set. Never show Good when no lifespan is set. The 85% threshold is a placeholder: use the existing maintenance rule if there is one.
6. A part without a photo says "No photo".
7. Two levels only: unit > assembly > part. Record only what is replaced or stocked separately.

## Pin positions

`x` and `y` are percentages of the image, so pins hold their place at any size. Start each unit from its platform's default layout (M4, AK, Hi-Capa, VSR-10), then allow a per-unit adjustment.

## Check in the backend before building

Evidence tags: [D] stated in a document, [?] unknown. Nothing here was read from source, so confirm it all in the repo. The code wins over this brief.

- [D] `airsoft_units`, `airsoft_unit_parts`, `part_condition_history` and `parts.expected_lifespan_days` exist (blueprint, 10 July 2026).
- [?] Does `airsoft_unit_parts` record the position on the unit (such as motor or hop-up)?
- [?] Does it have a link to a containing assembly? If not, propose a nullable `parent_unit_part_id`. Moving a gearbox to another unit must move its children and keep their history.
- [?] Is there an endpoint that returns a unit's installed parts with install date and condition?
- [?] Is there image storage for one photo per unit, one per part in the catalogue, and one per opened assembly?

Follow `CLAUDE.md` for any migration. `AirsoftUnit` is due to be renamed `ServiceableUnit`, so keep labels in `theme/strings.ts` and avoid new airsoft-specific names.

## Building it in operion-mobile

- Expo and React Native: draw lines with `react-native-svg` (check whether it is already installed) and place pins as absolutely positioned `Pressable`s with 44pt targets.
- Use the real `theme/tokens.js`. The colours in this mockup were matched by eye.
- Reuse the existing `Chip` for condition.

## Scope

First version: read-only, one or two platforms, for the February 2027 demo.

Later: replacing a part from its pin (deducts stock and records the old part's condition), dragging pins, automatic background removal. Writes wait for the permission matrix.

Open question for Blitz: are gears replaced one at a time or as a set? The mockup assumes a set.

## First prompt for Claude Code

> Read BRIEF.md and open index.html to see the behaviour. Answer the backend questions from the source code, tagging each answer with its evidence tier. Then give me a plan for the read-only version. Do not write code yet.
