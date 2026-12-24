# Touchline
A phone-friendly soccer reference. Static site, no accounts, no tracking.

- `data.json` - tables, clubs, dates. The only file a weekly refresh should edit.
- `tools/app.html`, `main.js` - layout, explanations, logic.
- `python3 tools/build.py` - checks the arithmetic in `data.json`, then writes `index.html` and `sw.js`. Run it after any change. Never edit those two by hand. If it says NOT BUILT, fix the data; do not publish.
- `map.js` - map outlines and which region each club is from. Set once per season; a weekly refresh leaves it alone.
