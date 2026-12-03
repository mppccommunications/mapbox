# MPPC campus map: Divi embed

A single small script (`mppc-map.min.js`, 25 kB, **10 kB gzipped**, no dependencies) that turns a `<div>` into the 3D
campus map: the refined church models, day/night lighting that follows the sun, Christmas mode, weather, and the points
from the Google Sheet.

## Embed (Divi "Code" module)

Paste **`divi-snippet.html`** into a Divi Code module. It is one block for every page: a `<div>`, a short settings list
(`window.MPPC_MAP_CONFIG`, one setting per line with a note on what it does and its values) and the script:

```html
<div data-mppc-map></div>
<script>
window.MPPC_MAP_CONFIG = {
  token: 'pk.YOUR_PUBLIC_TOKEN',
  categories: '',                    // show ONLY these categories ('' = all)
  hideCategories: 'Christmas Eve',   // when showing all, leave these out
  christmas: 'auto'                  // …see the snippet for the rest
};
</script>
<script src="https://HOST/embed/mppc-map.min.js" defer></script>
```

* **Everyday map:** as shipped (`hideCategories: 'Christmas Eve'`, so those points stay on their own page).
* **Advent / Christmas page:** the same block with one change, `categories: 'Christmas Eve'`: only those points, no
  category buttons (one category), and the camera fits them (`view: 'auto'`). `hideCategories` is ignored whenever
  `categories` is set, so it can stay as it is.

Settings not in the snippet keep their defaults (table below); add a line for any of them. Two maps on one page: the
settings block applies to both, and a `data-` attribute on a map's `<div>` overrides it for that map
(`<div data-mppc-map data-categories="Christmas Eve">`; camelCase names become dashed: `hideCategories` ->
`data-hide-categories`).

## Settings

In the snippet's settings block, or as `data-` attributes on the map's `<div>` (`poisUrl` -> `data-pois-url`).

| Setting | Default | Values |
|---|---|---|
| `token` | (required) | the church's Mapbox **public** token (`pk.…`); restrict it to the church's domains in the Mapbox account |
| `height` | `600px` | any CSS height; the space is reserved before anything loads (no layout shift) |
| `lighting` | `auto` | `auto` follows the sun in Charlotte (live, checked each minute) · `dawn` · `day` · `dusk` · `night` |
| `christmas` | `auto` | `auto` = first Sunday of Advent to Epiphany (Jan 6): door wreaths + the lit lawn tree with its star · `on` · `off` |
| `weather` | `auto` | `auto` = falling snow in Christmas mode · `live` = Charlotte's current weather (rain/snow) · `snow` · `rain` · `none` |
| `pois` | `on` | the Google Sheet points · `off` |
| `poisUrl` | the church's points sheet (`1OiaeAQv…`, CSV export) | any Google Sheet CSV link: `…/export?format=csv&gid=0` of a sheet shared "anyone with the link", or a published-to-web `…/pub?output=csv` |
| `categories` | (all) | only these sheet categories, comma-separated, e.g. `Christmas Eve`; the rest aren't drawn and get no pill (one category = no legend) |
| `hideCategories` | (none) | when showing all: leave these out, e.g. `Christmas Eve` on the everyday map page; ignored when `categories` is set |
| `view` | `auto` | start view: `auto` (fit to the points when `categories` is set, else campus) · `campus` · `points` |
| `legend` | `auto` | category chips that show/hide points (`auto` = when the sheet has 2+ categories) · `on` · `off` |
| `orbit` | `auto` | a slow swing 10° each way around the start view (`camera`), eased, one cycle every 40 s, with an **Orbit** tick box at the top left. `auto` = on, except in Christmas mode (the snow is enough), on low-end devices and for visitors who ask for reduced motion (the box starts unticked; they can still tick it). Touching the map stops it; ticking again swings around the new view. Pauses off-screen · `on` · `off` (no swing, no box) |
| `labelZoom` | `auto` | below this zoom the points are hidden; `auto` = one zoom level below the start view |
| `buildings` | `main,outreach,cornerstone` | which church models to show |
| `cedar` | `on` | the columbarium's Deodar Cedar |
| `labels` | `off` | Mapbox's own place / POI / transit labels |
| `objects3d` | `auto` | Mapbox's own 3D buildings and trees (`auto` = off on low-end devices) |
| `quality` | `auto` | `auto` (from the device and connection) · `high` · `medium` · `low` (see below) |
| `terrain` | `auto` | 3D ground (`auto` = on for `high` quality only) · `on` · `off` |
| `shadows` | `auto` | model shadows (`auto` = off for `low`) |
| `lazy` | `auto` | `auto` = load when scrolled near, but wait for a tap on slow / data-saver connections · `visible` · `click` · `off` |
| `gestures` | `auto` | `auto` = cooperative (two fingers on phones, Ctrl/⌘ + scroll on desktop, so the page still scrolls) · `full` |
| `camera` | (none) | start view as `'lng,lat,zoom,pitch,bearing'`, copied from the admin panel (`?admin`, below). Its zoom is for a 1080 px wide map; narrower maps zoom out to keep the same framing. Overrides `center`/`zoom`/`pitch`/`bearing` and `view: auto`'s fit to the points |
| `center`, `zoom`, `pitch`, `bearing` | campus, `auto`, 58, -32 | start view; `zoom: auto` fits the campus to the map's width (portrait phones get pitch 50) |
| `minZoom`, `maxZoom`, `bounds` | 15, 20.5, campus ± ~700 m | limits (`bounds` = `west,south,east,north`, empty = none) |
| `navigation`, `fullscreen` | `on` | zoom/compass and fullscreen buttons |
| `poster` | `assets/poster.webp` (26 kB) | image shown until the map is ready; empty = plain placeholder |
| `pinColor` | `#B0425B` | default colour of the sheet points |
| `style`, `theme` | the church's Studio style, `faded` | Mapbox style URL; Standard theme applied to it |
| `title` | "Myers Park Presbyterian Church campus map" | accessible name of the map region |
| `debug` | `off` | console logging |

