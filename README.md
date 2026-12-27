# Wirepaint Studio

Wirepaint Studio is a small, browser-first wireframing tool for turning landing page ideas into clear, buildable skeletons. It feels like a paint app for websites. Draw blocks, name the intent behind each one, and keep several landing concepts in the same workspace.

## What it does

- Draw frames, text blocks, buttons, image placeholders, and column groups directly on a 960 × 620 canvas
- Move and resize blocks with familiar pointer interactions
- Edit names, copy, coordinates, dimensions, and visual treatment from the inspector
- Keep multiple landing pages, duplicate ideas, and save automatically in local storage
- Toggle a layout grid, zoom the canvas, and use keyboard shortcuts for tools
- Export a self-contained HTML file or a structured prompt for an AI website builder

## Run locally

No build step is required. Open `index.html` in a modern browser, or serve the folder with any static server.

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Keyboard shortcuts

| Key | Tool |
| --- | --- |
| V | Select and move |
| F | Frame |
| T | Text |
| B | Button |
| I | Image placeholder |
| C | Columns |
| Delete / Backspace | Delete selected block |

## Project structure

- `index.html` — application shell and accessible controls
- `styles.css` — visual system and responsive layout
- `app.js` — canvas interactions, local persistence, and exports

## License

MIT
