/*! MPPC campus map embed (Myers Park Presbyterian Church). No dependencies; loads Mapbox GL JS on demand.
 *
 * <div data-mppc-map data-token="pk...." data-height="600px"></div>
 * <script src="https://<host>/embed/mppc-map.min.js" defer></script>
 *
 * Every option can be set as a data- attribute on the container (data-christmas="on"), or for all maps on the page in
 * window.MPPC_MAP_CONFIG = { christmas: 'on' } before this script. See README.md for the full list.
 */
(function () {
  'use strict';
  if (window.MPPCMap) return;                                   // loaded twice: keep the first

  var SCRIPT = document.currentScript;
  var BASE = SCRIPT && SCRIPT.src ? SCRIPT.src.replace(/[^/]*(\?.*)?$/, '') : '';
  var GL = '3.36.0';
  var CHARLOTTE = { lat: 35.1936, lng: -80.8266 };

  var DEFAULTS = {
    token: '',
    style: 'mapbox://styles/myersparkpres/cm9d35oki00c501r3b1xtblbs',
    theme: 'faded',                // Mapbox Standard theme: faded | default | monochrome ('' leaves the style's own)
    assets: BASE + 'assets/',
    height: '600px',
    center: [-80.82652, 35.19338], zoom: 'auto', pitch: 58, bearing: -32,  // looking up the lawn at the Sanctuary front;
                                  // zoom auto = the campus fills the frame at any width (18.1 at 1080 px, ~16.6 on a phone)
    camera: '',                    // 'lng,lat,zoom,pitch,bearing' from the admin panel (add ?admin to the page address);
                                  // its zoom is for a 1080 px wide map and narrower maps zoom out to keep the same framing
    minZoom: 15, maxZoom: 20.5,
    bounds: [[-80.8345, 35.1875], [-80.8185, 35.1995]],   // how far visitors can pan ('' = anywhere)
    lighting: 'auto',              // auto (follows the sun in Charlotte, live) | dawn | day | dusk | night
    christmas: 'auto',             // auto (first Sunday of Advent to Epiphany) | on | off
    weather: 'auto',               // auto (snow in Christmas mode) | live (Charlotte now, Open-Meteo) | snow | rain | none
    pois: 'on',                    // the Google Sheet points: on | off
    // the church's points sheet (shared 'anyone with the link'); a published-to-web CSV URL (…/pub?output=csv) works too
    poisUrl: 'https://docs.google.com/spreadsheets/d/1OiaeAQvUkCe8n5yVaNIH3mNTWlmj4p7-sEQCxFDtgWE/export?format=csv&gid=0',
    categories: '',                // only these sheet categories, comma-separated (e.g. 'Christmas Eve'); '' = all
    hideCategories: '',            // leave these out (e.g. 'Christmas Eve' on the everyday map); ignored when categories is set
    view: 'auto',                  // start view: auto (points when categories is set, else campus) | campus | points
    legend: 'auto',                // category legend that shows/hides points: auto (when the sheet has categories) | on | off
    orbit: 'auto',                 // slow ±10° swing around the start view, with an Orbit tick box on the map:
                                  // auto (on, except in Christmas mode, on low-end devices and with reduced motion) | on | off (no box)
    labelZoom: 'auto',             // below this zoom the points (labels, stems, dots) are hidden; auto = 1 below the start view
    buildings: 'main,outreach,cornerstone',
    cedar: 'on',                   // the columbarium's Deodar Cedar
    labels: 'off',                 // Mapbox's own place / POI labels: on | off
    objects3d: 'auto',             // Mapbox's own 3D buildings and trees: auto (off for 'low' quality) | on | off
    terrain: 'auto',               // auto (on for 'high' quality) | on | off
    shadows: 'auto',               // auto (off for 'low' quality) | on | off
    quality: 'auto',               // auto | high | medium | low
    gestures: 'auto',              // auto (cooperative: two fingers / Ctrl+scroll, so the page still scrolls) | full | none (screensaver)
    lazy: 'auto',                  // auto (click-to-load on slow or data-saver connections, else when scrolled near) | visible | click | off
    poster: BASE + 'assets/poster.webp',  // shown until the map is ready ('' = plain placeholder)
    navigation: 'on', fullscreen: 'on',
    pinColor: '#B0425B',
    title: 'Myers Park Presbyterian Church campus map',
    debug: 'off'
  };

  // ---------------------------------------------------------------- helpers
  var onOff = function (v) { return v === true || v === 'on' || v === 'true' || v === '1' || v === 'yes'; };
  var log = function () { };
  function parseValue(k, v) {
    if (typeof v !== 'string') return v;
    if (k === 'center') return v.split(',').map(Number);
    if (k === 'camera') return v.trim() ? v.split(',').map(Number) : '';
    if (k === 'bounds') { if (!v) return null; var b = v.split(',').map(Number); return [[b[0], b[1]], [b[2], b[3]]]; }
    if (/^(zoom|pitch|bearing|minZoom|maxZoom|labelZoom)$/.test(k)) return v === 'auto' ? v : Number(v);
    return v.trim();
  }
  function configFor(el) {
    var c = {}, k, g = window.MPPC_MAP_CONFIG || {};
    for (k in DEFAULTS) c[k] = DEFAULTS[k];
    for (k in g) c[k] = parseValue(k, g[k]);
    for (k in el.dataset) if (k !== 'mppcMap') c[k] = parseValue(k, el.dataset[k]);
    return c;
  }
  // zoom offset that keeps a 1080-px framing at other widths
  function widthZoom(el) { return 0.85 * Math.log2(Math.max(300, Math.min(1800, el.clientWidth || 1080)) / 1080); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) { return '&#' + ch.charCodeAt(0) + ';'; }); }
  function css() {
    if (document.getElementById('mppcm-css')) return;
    var s = document.createElement('style'); s.id = 'mppcm-css';
    s.textContent =
      '.mppcm{position:relative;overflow:hidden;background:#e8edf1;font:14px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}' +
      '.mppcm .mapboxgl-map{position:absolute;inset:0}' +
      '.mppcm-ph{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;transition:opacity .4s;z-index:2}' +
      '.mppcm-ph img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}' +
      '.mppcm-ph button,.mppcm-ph span{position:relative;font-family:inherit;font-weight:600;font-size:15px;line-height:1.2;padding:12px 18px;border-radius:24px;border:0;' +
      'background:rgba(255,255,255,.92);color:#223;box-shadow:0 1px 4px rgba(0,0,0,.25)}' +
      '.mppcm-ph button{cursor:pointer;min-height:44px}.mppcm-ph button:focus-visible{outline:3px solid #B0425B}' +
      '.mppcm-gone{opacity:0;pointer-events:none}' +
      '.mppcm-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}' +
      '.mppcm-sr:focus-within{width:auto;height:auto;clip:auto;left:8px;top:46px;z-index:3;display:flex;flex-direction:column;gap:2px}' +
      '.mppcm-orbit{position:absolute;left:8px;top:8px;z-index:1;display:flex;align-items:center;gap:5px;min-height:30px;padding:0 9px 0 6px;' +
      'background:rgba(255,255,255,.92);border-radius:6px;box-shadow:0 1px 3px rgba(0,0,0,.25);font-size:12px;font-weight:600;cursor:pointer;user-select:none}' +
      '.mppcm-orbit input{margin:0;cursor:pointer}' +
      '.mppcm-admin{position:absolute;left:8px;top:46px;z-index:3;width:260px;max-width:calc(100% - 70px);max-height:calc(100% - 100px);overflow:auto;' +
      'background:rgba(255,255,255,.96);border-radius:8px;box-shadow:0 1px 6px rgba(0,0,0,.3);font-size:12px;padding:6px 9px}' +
      '.mppcm-admin summary{font-weight:700;cursor:pointer}.mppcm-admin label{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:3px 0}' +
      '.mppcm-admin select,.mppcm-admin button,.mppcm-admin input{font:inherit}.mppcm-admin button{font-weight:600;cursor:pointer}' +
      '.mppcm-row{display:flex;gap:4px;margin:6px 0}.mppcm-row input{flex:1;min-width:0;font:11px ui-monospace,monospace}' +
      '.mppcm-admin pre{font:11px/1.4 ui-monospace,monospace;margin:6px 0 0;white-space:pre-wrap;color:#444}.mppcm-admin small{color:#777}' +
      '.mppcm-legend{position:absolute;left:8px;bottom:30px;z-index:1;display:flex;flex-wrap:wrap;gap:4px;max-width:calc(100% - 90px)}' +
      '.mppcm-legend button{display:flex;align-items:center;gap:5px;font-family:inherit;font-weight:600;font-size:12px;line-height:1;padding:7px 9px;min-height:32px;' +
      'border:0;border-radius:16px;background:rgba(255,255,255,.93);color:#222;box-shadow:0 1px 3px rgba(0,0,0,.3);cursor:pointer}' +
      '.mppcm-legend button span{width:10px;height:10px;border-radius:50%;display:inline-block}' +
      '.mppcm-legend button[aria-pressed=false]{opacity:.5;text-decoration:line-through}' +
      '.mppcm-card .mapboxgl-popup-content{border-radius:12px;padding:11px 34px 12px 14px;box-shadow:0 2px 10px rgba(0,0,0,.22);' +
      'font:13px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#333;animation:mppcm-in .18s ease-out}' +
      '@keyframes mppcm-in{from{opacity:0;transform:translateY(4px) scale(.97)}to{opacity:1;transform:none}}' +
      '.mppcm-card .mapboxgl-popup-close-button{top:7px;right:7px;width:24px;height:24px;border-radius:50%;font-size:17px;line-height:22px;color:#777}' +
      '.mppcm-card .mapboxgl-popup-close-button:hover{background:#f0f0f0;color:#222}' +
      '.mppcm-card .mapboxgl-popup-close-button:focus{outline:none}.mppcm-card .mapboxgl-popup-close-button:focus-visible{outline:2px solid #7a2f42;outline-offset:1px}' +
      '.mppcm-pop h3{display:flex;align-items:center;gap:7px;margin:0 0 5px;font-size:15px;font-weight:650;color:#222;line-height:1.25}' +
      '.mppcm-pop h3 i{width:8px;height:8px;border-radius:50%;flex:none}' +
      '.mppcm-pop p{margin:0;white-space:pre-line}.mppcm-pop p+p{margin-top:6px}.mppcm-pop a{font-weight:600;color:#7a2f42}' +
      '@media (prefers-reduced-motion:reduce){.mppcm-card .mapboxgl-popup-content{animation:none}}' +
      '.mppcm-err{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:20px;z-index:3;background:#eef1f4}';
    document.head.appendChild(s);
  }

  var glPromise = null;
  function loadGL() {
    if (window.mapboxgl) return Promise.resolve(window.mapboxgl);
    if (glPromise) return glPromise;
    var add = function (tag, attrs) {
      return new Promise(function (resolve, reject) {
        var e = document.createElement(tag), k; for (k in attrs) e[k] = attrs[k];
        e.onload = resolve; e.onerror = function () { reject(new Error('Mapbox GL JS did not load')); };
        document.head.appendChild(e);
      });
    };
    var root = 'https://api.mapbox.com/mapbox-gl-js/v' + GL + '/mapbox-gl.';
    glPromise = Promise.all([add('link', { rel: 'stylesheet', href: root + 'css' }), add('script', { src: root + 'js', async: true })])
      .then(function () { return window.mapboxgl; }, function (e) { glPromise = null; throw e; });
    return glPromise;
  }
  function preconnect() {
    ['https://api.mapbox.com'].forEach(function (h) {
      if (document.querySelector('link[rel=preconnect][href="' + h + '"]')) return;
      var l = document.createElement('link'); l.rel = 'preconnect'; l.href = h; l.crossOrigin = ''; document.head.appendChild(l);
    });
  }
  function cached(key, maxAgeMs, fetcher) {               // sessionStorage cache: page-to-page navigation reuses data
    try { var c = JSON.parse(sessionStorage.getItem(key) || 'null'); if (c && Date.now() - c.t < maxAgeMs) return Promise.resolve(c.v); } catch (e) { }
    return fetcher().then(function (v) { try { sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), v: v })); } catch (e) { } return v; });
  }

  // ---------------------------------------------------------------- sun, season, quality
  function sunPosition(date) {                            // NOAA approximation: altitude / azimuth in degrees
    var rad = Math.PI / 180, n = date.getTime() / 86400000 + 2440587.5 - 2451545.0;
    var L = (280.46 + 0.9856474 * n) % 360, g = ((357.528 + 0.9856003 * n) % 360) * rad;
    var lam = (L + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * rad, eps = (23.439 - 0.0000004 * n) * rad;
    var ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)), dec = Math.asin(Math.sin(eps) * Math.sin(lam));
    var H = ((18.697374558 + 24.06570982441908 * n) % 24 * 15 + CHARLOTTE.lng) * rad - ra, phi = CHARLOTTE.lat * rad;
    var alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
    var az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(phi) - Math.sin(phi) * Math.cos(H));
    return { alt: alt / rad, az: ((az / rad) + 360) % 360 };
  }
  function presetNow() { var s = sunPosition(new Date()); return s.alt < -6 ? 'night' : s.alt < 6 ? (s.az < 180 ? 'dawn' : 'dusk') : 'day'; }
  function inChristmasSeason(d) {                          // first Sunday of Advent (Nov 27 - Dec 3) to Epiphany (Jan 6)
    var m = d.getMonth(); if (m === 0) return d.getDate() <= 6; if (m < 10) return false;
    var nov27 = new Date(d.getFullYear(), 10, 27);
    return d >= new Date(d.getFullYear(), 10, 27 + ((7 - nov27.getDay()) % 7));
  }
  function detectQuality() {
    var n = navigator, conn = n.connection || {}, coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
    if (conn.saveData || /(^|-)2g|3g/.test(conn.effectiveType || '')) return 'low';
    if ((n.deviceMemory && n.deviceMemory <= 2) || (n.hardwareConcurrency && n.hardwareConcurrency <= 2)) return 'low';
    if (coarse || (n.deviceMemory && n.deviceMemory <= 4)) return 'medium';
    return 'high';
  }
  var reducedMotion = function () { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; };

  // ---------------------------------------------------------------- the Google Sheet points
  function parseCSV(text) {
    var rows = [], row = [], f = '', q = false, i, ch;
    for (i = 0; i < text.length; i++) {
      ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
      else if (ch === '"') q = true;
      else if (ch === ',') { row.push(f); f = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
      else f += ch;
    }
    if (f || row.length) { row.push(f); rows.push(row); }
    // headers: case-insensitive, and a note in brackets is ignored ("Priority (Always or Blank)" = priority)
    var head = (rows.shift() || []).map(function (h) { return h.replace(/\(.*?\)/g, '').trim().toLowerCase(); });
    return rows.filter(function (r) { return r.some(function (v) { return v.trim(); }); }).map(function (r) {
      var o = {}; head.forEach(function (h, k) { o[h] = (r[k] || '').trim(); }); return o;
    });
  }
  function pick(o, names) { for (var i = 0; i < names.length; i++) if (o[names[i]]) return o[names[i]]; return ''; }
  // Each sheet row becomes one Mapbox symbol drawn from a small canvas image (label + stem + dot, or a raised label),
  // so Mapbox places it in 3D (symbol-z-offset), resolves collisions as a whole (rows higher in the sheet win), fades
  // it, and dims it where a building stands in front of it.
  function norm(s) {
    return ' ' + String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
  }
  /** Matches each row's Title to a named place (assets/places.json; the longest name found in the title wins).
   *  A row without Lat/Long takes the place's position; a row near its place takes its label height (buildings and
   *  trees: the label floats just over the roof or crown; doors, drives and gardens keep a pin at the ground). */
  function placed(inst, rows) {
    if (!rows.length) return rows;
    inst.placesP = inst.placesP || fetch(inst.cfg.assets + 'places.json?v=' + inst.man.version)
      .then(function (r) { return r.json(); }).then(function (j) { return j.places; }).catch(function () { return []; });
    return inst.placesP.then(function (places) {
      var keys = [];
      places.forEach(function (p) { [p[0]].concat(p[3] || []).forEach(function (n) { keys.push([norm(n), p]); }); });
      keys.sort(function (a, b) { return b[0].length - a[0].length; });
      return rows.map(function (r) {
        var t = pick(r, ['title', 'name']), hit = null, o = {}, k;
        if (!t) return r;
        for (k = 0; k < keys.length && !hit; k++) if (norm(t).indexOf(keys[k][0]) >= 0) hit = keys[k][1];
        if (!hit) return r;
        for (k in r) o[k] = r[k];
        var lng = parseFloat(pick(r, ['longitude', 'long', 'lng', 'lon'])), lat = parseFloat(pick(r, ['latitude', 'lat']));
        if (isNaN(lng) || isNaN(lat)) { lng = hit[1]; lat = hit[2]; o.lat = String(lat); o.long = String(lng); }
        if (hit[4] && Math.hypot((lng - hit[1]) * 91000, (lat - hit[2]) * 110540) < 30) o._h = hit[4];
        return o;
      });
    });
  }
  /** The point's picture: a white label, then either a coloured stem and dot (ground point) or a small pointer
   *  (raised label, with a dot in the category colour). Returns the image, its pixel ratio and the anchor offset. */
  function pinImage(title, color, stem, raised, bare) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2), F = '600 12px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
    var cv = document.createElement('canvas'), g = cv.getContext('2d'); g.font = F;
    var txt = title || '', P = 4;                                  // P: room for the shadow
    while (txt.length > 4 && g.measureText(txt).width > 200) txt = txt.slice(0, -2).trim() + '\u2026';
    var dot = raised ? 13 : 0, pw = Math.ceil(g.measureText(txt).width) + 18 + dot, ph = 22, tail = raised ? 6 : stem + 9;
    var W = bare ? 12 : pw + 2 * P, H = ph + tail + 2 * P;
    cv.width = W * dpr; cv.height = H * dpr; g.scale(dpr, dpr); g.font = F;
    if (!raised) { g.fillStyle = color; g.fillRect(W / 2 - 1, P + ph - 1, 2, stem + 1); g.beginPath(); g.arc(W / 2, P + ph + stem + 4.5, 4.5, 0, 7); g.fill(); }
    if (bare) return { img: g.getImageData(0, 0, W * dpr, H * dpr), dpr: dpr };
    g.shadowColor = 'rgba(0,0,0,.3)'; g.shadowBlur = 3; g.shadowOffsetY = 1; g.fillStyle = 'rgba(255,255,255,.95)';
    g.beginPath(); g.moveTo(P + 11, P); g.arcTo(P + pw, P, P + pw, P + ph, 11); g.arcTo(P + pw, P + ph, P, P + ph, 11);
    if (raised) { g.lineTo(W / 2 + 6, P + ph); g.lineTo(W / 2, P + ph + 6); g.lineTo(W / 2 - 6, P + ph); }
    g.arcTo(P, P + ph, P, P, 11); g.arcTo(P, P, P + pw, P, 11); g.closePath(); g.fill();
    g.shadowColor = 'transparent';
    if (raised) { g.fillStyle = color; g.beginPath(); g.arc(P + 12, P + ph / 2, 4, 0, 7); g.fill(); }
    g.fillStyle = '#222'; g.textBaseline = 'middle'; g.fillText(txt, P + 9 + dot, P + ph / 2 + 0.5);
    return { img: g.getImageData(0, 0, W * dpr, H * dpr), dpr: dpr, off: raised ? P : P + 4.5, tip: raised ? 0 : stem + 4.5 };
  }
  function addPois(inst, rows) {
    var mapboxgl = window.mapboxgl, c = inst.cfg, cats = {}, map = inst.map, feats = [], seq = (inst.imgSeq || 0) + 1;
    inst.imgSeq = seq; inst.points = [];
    var list = function (v) { return String(v || '').split(',').map(function (x) { return x.trim().toLowerCase(); }).filter(Boolean); };
    var only = list(c.categories), skip = only.length ? [] : list(c.hideCategories);   // an include list wins
    var sr = document.createElement('div');                   // the same points as buttons, for keyboards and screen readers
    sr.className = 'mppcm-sr'; sr.setAttribute('role', 'list'); sr.setAttribute('aria-label', 'Map points');
    rows.forEach(function (r) {
      var rc = pick(r, ['category', 'type']).toLowerCase();
      if ((only.length && only.indexOf(rc) < 0) || skip.indexOf(rc) >= 0) return;   // not created at all, so no pill either
      var lng = parseFloat(pick(r, ['longitude', 'long', 'lng', 'lon'])), lat = parseFloat(pick(r, ['latitude', 'lat']));
      if (isNaN(lng) || isNaN(lat) || /^(no|hide|hidden|false|0)$/i.test(pick(r, ['show', 'visible']))) return;
      var title = pick(r, ['title', 'name']), desc = pick(r, ['description', 'desc']), link = pick(r, ['link', 'url']);
      var floor = parseInt(pick(r, ['floor', 'level']), 10) || 0, color = pick(r, ['color', 'colour']) || c.pinColor;
      if (!/^#[0-9a-f]{3,8}$/i.test(color)) color = c.pinColor;
      var stem = parseFloat(pick(r, ['pinheight', 'pin height', 'height'])), cat = pick(r, ['category', 'type']);
      stem = stem >= 0 ? Math.min(stem, 200) : 12 + floor * 18;     // PinHeight (px) overrides the floor-based stem
      var id = inst.points.length, img = 'mppcm-p' + seq + '-' + id, pic = pinImage(title, color, stem, r._h > 0);
      var pri = pick(r, ['priority']).toLowerCase(), always = pri === 'always', n = parseFloat(pri);
      map.addImage(img, pic.img, { pixelRatio: pic.dpr });
      var alt = 'mppcm-none';                                 // while its card is open: no label (ground points keep stem + dot)
      if (!(r._h > 0)) { alt = img + 'b'; var bp = pinImage(title, color, stem, false, true); map.addImage(alt, bp.img, { pixelRatio: bp.dpr }); }
      var html = '<div class="mppcm-pop"><h3><i style="background:' + color + '"></i>' + esc(title) + '</h3>' + (desc ? '<p>' + esc(desc) + '</p>' : '') +
        (/^https?:\/\//i.test(link) ? '<p><a href="' + esc(link) + '" target="_blank" rel="noopener">More information</a></p>' : '') + '</div>';
      inst.points.push({ lngLat: [lng, lat], html: html, cat: cat, h: r._h || 0, tip: pic.tip });
      feats.push({ type: 'Feature', id: id, geometry: { type: 'Point', coordinates: [lng, lat] },   // rank: Priority number, then row
        properties: { id: id, img: img, alt: alt, cat: cat, h: r._h || 0, off: [0, pic.off], rank: (n >= 0 ? n : 1e5) + id / 1e3, always: always } });
      if (cat && !cats[cat]) cats[cat] = color;
      var b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'listitem'); b.textContent = title || 'Map point'; b.dataset.cat = cat;
      b.addEventListener('click', function () { inst.popup(id); });
      sr.appendChild(b);
    });
    if (!map.hasImage('mppcm-none')) map.addImage('mppcm-none', { width: 1, height: 1, data: new Uint8Array(4) });
    inst.openId = -1;
    map.addSource('mppcm-pois', { type: 'geojson', data: { type: 'FeatureCollection', features: feats } });
    // two layers: Priority 'always' rows are drawn even where they touch another label and still push others aside;
    // added last = on top = placed first (Mapbox places labels from the top layer down)
    POI_LAYERS.slice().reverse().forEach(function (lid, r) { var k = 1 - r;
      map.addLayer({ id: lid, type: 'symbol', source: 'mppcm-pois', slot: 'top', filter: poiFilter(k, []),
        layout: { 'icon-image': iconExpr(-1), 'icon-anchor': 'bottom', 'icon-offset': ['get', 'off'], 'symbol-sort-key': ['get', 'rank'],
          'icon-padding': 2, 'icon-allow-overlap': k === 0 },
        paint: { 'symbol-z-offset': ['get', 'h'], 'icon-occlusion-opacity': 0.35 } });
    });
    inst.el.appendChild(sr); inst.srEl = sr;
    var fit = c.view === 'points' || (c.view === 'auto' && only.length && !c.camera);
    if (fit && inst.points.length > 1 && !inst.fitted) {
      inst.fitted = true;                                     // once: don't fight a visitor who has moved the map
      var bb = new mapboxgl.LngLatBounds();
      inst.points.forEach(function (p) { bb.extend(p.lngLat); });
      map.fitBounds(bb, { padding: { top: 90, bottom: 60, left: 50, right: 70 }, pitch: map.getPitch(), bearing: map.getBearing(), maxZoom: 18.2, duration: 0 });
      inst.startZoom = map.getZoom();
    }
    inst.pinZoom();
    var names = Object.keys(cats);
    if (c.legend === 'on' || (c.legend === 'auto' && names.length > 1)) legend(inst, names, cats);
  }
  var POI_LAYERS = ['mppcm-pois-always', 'mppcm-pois'];
  function iconExpr(open) { return ['case', ['==', ['get', 'id'], open], ['get', 'alt'], ['get', 'img']]; }
  function poiFilter(k, hidden) {
    var f = ['==', ['get', 'always'], k === 0];
    return hidden.length ? ['all', f, ['!', ['in', ['get', 'cat'], ['literal', hidden]]]] : f;
  }
  /** Screen offset (px) of a point h metres above lngLat, from the camera (Mapbox popups only sit on the ground). */
  function liftPx(map, ll, h) {
    if (!h) return [0, 0];
    var cam = map.getFreeCameraOptions(), c = cam.position, q = cam.orientation, M = window.mapboxgl.MercatorCoordinate;
    var cv = map.getCanvas(), f = (cv.clientHeight / 2) / Math.tan(map.transform.fov * Math.PI / 360);
    var sc = function (z) {
      var p = M.fromLngLat(ll, z), v = [p.x - c.x, p.y - c.y, p.z - c.z], x = -q[0], y = -q[1], zz = -q[2], w = q[3];
      var ix = w * v[0] + y * v[2] - zz * v[1], iy = w * v[1] + zz * v[0] - x * v[2], iz = w * v[2] + x * v[1] - y * v[0], iw = -x * v[0] - y * v[1] - zz * v[2];
      var rx = ix * w - iw * x - iy * zz + iz * y, ry = iy * w - iw * y - iz * x + ix * zz, rz = iz * w - iw * zz - ix * y + iy * x;
      return [f * rx / -rz, f * ry / -rz];
    };
    var a = sc(0), b = sc(h);
    return [b[0] - a[0], b[1] - a[1]];
  }
  function removePois(inst) {
    var map = inst.map;
    if (inst.popupEl) inst.popupEl.remove();
    if (map.getLayer('mppcm-pois-always')) map.removeLayer('mppcm-pois-always');
    if (map.getLayer('mppcm-pois')) map.removeLayer('mppcm-pois');
    if (map.getSource('mppcm-pois')) map.removeSource('mppcm-pois');
    (inst.points || []).forEach(function (p, i) {
      var n = 'mppcm-p' + inst.imgSeq + '-' + i; [n, n + 'b'].forEach(function (x) { if (map.hasImage(x)) map.removeImage(x); });
    });
    inst.points = [];
    if (inst.legendEl) { inst.legendEl.remove(); inst.legendEl = null; }
    if (inst.srEl) { inst.srEl.remove(); inst.srEl = null; }
  }
  /** Category chips over the map: tap to show/hide that category's points. */
  function legend(inst, names, cats) {
    var box = document.createElement('div'), hidden = [];
    box.className = 'mppcm-legend'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Show or hide map points');
    names.forEach(function (n) {
      var b = document.createElement('button');
      b.type = 'button'; b.setAttribute('aria-pressed', 'true');
      b.innerHTML = '<span style="background:' + cats[n] + '"></span>' + esc(n);
      b.addEventListener('click', function () {
        var i = hidden.indexOf(n); if (i < 0) hidden.push(n); else hidden.splice(i, 1);
        b.setAttribute('aria-pressed', String(i >= 0));
        POI_LAYERS.forEach(function (lid, k) { inst.map.setFilter(lid, poiFilter(k, hidden)); });
        [].forEach.call(inst.srEl.children, function (x) { x.hidden = hidden.indexOf(x.dataset.cat) >= 0; });
        if (inst.popupEl) inst.popupEl.remove();
      });
      box.appendChild(b);
    });
    inst.el.appendChild(box); inst.legendEl = box;
  }

  // ---------------------------------------------------------------- weather
  function liveWeather() {                                  // Open-Meteo, no key; Charlotte's fixed coordinates only
    return cached('mppcm-wx', 30 * 60000, function () {
      return fetch('https://api.open-meteo.com/v1/forecast?latitude=35.19&longitude=-80.83&current=weather_code')
        .then(function (r) { return r.json(); }).then(function (j) {
          var w = j.current && j.current.weather_code;
          return (w >= 71 && w <= 77) || w === 85 || w === 86 ? 'snow' : (w >= 51 && w <= 67) || (w >= 80 && w <= 82) || w >= 95 ? 'rain' : 'none';
        });
    }).catch(function () { return 'none'; });
  }
  var SNOW = { density: ['interpolate', ['linear'], ['zoom'], 11, 0, 13, 0.85], intensity: 1, color: '#ffffff', opacity: 1,
    'center-thinning': 0.3, direction: [0, 50], 'flake-size': 0.71, vignette: 0.3, 'vignette-color': '#ffffff' };
  var RAIN = { density: ['interpolate', ['linear'], ['zoom'], 11, 0, 13, 0.5], intensity: 1, color: '#a8adbc', opacity: 0.7,
    vignette: ['interpolate', ['linear'], ['zoom'], 11, 0, 13, 0.6], 'vignette-color': '#464646', direction: [0, 80],
    'droplet-size': [2.6, 18.2], 'distortion-strength': 0.7, 'center-thinning': 0 };

  // ---------------------------------------------------------------- one map
  function Instance(el, cfg) {
    this.el = el; this.cfg = cfg; this.points = []; this.visible = true; this.started = false;
    if (onOff(cfg.debug)) log = function () { console.log.apply(console, ['[mppc-map]'].concat([].slice.call(arguments))); };
    this.q = cfg.quality === 'auto' ? detectQuality() : cfg.quality;
    el.classList.add('mppcm');
    if (el.dataset.height || !el.offsetHeight) el.style.height = cfg.height;     // reserve the space: no layout shift
    el.setAttribute('role', 'region'); el.setAttribute('aria-label', cfg.title);
    this.placeholder();
    var lazy = cfg.lazy === 'auto' ? (this.q === 'low' ? 'click' : 'visible') : cfg.lazy, self = this;
    this.ph.querySelector('button').addEventListener('click', function () { self.start(); });
    if (lazy === 'click') { /* wait for the click */ }
    else if (lazy === 'visible' && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); self.start(); } }, { rootMargin: '300px' });
      io.observe(el);
    } else this.start();
  }
  Instance.prototype.placeholder = function () {
    var c = this.cfg, ph = document.createElement('div');
    ph.className = 'mppcm-ph';
    ph.innerHTML = (c.poster ? '<img alt="" loading="lazy" decoding="async" src="' + esc(c.poster) + '">' : '') +
      '<button type="button">Load the interactive campus map</button>';
    this.el.appendChild(ph); this.ph = ph;
  };
  Instance.prototype.fail = function (text) {
    var d = document.createElement('div'); d.className = 'mppcm-err';
    d.innerHTML = '<p>' + esc(text) + '<br><a href="https://www.google.com/maps/search/?api=1&query=Myers+Park+Presbyterian+Church+Charlotte" target="_blank" rel="noopener">Open in Google Maps</a></p>';
    this.el.appendChild(d); if (this.ph) this.ph.classList.add('mppcm-gone');
  };
  Instance.prototype.start = function () {
    if (this.started) return; this.started = true;
    var self = this, c = this.cfg, b = this.ph.querySelector('button');
    if (!c.token) {                                         // a settings block with a typo never runs: say so
      var typo = !window.MPPC_MAP_CONFIG && [].some.call(document.scripts, function (s) { return /MPPC_MAP_CONFIG\s*=/.test(s.textContent); });
      return this.fail(typo ? 'The map settings have a typo (often a quote inside quotes), so none of them were read. Check the settings block.'
        : 'The map is missing its Mapbox access token.');
    }
    b.outerHTML = '<span>Loading the campus map…</span>';
    preconnect();
    var man = fetch(c.assets + 'manifest.json').then(function (r) { if (!r.ok) throw new Error('manifest ' + r.status); return r.json(); });
    var pois = onOff(c.pois) && c.poisUrl ? cached('mppcm-pois:' + c.poisUrl, 5 * 60000, function () {
      return fetch(c.poisUrl).then(function (r) { return r.text(); }).then(parseCSV);
    }).catch(function (e) { log('points', e); return []; }) : Promise.resolve([]);
    Promise.all([loadGL(), man]).then(function (res) { self.init(res[0], res[1], pois); })
      .catch(function (e) { log(e); self.fail('The campus map could not load (' + e.message + ').'); });
  };
  Instance.prototype.init = function (mapboxgl, man, pois) {
    var self = this, c = this.cfg, q = this.q, el = this.el;
    this.man = man;
    mapboxgl.accessToken = c.token;
    var dpr = window.devicePixelRatio || 1;
    this.terrainOn = c.terrain === 'auto' ? q === 'high' : onOff(c.terrain);
    this.shadows = c.shadows === 'auto' ? q !== 'low' : onOff(c.shadows);
    var coop = c.gestures === 'auto' || c.gestures === 'cooperative';
    var holder = document.createElement('div'); el.insertBefore(holder, this.ph);
    var cam = c.camera && c.camera.length === 5 && !c.camera.some(isNaN) ? c.camera : null, pitch = cam ? cam[3] : c.pitch;
    try {
      this.map = new mapboxgl.Map({
        container: holder, style: c.style, center: cam ? [cam[0], cam[1]] : c.center,
        pitch: el.clientHeight > el.clientWidth && pitch > 50 ? 50 : pitch,   // portrait phones: flatter, campus stays centred
        zoom: cam ? cam[2] + widthZoom(el) : c.zoom === 'auto' ? 18.1 + widthZoom(el) : c.zoom, bearing: cam ? cam[4] : c.bearing,
        minZoom: c.minZoom, maxZoom: c.maxZoom, maxBounds: c.bounds || undefined,
        antialias: q === 'high' && dpr < 1.5,                 // MSAA only where it shows: low-DPI desktop screens
        pixelRatio: Math.min(dpr, q === 'low' ? 1.25 : 2),    // phones at 3x render 2x: ~45 % fewer pixels
        cooperativeGestures: coop, interactive: c.gestures !== 'none', respectPrefersReducedMotion: true,
        performanceMetricsCollection: false, attributionControl: true,
        config: { basemap: this.basemapConfig(this.preset()) }
      });
    } catch (e) { return this.fail('Your browser cannot show the 3D map (WebGL is unavailable).'); }
    var map = this.map;
    el.mppcMap = this.api();
    if (onOff(c.navigation)) map.addControl(new mapboxgl.NavigationControl({ visualizePitch: true }), 'top-right');
    if (onOff(c.fullscreen)) map.addControl(new mapboxgl.FullscreenControl({ container: el }), 'top-right');
    map.on('error', function (e) {
      var m = e && e.error && e.error.message; log('map error', m);
      if (!self.styled) self.fail('The campus map could not load' + (e.error && e.error.status ? ' (Mapbox ' + e.error.status + ')' : '') + '.');
    });
    map.on('style.load', function () { self.onStyle(pois); });
    // the points hide below labelZoom (auto: one zoom level below the start view, re-derived after a fit to the points)
    var lim = function () { return c.labelZoom === 'auto' ? self.startZoom - 1 : Number(c.labelZoom); };
    this.startZoom = map.getZoom();
    this.pinZoom = function () {
      POI_LAYERS.forEach(function (lid) { if (map.getLayer(lid)) map.setLayerZoomRange(lid, Math.max(0, lim()), 24); });
    };
    POI_LAYERS.forEach(function (lid) {
      map.on('click', lid, function (e) { self.popup(e.features[0].properties.id); });
      map.on('mouseenter', lid, function () { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', lid, function () { map.getCanvas().style.cursor = ''; });
    });
    // keep an open popup on top of its label as the camera moves (a raised label shifts against the ground)
    map.on('move', function () { if (self.popupEl && self.popupEl.isOpen()) self.popupEl.setOffset(self.popupOffset()); });
    if (/[?&](admin|mppc-admin|mppc-camera)(=|&|$)/.test(location.search)) map.once('load', function () { self.adminPanel(); });
    map.once('load', function () { self.ph.classList.add('mppcm-gone'); self.orbitUI(); });   // not 'idle': falling snow never idles
    // Divi tabs/toggles and responsive columns change the size without a window resize
    if ('ResizeObserver' in window) new ResizeObserver(function () { map.resize(); }).observe(el);
    // pause the animated weather and the clock while the map is off-screen or the tab is hidden
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { self.visible = es[0].isIntersecting; self.tick(); }).observe(el);
    document.addEventListener('visibilitychange', function () { self.tick(); });
    this.timer = setInterval(function () { self.tick(); }, 60000);
  };
  /** A point's popup, just above its label (raised labels: lifted by the label's height, recomputed as the map moves). */
  // The card replaces the label it was opened from (same spot; a ground point keeps its stem and dot under it)
  Instance.prototype.popup = function (id) {
    var self = this, map = this.map, p = this.points[id]; if (!p) return;
    if (this.popupEl) this.popupEl.remove();
    this.popupPt = p;
    var shown = function (open) {
      self.openId = open;
      POI_LAYERS.forEach(function (lid) { if (map.getLayer(lid)) map.setLayoutProperty(lid, 'icon-image', iconExpr(open)); });
    };
    var pop = this.popupEl = new window.mapboxgl.Popup({ anchor: 'bottom', offset: this.popupOffset(), maxWidth: '280px',
      focusAfterOpen: true, className: 'mppcm-card' }).setLngLat(p.lngLat).setHTML(p.html);
    pop.on('close', function () { if (self.popupEl === pop) shown(-1); });
    pop.addTo(map); shown(id);
  };
  Instance.prototype.popupOffset = function () {
    var p = this.popupPt, d = liftPx(this.map, p.lngLat, p.h);
    return [Math.round(d[0]), Math.round(d[1] - p.tip)];
  };
  /** The Orbit tick box and its slow swing: start -> -10° -> start -> +10° -> start…, eased from rest. */
  var ORBIT_A = 10, ORBIT_T = 40000, ORBIT_EASE = 6000;
  Instance.prototype.orbitUI = function () {
    var self = this, c = this.cfg, map = this.map;
    if (c.orbit === 'off') return;
    var lab = document.createElement('label'), box;
    lab.className = 'mppcm-orbit'; lab.innerHTML = '<input type="checkbox">Orbit';
    box = this.orbitBox = lab.firstChild;
    box.checked = (c.orbit === 'on' || (c.orbit === 'auto' && !this.christmasOn() && this.q !== 'low')) && !reducedMotion();
    this.orbitMid = map.getBearing(); this.orbitPhase = 0;
    box.onchange = function () {
      if (box.checked && self.orbitMoved) { self.orbitMid = map.getBearing(); self.orbitPhase = 0; self.orbitMoved = false; }
      self.orbitStep();
    };
    // a visitor moving the map stops the swing (our own jumpTo has no originalEvent); ticking again swings about the new view
    map.on('movestart', function (e) { if (e.originalEvent) { self.orbitMoved = true; box.checked = false; } });
    this.el.appendChild(lab);
    this.orbitStep();
  };
  Instance.prototype.orbitStep = function () {
    var self = this, map = this.map, box = this.orbitBox, last = 0;
    var on = function () { return box.checked && self.visible && !document.hidden; };
    if (!box || this.orbitRun || !on()) return;            // off-screen or hidden: paused; tick() resumes it
    this.orbitRun = true;
    var frame = function (now) {
      if (!on()) { if (self.orbitT0 != null) self.orbitPhase = now - self.orbitT0; self.orbitT0 = null; self.orbitRun = false; return; }
      if (self.orbitT0 == null) self.orbitT0 = now - self.orbitPhase;
      if (now - last > 30) {                                 // ~30 frames a second is smooth at this speed and halves the GPU work
        last = now;
        var t = now - self.orbitT0, e = Math.min(1, t / ORBIT_EASE);
        map.jumpTo({ bearing: self.orbitMid - ORBIT_A * e * e * (3 - 2 * e) * Math.sin(2 * Math.PI * t / ORBIT_T) });
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  };
  function copyText(text, btn, label) {
    var done = function () { btn.textContent = 'Copied'; setTimeout(function () { btn.textContent = label; }, 1500); };
    var old = function () { var a = document.createElement('textarea'); a.value = text; document.body.appendChild(a); a.select(); document.execCommand('copy'); a.remove(); done(); };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, old); else old();
  }
  /** ?admin in the page address: a panel over the map with live switches, the camera to copy (just the numbers, to go
   *  between the quotes of camera: '' in the snippet), the settings changed here, and what has loaded. Visitors never
   *  see it: only that address shows it. */
  Instance.prototype.adminPanel = function () {
    var self = this, map = this.map, el = this.el, c = this.cfg, changed = {}, box = document.createElement('div');
    var on = function (v) { return v ? 'on' : 'off'; };
    var sel = function (k, label, opts, cur) {
      return '<label>' + label + '<select data-k="' + k + '">' + opts.map(function (o) {
        return '<option' + (o === cur ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select></label>';
    };
    box.className = 'mppcm-admin';
    box.innerHTML = '<details open><summary>Map admin</summary>' +
      '<div class="mppcm-row"><input readonly aria-label="Camera numbers"><button type="button">Copy camera</button></div>' +
      sel('lighting', 'Lighting', ['auto', 'dawn', 'day', 'dusk', 'night'], c.lighting) +
      sel('christmas', 'Christmas', ['auto', 'on', 'off'], c.christmas) +
      sel('weather', 'Weather', ['auto', 'none', 'snow', 'rain', 'live'], c.weather) +
      sel('orbit', 'Orbit', ['on', 'off'], on(this.orbitBox && this.orbitBox.checked)) +
      sel('terrain', 'Terrain', ['on', 'off'], on(this.terrainOn)) +
      sel('shadows', 'Model shadows', ['on', 'off'], on(this.shadows)) +
      sel('cedar', 'Cedar', ['on', 'off'], on(onOff(c.cedar))) +
      sel('pois', 'Points', ['on', 'off'], on(onOff(c.pois))) +
      sel('labels', 'Mapbox labels', ['on', 'off'], on(onOff(c.labels))) +
      sel('mapboxBuildings', 'Mapbox 3D buildings*', ['on', 'off'], 'on') +
      '<pre></pre><div class="mppcm-row"><button type="button">Copy changed settings</button></div>' +
      '<small>* test only, not a snippet setting</small></details>';
    var input = box.querySelector('input'), btns = box.querySelectorAll('button'), pre = box.querySelector('pre');
    var cam = function () {
      var ce = map.getCenter();
      return [ce.lng.toFixed(6), ce.lat.toFixed(6), (map.getZoom() - widthZoom(el)).toFixed(2),
        Math.round(map.getPitch()), Math.round(self.orbitRun ? self.orbitMid : map.getBearing())].join(',');
    };
    var ground = function () {                                // terrain check: the model's seat vs Mapbox's ground at its anchor
      if (!self.terrainOn || !map.getLayer('mppcm-main')) return '\nterrain off';
      var a = self.man.models.main.anchor, g = map.queryTerrainElevation(a, { exaggerated: false });
      var tr = map.getPaintProperty('mppcm-main', 'model-translation'), fr = map.queryTerrainElevation([-80.82645, 35.19318], { exaggerated: false });
      return '\nterrain on · seat ' + (tr ? tr[2].toFixed(2) : '?') + ' · ground ' + (g == null ? '?' : g.toFixed(2)) +
        '\nground at the Sanctuary front ' + (fr == null ? '?' : fr.toFixed(2));
    };
    var info = function () {
      var r = performance.getEntriesByType('resource'), kb = function (f) { return Math.round(r.filter(f).reduce(function (a, x) { return a + (x.transferSize || 0); }, 0) / 1024); };
      input.value = cam();
      pre.textContent = 'quality ' + self.q + ' · models v' + self.man.version + '\nzoom ' + map.getZoom().toFixed(2) + ' · pitch ' +
        Math.round(map.getPitch()) + ' · bearing ' + Math.round(map.getBearing()) + '\npoints ' + self.points.length +
        ' · loaded ' + kb(function () { return true; }) + ' kB (models ' + kb(function (x) { return /\.glb/.test(x.name); }) + ' kB)' + ground();
    };
    [].forEach.call(box.querySelectorAll('select'), function (s) {
      s.addEventListener('change', function () {
        var k = s.dataset.k, v = s.value;
        if (k === 'mapboxBuildings') map.setConfigProperty(self.basemap, 'show3dBuildings', v === 'on');
        else { changed[k] = v; self.set(k, v); }
      });
    });
    btns[0].addEventListener('click', function () { copyText(cam(), btns[0], 'Copy camera'); });
    btns[1].addEventListener('click', function () {
      var lines = ["  camera: '" + cam() + "',"];
      for (var k in changed) lines.push('  ' + k + ": '" + changed[k] + "',");
      copyText(lines.join('\n'), btns[1], 'Copy changed settings');
    });
    el.appendChild(box); map.on('moveend', info); setInterval(function () { if (self.visible) info(); }, 2000); info();
  };
  Instance.prototype.basemapConfig = function (preset) {
    var c = this.cfg, o = { lightPreset: preset, showPlaceLabels: onOff(c.labels), showPointOfInterestLabels: onOff(c.labels),
      showTransitLabels: onOff(c.labels), show3dObjects: c.objects3d === 'auto' ? this.q !== 'low' : onOff(c.objects3d) };
    if (c.theme) o.theme = c.theme;
    return o;
  };
  Instance.prototype.preset = function () { return this.cfg.lighting === 'auto' ? presetNow() : this.cfg.lighting; };
  Instance.prototype.variant = function () { return { day: 'day', dawn: 'dusk', dusk: 'dusk', night: 'night' }[this.preset()] || 'day'; };
  Instance.prototype.christmasOn = function () { var x = this.cfg.christmas; return x === 'auto' ? inChristmasSeason(new Date()) : onOff(x); };
  Instance.prototype.models = function () {
    var c = this.cfg, list = String(c.buildings).split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    if (onOff(c.cedar)) list.push('cedar');
    if (this.christmasOn()) list.push('xmas', 'xtree');
    return list.filter(function (n) { return this.man.models[n]; }, this);
  };
  Instance.prototype.uri = function (name) {
    return this.cfg.assets + name + (this.terrainOn ? '-terrain' : '') + '-' + this.variant() + '.glb?v=' + this.man.version;
  };
  Instance.prototype.onStyle = function (pois) {
    var self = this, map = this.map, c = this.cfg, man = this.man;
    this.styled = true;
    // Studio styles import Standard under their own id: find it, so lighting and labels reach the basemap
    var imp = (map.getStyle().imports || [])[0];
    this.basemap = imp ? imp.id : 'basemap';
    if (this.basemap !== 'basemap') this.applyBasemap(true);
    var shown = this.models(), cedar = onOff(c.cedar);
    var clip = { type: 'FeatureCollection', features: man.clip.features.filter(function (f) {
      var m = f.properties.model; return m === 'cedar-b' ? cedar : shown.indexOf(m) >= 0; }) };
    map.addSource('mppcm-clip', { type: 'geojson', data: clip });
    map.addLayer({ id: 'mppcm-clip', type: 'clip', source: 'mppcm-clip',
      layout: { 'clip-layer-types': ['model', 'symbol'], 'clip-layer-scope': [this.basemap] } });
    var paint = { 'model-emissive-strength': 0, 'model-cast-shadows': this.shadows, 'model-receive-shadows': this.shadows };
    Object.keys(man.models).forEach(function (n) {
      map.addSource('mppcm-' + n, { type: 'model', models: {} });
      map.addLayer({ id: 'mppcm-' + n, type: 'model', source: 'mppcm-' + n, slot: 'middle', paint: paint });
    });
    this.refresh();
    this.applyTerrain();
    pois.then(function (rows) { return placed(self, rows); }).then(function (rows) { if (self.map.getStyle()) addPois(self, rows); });
    this.applyWeather();
  };
  Instance.prototype.refresh = function () {
    var self = this, map = this.map, shown = this.models();
    this.shownVariant = this.variant(); this.shownModels = shown.join();
    Object.keys(this.man.models).forEach(function (n) {
      var src = map.getSource('mppcm-' + n); if (!src) return;
      var on = shown.indexOf(n) >= 0, m = self.man.models[n], o = {};
      if (on) o[n] = { uri: self.uri(n), position: m.anchor, orientation: [0, 0, 0] };
      src.setModels(o);
    });
  };
  Instance.prototype.applyTerrain = function () {
    var map = this.map, self = this;
    if (this.terrainOn) {
      if (!map.getSource('mapbox-dem')) map.addSource('mapbox-dem', { type: 'raster-dem', url: 'mapbox://mapbox.mapbox-terrain-dem-v1', tileSize: 512, maxzoom: 14 });
      map.setTerrain({ source: 'mapbox-dem', exaggeration: 1 });
    } else map.setTerrain(null);
    // Mapbox seats a model on the LOWEST ground under it; instead raise each to the terrain height at its own anchor.
    // The terrain tiles arrive after setTerrain: retry until they answer (not on 'idle': falling snow never idles), then
    // once more a few seconds later when the sharper tiles are in.
    var tries = 0;
    clearTimeout(this.placeTimer);
    var place = function () {
      var pending = false;
      Object.keys(self.man.models).forEach(function (n) {
        var id = 'mppcm-' + n, m = self.man.models[n]; if (!map.getLayer(id)) return;
        if (!self.terrainOn) { map.setPaintProperty(id, 'model-elevation-reference', 'ground'); map.setPaintProperty(id, 'model-translation', [0, 0, 0]); return; }
        var z = map.queryTerrainElevation(m.anchor, { exaggerated: false });
        if (z == null) { pending = true; return; }
        map.setPaintProperty(id, 'model-elevation-reference', 'sea');
        map.setPaintProperty(id, 'model-translation', [0, 0, z - m.yAnchor]);
      });
      if (pending && tries++ < 60) self.placeTimer = setTimeout(place, 250);
      else if (!pending && tries < 100 && self.terrainOn) { tries = 100; self.placeTimer = setTimeout(place, 3000); }
    };
    place();
    // Mapbox keeps swapping in sharper or coarser ground as the camera moves (wide, tilted views start the campus on
    // coarser data): re-seat after each move and whenever new ground tiles arrive, so walls never float or sink
    if (!this.reseatOn) {
      this.reseatOn = true;
      var t0 = 0, again = function () { if (self.terrainOn) self.reseat(); };
      map.on('moveend', again);
      map.on('sourcedata', function (e) {
        if (e.sourceId !== 'mapbox-dem' || !e.tile) return;
        clearTimeout(t0); t0 = setTimeout(again, 200);
      });
    }
  };
  Instance.prototype.reseat = function () {
    var map = this.map, man = this.man;
    Object.keys(man.models).forEach(function (n) {
      var id = 'mppcm-' + n, m = man.models[n]; if (!map.getLayer(id)) return;
      var z = map.queryTerrainElevation(m.anchor, { exaggerated: false }); if (z == null) return;
      var cur = map.getPaintProperty(id, 'model-translation'), want = z - m.yAnchor;
      if (map.getPaintProperty(id, 'model-elevation-reference') !== 'sea' || !cur || Math.abs(cur[2] - want) > 0.03) {
        map.setPaintProperty(id, 'model-elevation-reference', 'sea');
        map.setPaintProperty(id, 'model-translation', [0, 0, want]);
      }
    });
  };
  Instance.prototype.applyBasemap = function (all) {
    var map = this.map, cfg = this.basemapConfig(this.preset()), k;
    if (!all && cfg.lightPreset === this.shownPreset) return;
    this.shownPreset = cfg.lightPreset;
    try {
      if (all) for (k in cfg) map.setConfigProperty(this.basemap, k, cfg[k]);
      else map.setConfigProperty(this.basemap, 'lightPreset', cfg.lightPreset);
    } catch (e) { log('basemap config', e.message); }
  };
  Instance.prototype.weatherKind = function () {
    var w = this.cfg.weather;
    if (reducedMotion() || this.q === 'low' && w === 'auto') return Promise.resolve('none');
    if (w === 'auto') return Promise.resolve(this.christmasOn() ? 'snow' : 'none');
    if (w === 'live') return liveWeather();
    return Promise.resolve(w === 'snow' || w === 'rain' ? w : 'none');
  };
  Instance.prototype.applyWeather = function () {
    var map = this.map, self = this;
    if (!map || typeof map.setSnow !== 'function') return;
    this.weatherKind().then(function (kind) {
      var run = self.visible && !document.hidden;           // the effect redraws every frame: only while seen
      map.setSnow(run && kind === 'snow' ? SNOW : null);
      map.setRain(run && kind === 'rain' ? RAIN : null);
    });
  };
  Instance.prototype.tick = function () {
    if (!this.map || !this.styled) return;
    if (this.visible && !document.hidden) {
      this.applyBasemap(false);
      if (this.variant() !== this.shownVariant || this.models().join() !== this.shownModels) this.refresh();
    }
    this.applyWeather();
    this.orbitStep();
  };
  Instance.prototype.set = function (key, value) {
    this.cfg[key] = parseValue(key, value);
    if (!this.map || !this.styled) return;
    if (key === 'orbit') {
      if (this.orbitBox) { this.orbitBox.checked = value !== 'off'; this.orbitBox.onchange(); }
      else if (value !== 'off') { this.cfg.orbit = 'on'; this.orbitUI(); }
    }
    else if (key === 'shadows') {
      var map = this.map, sh = this.shadows = onOff(value);
      Object.keys(this.man.models).forEach(function (n) {
        if (map.getLayer('mppcm-' + n)) { map.setPaintProperty('mppcm-' + n, 'model-cast-shadows', sh); map.setPaintProperty('mppcm-' + n, 'model-receive-shadows', sh); }
      });
    }
    else if (key === 'terrain') { this.terrainOn = onOff(value); this.refresh(); this.applyTerrain(); }
    else if (key === 'labels' || key === 'theme' || key === 'objects3d') this.applyBasemap(true);
    else if (key === 'pois' || key === 'poisUrl' || key === 'categories' || key === 'hideCategories' || key === 'legend') {
      var self = this, seq = this.poiSeq = (this.poiSeq || 0) + 1;      // only the latest change draws (no doubled pins)
      var draw = function (rows) {
        if (seq !== self.poiSeq) return;
        removePois(self);
        addPois(self, rows);
      };
      if (!onOff(this.cfg.pois)) draw([]);
      else cached('mppcm-pois:' + this.cfg.poisUrl, 5 * 60000, function () {
        return fetch(self.cfg.poisUrl).then(function (r) { return r.text(); }).then(parseCSV);
      }).then(function (rows) { return placed(self, rows); }).then(draw);
    }
    else { this.shownModels = null; this.shownPreset = null; this.tick(); }
  };
  Instance.prototype.api = function () {
    var self = this;
    return { get map() { return self.map; }, config: this.cfg, quality: this.q, set: function (k, v) { self.set(k, v); } };
  };

  // ---------------------------------------------------------------- start-up
  var instances = [];
  function init(el, extra) {
    if (el.__mppcm) return el.__mppcm; css();
    var cfg = configFor(el), k; for (k in (extra || {})) cfg[k] = parseValue(k, extra[k]);
    var inst = new Instance(el, cfg); el.__mppcm = inst; instances.push(inst); return inst;
  }
  function scan() { [].forEach.call(document.querySelectorAll('[data-mppc-map], #mppc-map'), function (el) { init(el); }); }
  window.MPPCMap = { init: init, instances: instances, version: '1.0.0' };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan); else scan();
})();
