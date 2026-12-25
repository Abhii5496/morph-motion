# The matching visual style

Use this when the user wants the whole look, or when a new site has no design yet. On a site with its own brand, keep the brand's colours and fonts and borrow only the structure: big quiet type, flat colour panels, large radii, pill buttons.

**Colour.** Calm paper background, one very dark ink, and several loud flat accents used one per section.

| Role | Value |
|---|---|
| Page | `#f5f5f4` |
| Ink and dark sections | `#0d2e30` |
| Muted text | `#4f6364` |
| Soft surface | `#eef0f0` |
| Toolbar | `#081d1f` |
| Action green | `#00b72b` |
| Accents | gold `#f5d451`, aqua `#9de6ec`, lavender `#c88afa`, orange `#fa5d1e`, purple `#a3349b`, navy `#0c324f`, lime `#a3f74e`, pink `#f9ebfa` |

Put dark ink on every light accent and on green; white text only on ink, navy and purple.

**Type.** One friendly geometric sans (Outfit in the original), weight 500 to 600, tight tracking.

| Level | Size | Line height | Tracking |
|---|---|---|---|
| Giant statement | `clamp(3.25rem, 1.6rem + 7.2vw, 9.5rem)` | 1.03 | -0.025em |
| Hero | `clamp(2.125rem, 1.1rem + 3.4vw, 5rem)` | 1.05 | -0.025em |
| Section | `clamp(1.75rem, 1.3rem + 1.55vw, 3.125rem)` | 1.08 | -0.02em |
| Lead text | `clamp(1.0625rem, 1rem + 0.22vw, 1.3125rem)` | 1.4 | -0.015em |

Headings use `text-wrap: balance` and stay between 12 and 22 characters wide. Lead text stays under 46.

**Shape.** Panels 25px on phones and 35px on desktop, cards 18 to 28px, controls fully round. Shadows are wide and faint, tinted with the ink colour: `0 24px 60px rgb(13 46 48 / 0.12)`.

**Layout.** Container 1520px wide with 20px gutters on phones and 40px on desktop. Leave 64 to 112px between sections. Alternate quiet paper sections with one full colour panel, and use one or two dark full-width sections per page.

**Signature details.**

- Slanted band of five solid colour stripes at the bottom of the page, with a faint dot pattern on top.
- Small shapes sitting inside the largest heading, between the words.
- Buttons 48px high on phones and 54px on desktop, lifting 2px on hover.
- Floating toolbar near the bottom, white in the hero and dark afterwards.
- Header that shrinks to a single icon after the first scroll.
