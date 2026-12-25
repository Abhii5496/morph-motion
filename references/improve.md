# Studying sites and improving

Contents: [record a site](#record-a-site), [read the recording](#read-the-recording), [mix sections](#mix-sections), [build from a reference](#build-from-a-reference), [prove it and fix it](#prove-it-and-fix-it), [improve the skill](#improve-the-skill)

Needs Node 22 or newer and Chrome. Set `CHROME` to the browser's path if it is not found.

## Record a site

```bash
node scripts/study.mjs https://example.com --out /tmp/study-example
```

It opens the site in a hidden browser, films the opening, scrolls step by step like a person, hovers a few controls, and watches every element that changes. Results:

| File | Shows |
|---|---|
| `opening.jpg` | frames of the first seconds with their time |
| `scroll.jpg` | each scroll step twice: while moving and at rest |
| `hover.jpg` | three moments after the pointer enters a control |
| `report.json` | per element: what drives it, how long, how far, first, middle and last values; browser animations with duration and easing; page facts and frame timing |

Options: `--width 375` for phones, `--steps 30` for long pages, `--load 9000` for long openings, `--limit 90` for heavy sites. `cutShort: true` means the end of the page was not seen. Run at most two or three at once.

`longestMove` is the longest unbroken stretch of change and is closest to the real duration; `firstToLast` includes waiting. Sites that scroll inside a fixed box report "time" even when scrolling drives them, so check the pictures. If only a loader was filmed, record again with `--load 15000 --limit 90`.

Sites drawn on a canvas show in the pictures but not in the measurements. Say that they were judged by eye. Frame timing in a hidden browser is rough; compare runs with each other and do not quote it as the site's real speed.

## Read the recording

Look at all pictures first, then use the numbers to explain them. For each move that matters, write down:

1. **What becomes what.** The shape before, the shape after, and what they share.
2. **What drives it.** Time, scroll, scroll with easing after it, or the pointer.
3. **How much.** Distance, scale, blur, corner radius, stagger, taken from `report.json`.
4. **Which moment sells it.** Usually one frame in the middle.
5. **The rhythm.** Which sections are loud and how much quiet sits between them.

If a move is unclear, record again at more steps or on a phone width. Do not guess.

## Mix sections

The default for every page or site: pick section by section from several studied sites, never one site's full design. A page that follows one site from top to bottom looks like a copy of it, and its sections were chosen for someone else's content.

1. List the user's sections and what each must do for the visitor.
2. For each one, open "Pick by section" in `studies/index.md` and take the idea that suits its content best. Read that site's note for the measurements. A section can also stay quiet, or use an effect that came from no site.
3. Aim for at least three different sources on a full page, and no more than two loud sections from the same site. For a single section, one source is fine.
4. Connect them, so the mix reads as one site:
   - **One thread** that returns across the page, such as a frame, a line, a shape or one object.
   - **One look:** the user's own colours, type, corners and spacing on every borrowed idea.
   - **One motion feel:** the same springs, easing and stagger, whatever the source used.
   - **Linked neighbours:** the end of one section leads into the start of the next, by a shared shape, colour or direction. If two ideas clash side by side, change one.
   - **One big moment.** The rest support it.
5. Show the mix in the plan as a short table: section, idea, source, and what links it to the next section.

**The user decides.** If they name a site for a section, use it there. If they want one site's style throughout, follow that site's style and motion for the whole page, still with their own content and brand and within the limit below. Do not argue for mixing. When they only share a link without saying how to use it, mix, take from it the sections it does best, and say so in one line.

## Build from a reference

When the user gives a website as a reference, do this without being asked for each step:

1. Record it at 1280 and 375 wide and read the recording.
2. Decide which sections it should inspire (see "Mix sections"); fill the others from other studies. Then map each chosen move to an effect in `references/effects.md`. Where nothing fits, make a new effect in the phase form.
3. Match the feel through options: put the measured distance, range and stagger into `data-*` values. Keep the user's own colours, type, pictures and words.
4. Build in the order given in `SKILL.md`.
5. Record the result with the same command and lay both `scroll.jpg` sheets side by side. For the sections taken from this site, compare the order of events, the distance moved, the middle shapes and the pace. Adjust and record again until the difference is a choice and not an accident.
6. Prove it with the check below.

Recreate the idea, never the site. Do not copy its code, pictures, wording, logo or exact layout.

## Prove it and fix it

```bash
node scripts/check.mjs http://localhost:3000 --out /tmp/check
```

It scrolls the page down and up at phone, tablet and desktop widths and lists sideways scroll, cut or overlapping text, siblings that are slightly out of line, content that stays hidden, moves that do not reverse, layout jumps, console errors and missing pictures.

The exit code says how it ended:

| Code | Meaning |
|---|---|
| 0 | complete, no faults |
| 1 | faults found |
| 2 | no faults found, but the check was cut short: run it again with a higher `--limit` |

Use `--limit 90` for long pages. The script does not try hover, clicks, open menus or dialogs, fixed bars, overlapping words inside one heading, or canvas text, so check those by hand.

Then repair without waiting to be told:

1. Open the pictures as well as the list. Some faults only show in the middle of a move.
2. Fix the cause, not the symptom: look it up in `references/pitfalls.md` first.
3. Run the check again at every width, because a fix for one often breaks another.
4. Repeat until it is clean. If the same fault survives three attempts, replace that effect with a simpler one and tell the user.
5. Finish with the manual list in `SKILL.md`. It covers what the script cannot.

Report what was checked, what was fixed and what is still open. Never call a run clean if it was cut short.

## Improve the skill

Everything learned lives in `references/studies/`: one short note per site and `index.md` listing them all. Before building something new, look there for an idea that suits the content.

For each round:

1. Choose sites that are not in `index.md` yet.
2. Record and read each one. Write its note in the same format as the others, add its row, and add its best sections to "Pick by section" in `index.md`. Note what each section is for, so it can be picked on its own.
3. Compare its moves with `references/effects.md`. Most are already covered; say so and move on.
4. Add an effect only if ordinary sites could use it, it was seen on two studied sites or is clearly strong, and it can be drawn from one number so that it reverses. One good effect per round is plenty. The rest stay on the candidates list.
5. Back up the skill folder. Write an original version in `assets/core/`, add it to the demo, to `references/effects.md` and to the table in `SKILL.md`, then run `scripts/build.sh`.
6. Run `scripts/check.mjs` on the demo. Keep the change only if it is clean; otherwise restore the backup and leave the idea as a candidate.
7. Mark it `added` in `index.md`. If something went wrong on the way, add the lesson to `references/pitfalls.md`.

Keep the skill small. If a new effect does the same job as an old one, keep the better one.
