# Timber & Type Studio

Website of a small web design studio, built around wood and lettering. Plain HTML, CSS and JavaScript: no build step and no library.

**Live:** https://xansar1.github.io/Timber-Type/

## What moves

- **Carved name:** the page's real text is cut into a plank, filled with gold leaf and lit by the cursor (`js/carve.js`, WebGL2)
- **Planing:** scrolling takes a shaving off the rough boards and shows the text below
- **How we work:** six boards join into a shop website as you scroll
- **Cabinet:** doors open on the four parts of the collection
- **Before and after:** drag between an empty and a furnished room

With reduced motion everything is shown finished. Without WebGL2 or JavaScript the text stays readable.

## Pages

| File | Page |
| --- | --- |
| `index.html` | Home |
| `catalog.html` | Collection: filter, look closely, pick favourites, send them on WhatsApp |
| `style-match.html` | Reads the main colours of a photo in the browser and finds the closest pieces. Nothing is uploaded |

## Change something

- **WhatsApp number:** in `js/data.js` and in the `wa.me` links of the HTML pages
- **Collection:** add a picture to `images/catalog/`, add a line to `js/data.js`, then open `tools/colors.html` through a local server and copy its output into `js/data.js`

## Try it

```bash
python3 -m http.server 8000
```

Open http://localhost:8000.

Fonts: Ultra and Hanken Grotesk, with their licences in `fonts/`.
