# Revamping an existing site

Follow this whenever the user wants a site revamped, redesigned, rebuilt or "made better", whether they give a link or the work happens inside the site's own folder. The order is fixed: **analyse all of it, suggest, wait for a yes, then build.** Changing one page before seeing the others leads to a site that no longer matches itself.

## 1. Analyse the full website

**Find what there is to look at**

- In the site's repository or folder: read the project's instructions, the framework and its version, the routes, shared layout, components, styles, existing animation code and the content source. Start the project the way it is meant to be started and survey the local address too. Code alone does not show how it looks.
- With only a link: survey the link. The code is not available, so say which findings are guesses.
- With both: survey the running copy and compare it with the live site, because they can differ.

```bash
node scripts/survey.mjs https://example.com --out /tmp/survey-example
```

It follows the site's own links and its sitemap, names sitemap pages that nothing links to, opens each page, scrolls through it, and records the sections, headings, fonts, colours, corners, repeated groups, forms, existing motion, errors and broken pictures. It takes desktop pictures of every page and phone pictures of the first four. If an opening animation covers the page, it waits up to 12 seconds for it to end. It never submits forms and skips links that log out, delete or change something.

| Option | Use |
|---|---|
| `--pages 40` | larger sites |
| `--alike 3` | open more of the pages that share a pattern, such as blog posts |
| `--limit 240` | more seconds for large or slow sites |

Read the list of pages that were not opened. In a repository, compare it with the routes and open the missing ones by hand. Pages behind a login need the user: ask them to sign in or for a test account made for this, and otherwise say that these pages were not seen.

**Look at every picture**, then judge each page:

1. What is this page for, and what should a visitor do on it?
2. What works and must stay? Good wording, search ranking pages, familiar navigation, brand colours.
3. What is weak: unclear first screen, equal-looking sections, crowded or empty areas, poor contrast, inconsistent spacing, corners or type, slow or missing pictures, phone problems?
4. What moves now, and does it help?

Also run `scripts/check.mjs` on the main pages to list the faults that already exist.

## 2. Suggest the changes

Write the suggestions before touching any file. Short, in plain words, ordered by how much each one helps:

1. **What I looked at:** number of pages, and what could not be seen.
2. **What to keep.**
3. **What holds the site back:** three to six points, each naming the page and section where it shows.
4. **Suggested changes, page by page.** For each: what it is now, what it becomes, which effect from `effects.md` is used if any, and why it suits that content. Include layout, text hierarchy and consistency, not only animation. Leave sections alone where change would not help.
5. **The big moment:** the one scene people will remember, and where it goes.
6. **Shared rules for all pages:** colours, type sizes, corners, spacing, motion pace.
7. **Order of work and risks:** what comes first, and anything touching addresses, page titles, forms, tracking or payments.

Pick the ideas section by section from different sites in `references/studies/index.md`, not one site's whole design, and name the source next to each suggestion. Record any reference site the user gave and use it for the sections it suits. If the user asks for one site's style throughout, do that instead. See "Mix sections" in `improve.md`.

End with the choices that are the user's: whether to go ahead with all of it or a part, and whether visitors who set "reduce motion" get a still version. If they already said to go ahead without asking, still show the suggestions, then continue.

## 3. Build after the yes

- Work on a separate branch or copy when the project uses version control.
- Do the shared rules first, then page by page, starting with the most visited.
- Keep addresses, page titles, headings that rank in search, form behaviour, tracking and content unless the user agreed to change them.
- After each page, run the check and repair loop in `improve.md`.
- At the end, survey again and put the before and after pictures side by side. Every page must look like the same site.