### Google Sheet columns
The church's sheet has `Lat, Long, Floor, PinHeight, Title, Description, Category, Color`. Headers are case-insensitive
and these alternatives also work: `latitude`, `longitude` / `lng` / `lon`, `name`, `desc`.

| Column | Use |
|---|---|
| `Lat`, `Long` | position. **Leave both empty to place the point by its Title**: it's pinned at the named place whose name appears in the title (the longest match wins, so "Connector Entrance" beats "Connector"). Rows with no coordinates and no matching place are skipped |
| `Title`, `Description` | label and popup text; line breaks in a description are kept |
| `Floor` | 0, 1, 2…: raises the label so upper-floor points stand above the ground ones |
| `PinHeight` | stem height in screen pixels (overrides `Floor`; empty = from `Floor`) |
| `Category` | groups points in the legend (tap a chip to hide/show that group) |
| `Color` | hex colour of the pin (`#c77a5e`); the legend uses each category's first colour |
| `Link` | optional `https://` address: adds a "More information" link to the popup |
| `Show` | optional: `no` hides the row without deleting it |
| `Priority` | optional: `always` = always drawn, even where it touches another label (others still make room for it; use it for the few points an event page must show). A number ranks rows (lower first) ahead of unnumbered ones; otherwise rows higher in the sheet win |

**How points are drawn.** Rows whose Title matches a building or tree in the named places (below) get a label floating
just above that roof or crown, at a height taken from the 3D model. Other rows (doors, drives, parking, gardens) get a pin
with a stem and dot at the ground. When labels would overlap, a point shows or hides whole (label, stem and dot) and
the higher-ranked row wins; zooming in makes room for more. A label behind a building is dimmed, not hidden.

Text is shown as plain text (no HTML from the sheet), and line breaks in a description are kept.

**Named places** (`assets/places.json`, made by `web/tools/build_places.py` from the models; < 1 kB): Connector, Connector Entrance, Bell Tower, Bell Tower Door, Sanctuary Front Doors (Main Entrance),
Narthex West Door, Narthex East Door, Oxford Hall Entrance, Porte-Cochere (Parking Entrance), Welcome Center Entrance,
Short Tower Door, B Building Porch, B Building East Entrance, D Building East Entrance, Christmas Tree, Deodar Cedar,
plus the sheet's own Sanctuary, Oxford Hall, Welcome Center, Narthex, A–D Building, Outreach Center (+ Lobby),
Cornerstone House, Columbarium and Circle Drive. Case, accents, hyphens and a leading "The" don't matter. The doors are
the doorway centres from the model, so an event's entrance markers are just rows like "Narthex West Door" in the
event's category.

### Admin panel (`?admin`)
Open any page with the map and add `?admin` to its address (`…/advent/?admin`). A **Map admin** panel appears over
the map; visitors never see it (only that address shows it).
* **Camera:** move the map (Ctrl/⌘ + scroll to zoom, right-drag or the compass to tilt and turn), press **Copy camera**
  and paste the numbers *between the quotes* of `camera: ''` in the snippet. While the orbit runs it copies the middle
  of the swing.
* **Switches** (live, this visit only): lighting, Christmas, weather, orbit, terrain, model shadows, cedar, points,
  Mapbox labels, and Mapbox's own 3D buildings (test only: shows what is the church model and what is Mapbox's).
* **Copy changed settings** copies the camera plus every switch changed in the panel as snippet lines.
* A readout: quality tier, model version, zoom / pitch / bearing, number of points, and what has loaded.

