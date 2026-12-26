# Zainab's Space

A sketchbook portfolio. Vite, TypeScript and Three.js.

```
npm install
npm run dev       # work on it
npm run build     # type-check and build into dist/
npm run preview   # look at the build
```

`dist/` is plain static files with relative paths, so it can be hosted on any static host or in any folder.

## Changing the pages

Text, contact details and layouts are in `src/content/pages.ts`; page styling is in `src/content/page.css`. Each element has two positions: one for the 560x720 book page and one for the 390x660 phone page.

The book shows printed images of those pages, so **print them again after any change**:

```
npm run dev                                  # leave running
pip install playwright pillow && playwright install chromium   # first time only
npm run pages                                # or: npm run pages -- --only contact
```

`http://localhost:5173/pages.html?set=wide` (or `tall`) shows all pages flat.

The clouds seen while the 3D loads are a still of the same sky. After changing the clouds or the opening view, draw it again with `scripts/render_sky.py`.

## Where things are

- `src/journey.ts` turns scroll and swipes into the story's stages. One swipe turns one page: right to left goes on, left to right goes back
- `src/pace.ts` lowers the picture quality only on devices that gain from it
- `src/view.ts` picks the composition for each screen
- `src/stage/` sky, desk, book, pen, ribbon
- `src/content/` pages, title strokes, logo
- `src/ui/` navigation, contents, artwork viewer, reading view
- `scripts/` page printing, and the one-off scripts that pulled artwork from the original files
- `docs/creative-direction.md` palette and type, with sources
