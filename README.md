# Maschoff Home — Multi-Week Meal Planner & Voice Grocery List

A mobile-first, installable PWA for meal planning, browsing 40+ high-protein Air Fryer & Ninja CREAMi XL recipes, picking specific ingredients onto an aisle-grouped grocery list, and syncing in real time between phones.

## Project Structure
- `index.html` — App shell, views, and native-style bottom sheets
- `styles.css` — Warm editorial kitchen theme (Light + Dark mode)
- `recipes.js` — All 40 pre-loaded recipes, aisle definitions, pantry staple rules, and default weeks
- `app.js` — Selective ingredient picker, Cook Mode, searchable meal planner, aisle-grouped list, voice dictation, OCR/URL importer, and live Firebase Realtime Database sync
- `manifest.json` & `icon.svg` — PWA install metadata and Home Screen icon

## Key Features
- **Selective Ingredient Picking**: Uncheck pantry staples or items you already own before adding from any single recipe, day, or full week (with 1-tap `All`, `None`, `Skip Pantry Staples`, `Skip Already on List`, and inline quantity steppers).
- **Recipe Detail & Cook Mode**: Tap any meal card or recipe to view scaled ingredients (`½×` / `1×` / `1.5×` / `2×`), individual checkboxes + `+1` quick-add buttons, and tap-to-check cooking steps.
- **Aisle-Grouped Shopping List**: Active items organized by aisle, checked items collapsed into **In Cart** at the bottom, inline `- / +` steppers, undo toasts, and tap-to-edit + Walmart/Hy-Vee search.
- **Visual Multi-Week Planner**: Tap any slot to open a searchable recipe picker with daily protein & calorie totals, Copy → Next Week, and selective day/week ingredient pushing.
- **Real-Time Multi-Phone Sync**: Optional Firebase Realtime Database URL + Household Room Code for instant sync across phones, plus 1-tap invite link and JSON backup.

## Local Preview
```powershell
python -m http.server 8765
```
Then open `http://localhost:8765`.
