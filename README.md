# Universal Brief Builder

**Build, check and export expert briefs for Pin 0 and PHD Gatlin, in your browser.** One format for Pin 0 chambers, PHD Gatlin cartridges and 14-cartridge belts. Nothing is uploaded; it works offline once the page has loaded.

**Use it:** https://indicaindependent.github.io/brief-builder/

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/builder-dark.png"><img src="docs/assets/builder-light.png" alt="The brief builder: a form on the left, and a live check, preview and save panel on the right" width="1280"></picture>

## What it makes

| Format | What it is | Slots |
| --- | --- | --- |
| `pin0-pack/1` | A Pin 0 chamber (magazines of six) | 01-06 |
| `pin0-pack/2` | A PHD Gatlin cartridge: adds the expert's stack, care level, red flags, referrals and SMART TTL freshness | 01-14 |
| `pin0-belt/1` | A PHD Gatlin belt: 14 cartridges, each linked by the SHA-256 of its file | 14 |

Every shipped Pin 0 chamber pack still passes unchanged; the tests check all 12.

## The rules it checks
- **Care levels** for cartridges: *navigator* (explains, prepares, refers), *coach* (skills and plans) or *tool* (documents and checklists). A cartridge never diagnoses or prescribes.
- **High-risk cartridges** (health, law, money, safety) must list red flags that trigger a referral, and which professionals to refer to.
- **SMART TTL:** a cartridge is FRESH for 0-23 days after its last refresh, EXPIRING at 24-30, and EXPIRED after 30. PHD Gatlin never refuses to answer because of age: it warns, and refreshes itself when online. A refresh must say what it added.
- At least 6 test questions per cartridge (1 per Pin 0 chamber), and every source must be an `https://` link.

## Files
- `index.html`, `app.js`, `styles.css`: the builder (no dependencies, no outside requests).
- `validate.js`: the checks, shared by the browser and the tests.
- `schema/pin0-pack.schema.json`, `schema/pin0-belt.schema.json`: the same rules as JSON Schema (draft 2020-12), for any other tool.
- `examples/format-example.cartridge.json`: a Pin 0 chamber carried into `pin0-pack/2`.
- `tests/`: `node --test tests/*.test.mjs`.

## License
Code and schema: Apache-2.0 ([LICENSE](LICENSE)). Briefs you write are yours. The PHD Gatlin belts are published under CC BY 4.0.

Indica Independent Media.
