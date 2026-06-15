# Hours of Life

> *How many hours did that cost you?*

A Chrome extension that scans every web page for prices and injects a calm, frosted-glass badge next to each one — expressing the cost in hours of your life, flat whites, boba teas, or whatever unit keeps you honest.

Built for Australian (AUD) and Chinese (CNY) shoppers. Zero external libraries. No build step.

---

## How to load it (unpacked)

1. Clone or download this repository.
2. Open Chrome and go to `chrome://extensions`.
3. Enable **Developer mode** (toggle, top-right).
4. Click **Load unpacked** and select the `hours-of-life/` folder (the one containing `manifest.json`).
5. The extension icon appears in the toolbar. Click it to open the settings popup.
6. Navigate to any shopping page — badges appear inline next to prices.

> **Note on the icon:** Chrome's support for SVG extension icons varies by version. If the toolbar icon appears blank, open `icons/generate.html` in any browser, download the three PNGs it produces, place them in `icons/`, and update `manifest.json` to reference `icon16.png`, `icon48.png`, and `icon128.png`.

---

## Testing it quickly

| URL | What to check |
|-----|---------------|
| Any product page (e.g. JB Hi-Fi, Apple AU, JD.com) | Badges appear next to price strings |
| A page with `$` and `¥` prices | Both are detected |
| The popup | Region toggle swaps AU ↔ CN defaults; live preview updates instantly |
| Toggle **off** in the popup | All badges hide; re-enabling restores them |
| Change **hourly wage** | All badge values update in-place without page reload |

---

## Files

```
hours-of-life/
├── manifest.json        MV3 manifest
├── icons/
│   ├── icon.svg         Extension icon (hourglass motif)
│   └── generate.html    Tool to export icon16/48/128.png if needed
└── src/
    ├── content.js       Price detection + badge injection (single CONFIG object)
    ├── content.css      Frosted-glass badge + tooltip styles
    ├── popup.html       Settings popup markup
    ├── popup.js         Popup logic + live preview
    └── popup.css        Popup styles (same calm frosted aesthetic)
```

---

## Supported price formats

| Example | Matched as |
|---------|-----------|
| `$1,299.00` | AUD or CNY depending on region setting |
| `A$49` · `AU$49` · `AUD 49` | Australian dollar |
| `¥18` · `￥1,299` · `RMB 25` · `CNY 10` | Chinese yuan |
| `25元` · `18块` | Chinese yuan (suffix form) |

---

## Display units

| Key | Label | Default price | Region |
|-----|-------|--------------|--------|
| `hours_of_life` | ⏱️ hours of life | computed from your wage | any |
| `flat_white` | ☕ flat white | A$5 | AU |
| `schooner` | 🍺 schooner | A$9 | AU |
| `boba` | 🧋 奶茶 | ¥18 | CN |
| `takeout` | 🥡 一顿外卖 | ¥25 | CN |
| `custom` | 🛍️ (you define) | your price | your region |

**Roll-up rules for `hours_of_life`:**
- < 1 hour → shows minutes (`≈ 45min`)
- 1–8 hours → `≈ 2.6h of life`
- 8–40 hours → `≈ 3.2d of life` (days = hours ÷ 8)
- 40+ hours → `≈ 1.3w of life` (weeks = hours ÷ 40)

---

## CONFIG object

All behaviour lives in the `CONFIG` object at the top of `src/content.js`. Every key is user-overridable via the popup and persisted to `chrome.storage.sync`.

```js
const CONFIG = {
  region: 'AU',             // 'AU' | 'CN'
  hourlyWageAfterTax: 25,   // AUD default (CN default: 30 CNY)
  displayUnit: 'hours_of_life',
  enabled: true,
  UNIT_PRESETS: { /* ... see content.js ... */ }
};
```

To add a new built-in preset, add an entry to `UNIT_PRESETS` in `content.js` and add the corresponding button in `popup.js`'s `UNIT_PRESETS` mirror.

---

## TODOs / future work

- **FX conversion** — hook marked `// TODO (v2)` in `content.js → computeValue()`. Plug in an exchange-rate API to convert page prices to the user's region currency before dividing.
- **Per-site enable/disable** — hook marked `// TODO (v2)` in `content.js → CONFIG`. Add a `siteMap` key and check `location.hostname` before scanning.
- **Shrinkflation / unit-price detection** — detect "per 100g" or "per unit" prices and annotate them separately.
- **PNG icon fallback** — open `icons/generate.html` to export properly-sized PNGs for older Chrome builds.