If the settings block has a typo (most often a quote inside quotes), the map says so instead of showing a token
error.

### Changing settings live
`document.querySelector('[data-mppc-map]').mppcMap.set('christmas', 'on')` (also `lighting`, `weather`, `pois`,
`terrain`, `labels`, `buildings`, `cedar`…). `.mppcMap.map` is the Mapbox map.

## Performance

What a visitor downloads (gzipped, as GitHub Pages serves it):

| | When | Size |
|---|---|---|
| `mppc-map.min.js` | with the page | 10 kB |
| poster | when the map comes near the screen | 26 kB |
| Mapbox GL JS + CSS (v3.36, Mapbox CDN) | when the map comes near the screen | 425 kB |
| Manifest | 〃 | 2 kB |
| Church models, day (main, outreach, cornerstone, cedar) | 〃 | ~250 kB |
| + Christmas (wreaths, tree) | in Christmas mode | ~100 kB |
| Style, tiles, fonts (Mapbox) | 〃 | varies with zoom, ~1–2 MB |
| Sheet CSV | 〃 (cached 5 min in the tab) | < 5 kB |
| Named places (positions + label heights) | with the sheet | < 1 kB |

* **Nothing heavy loads with the page.** Mapbox GL JS (the bulk of the weight) and everything else loads only when the
  map scrolls within 300 px of the screen; slow and data-saver connections get a tap-to-load poster instead. A visitor
  who never scrolls to the map costs one 10 kB file and no Mapbox map load (map loads are what Mapbox bills).
* **Models trimmed for the web** (`web/tools/build_embed.py`): only the shipped models, the daytime files without the
  stained glass's night-glow texture, textures halved to 1024 px and palette-encoded. Day set ~250 kB gzipped (was ~450).
  Only one set (flat or terrain, day or dusk or night) is ever fetched; the dusk/night set loads when the sun sets.
* **Device tiers** (`quality: auto`):
  * `high` (desktop): terrain, shadows, MSAA on low-DPI screens.
  * `medium` (phones, tablets, ≤ 4 GB): no terrain, no MSAA, render at most 2× pixel density (a 3× phone draws ~45 % fewer pixels).
  * `low` (≤ 2 GB, 2 cores, 2G/3G or data saver): also no shadows, no Mapbox 3D buildings/trees, no auto snow, 1.25× pixels, tap to load.
* **No work off-screen**: the snow/rain effect redraws every frame, so it stops when the map scrolls out of view or the
  tab is hidden; the lighting clock only runs while visible. `prefers-reduced-motion` turns weather off.
* Mapbox performance telemetry is off (`performanceMetricsCollection: false`); PapaParse (old embed) is replaced by a
  40-line CSV reader.
* The orbit adds no downloads (same zoom, so practically no new tiles) but keeps the map drawing while it swings:
  it runs at ~30 frames a second, only while the map is on screen, and stops at the first touch.
* Divi tabs/toggles: the map resizes itself when its column changes size (ResizeObserver).

## Hosting / deployment

1. Copy `mppc-map.min.js` and `assets/` (38 files, 6.2 MB on disk, only a fraction is downloaded per visit) to the
   `mppccommunications/mapbox` repo's `docs/embed/` (GitHub Pages; it already serves GLBs gzipped with CORS). The user
   has pull-only access there: a fork + pull request, or the comms team.
2. In the Mapbox account: use the church's public token and restrict it to the church's sites (and the GitHub Pages
   host if a test page lives there).
3. Paste `divi-snippet.html` (with the church's token) into a Divi Code module on a staging page, check, then publish.
4. Remove the old embed code (Mapbox 3.11 + PapaParse + `mppc-micro2.glb`) from that page.

Not checked here: the church's Studio style with the church's token (the dev token cannot read it; local testing used
Mapbox Standard, which that style imports). The embed finds the style's Standard import by itself; check lighting,
labels and the clip polygons on staging.

## Updating the models
After changing a generator: rebuild the spike assets (see the project CLAUDE.md), then
`python web/tools/build_embed.py` (writes `web/embed/assets` + a new manifest version) and copy `assets/` again. If the
main model changed, rebuild the wreaths first (`web/tools/find_doors.py`, see CLAUDE.md). The manifest version is in
every model URL, so visitors never mix old and new files.

## Local test page
`python web/tools/serve.py`, then http://127.0.0.1:8765/embed/ (uses `web/mapbox-token.txt` and Mapbox Standard; URL
parameters become settings, e.g. `?christmas=on&weather=snow&lighting=night`, `?quality=low`, `?width=375px`,
`?pois-url=test-pois.csv`; `?full` loads the unminified script). `test-pois.csv` is test data only: don't publish it.
