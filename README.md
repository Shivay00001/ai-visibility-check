# AI Visibility Check — Does ChatGPT Recommend You?

Free tool by VisionQuantech. **Live:** https://apps.visionquantech.com/ai-visibility-check/

## What it does

1. **Your business** — name, niche (dental, gym, restaurant, salon, real estate, clinic, ecommerce, other), city/country.
2. **8 customer questions** — generated per niche from rule-based templates, editable. These are the questions customers actually ask AI.
3. **Run the check** — for each of ChatGPT, Gemini, Perplexity, Claude: copy the prompt, paste it into that AI, paste each answer back. Mention badges auto-detect your business name (case-insensitive, word-boundary, with manual override per answer).
4. **Score & fixes** — mention score X/32, verdict tiers (Invisible 0–4 / Partially visible 5–15 / Visible 16–24 / Dominant 25+), per-AI breakdown, sources the AIs cited, and a ranked fix checklist. Copy/download the report.

## Honest by design

This tool does **not** query the AIs itself — no tool can without their keys. It builds the questions, gives you the copy-paste prompt, and scores the real answers you paste back. That is the real check. (VisiRank, our [AI Visibility Tracker](https://apps.visionquantech.com/ai-visibility-tracker/), simulates answers instead — a different tool for the same goal.)

Everything runs in the browser. Business details and pasted answers are saved to localStorage only and never sent anywhere. $0 stack, no keys, no signup.

## Files

- `index.html` — the app (single page, loads `logic.js`)
- `logic.js` — pure logic: question templates, mention detection, scoring, source extraction, fixes
- `test_pure.js` — node pure-logic suite (67 tests)
- `test_sim.py` — runs the node suite + inline-script syntax check
- `test_live.py` — curl checks against the live deployment

## Tests

```bash
python3 test_sim.py   # 67/67 pure + syntax check
python3 test_live.py  # live URL checks
```

## License

MIT — © 2026 VisionQuantech
