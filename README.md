# Morph motion

A reusable motion system for websites, packaged as a skill. Nothing just appears; it becomes something else. Pills open into panels, words flow in, photos fan out, cards pile up, and everything runs backwards when you scroll up.

## What it does

- Adds tested, reversible effects to plain HTML, WordPress, Webflow, Vue, Svelte, Astro, React and Next.js sites
- Analyses a whole existing site and suggests changes before building
- Studies a reference site and recreates its ideas with your own content
- Checks the finished page at phone, tablet and desktop widths for layout and motion faults

## Install

Copy this folder into your skills folder and keep the name `morph-motion`. Then ask for something like "add morph animations to this page" or type `/morph-motion`.

## See the demo

```bash
python3 -m http.server 8080 -d assets
```

Open `http://localhost:8080/demo/`.

## Tools

These need Node.js 22 or newer and Chrome. Each one takes a page address.

| Command | Purpose |
|---|---|
| `node scripts/survey.mjs <url>` | look through every page of a site |
| `node scripts/study.mjs <url>` | record how one page moves |
| `node scripts/check.mjs <url>` | find layout and motion faults |
| `scripts/build.sh` | rebuild `assets/js` after changing `assets/core` |

## What is inside

| Folder | Contents |
|---|---|
| `SKILL.md` | the instructions, start here |
| `assets/` | effect code, styles, React version and demo |
| `references/` | effect guide, pitfalls, style guide, revamp steps |
| `references/studies/` | notes on award-winning sites and ideas by section |
| `scripts/` | the tools above |

Tested in Chrome only. Safari, Firefox and real phones have not been checked.

## License

[MIT](LICENSE)
