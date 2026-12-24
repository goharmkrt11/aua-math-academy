# Changelog
## 2026-12-23
- User confirmed Planner v2 opens on GitHub Pages.
- GitHub write access verified by creating PROJECT.md.
- Added provisional curriculum and governance. No changes to index.html or progress schema. Functions v3 not yet implemented or verified.

## Functions v3 — review branch
- Retained the 60 v2 questions and saved IDs. Added 60 original practice problems (5 easy, 10 medium, 20 hard, 15 very hard, 10 mixed) plus a fixed ten-item timed assessment.
- Added ten Armenian lessons, graph explorer, English questions, Armenian hints and worked answers. Symbolic grading supports affine expressions in x with parentheses, multiplication and division by nonzero constants.
- Kept auaPlanner storage and JSON export/import. New optional functionsV3 tracks attempts, first answers, next-day error review, deadlines and test history. Keep the two local JS files alongside index.html for offline use.
- Run python tests/functions.py with Playwright and Chromium. Checks legacy calculations, reviewed v3 keys and browser workflows with synthetic data.
