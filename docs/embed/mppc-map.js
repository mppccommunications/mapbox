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
    camera: '',                    // 'lng,lat,zoom,pitch,bearing' from the camera picker (add ?mppc-camera to the page URL);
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
    gestures: 'auto',              // auto (cooperative: two fingers / Ctrl+scroll, so the page still scrolls) | full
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
      '.mppcm-pin{display:flex;flex-direction:column;align-items:center;background:none;border:0;padding:0;cursor:pointer;font:inherit}' +
      '.mppcm-pin b{background:rgba(255,255,255,.94);color:#222;padding:4px 9px;border-radius:12px;font-size:12px;font-weight:600;' +
      'white-space:nowrap;box-shadow:0 1px 3px rgba(0,0,0,.3);max-width:220px;overflow:hidden;text-overflow:ellipsis}' +
      '.mppcm-pin i{width:2px;display:block}.mppcm-pin u{width:9px;height:9px;border-radius:50%;display:block;margin-top:-1px}' +
      '.mppcm-pin:focus-visible b{outline:2px solid #222}' +
      '.mppcm-nopins .mppcm-pin{visibility:hidden}.mppcm-crowd b{visibility:hidden}' +
      '.mppcm-pin.mppcm-crowd:hover b,.mppcm-pin.mppcm-crowd:focus-visible b{visibility:visible}' +
      '.mppcm-orbit{position:absolute;left:8px;top:8px;z-index:1;display:flex;align-items:center;gap:5px;min-height:30px;padding:0 9px 0 6px;' +
      'background:rgba(255,255,255,.92);border-radius:6px;box-shadow:0 1px 3px rgba(0,0,0,.25);font-size:12px;font-weight:600;cursor:pointer;user-select:none}' +
      '.mppcm-orbit input{margin:0;cursor:pointer}' +
      '.mppcm-cam{position:absolute;left:8px;top:46px;z-index:3;display:flex;gap:4px;background:#fff;padding:6px;border-radius:6px;box-shadow:0 1px 4px rgba(0,0,0,.3);max-width:calc(100% - 70px)}' +
      '.mppcm-cam input{font:12px ui-monospace,monospace;width:34em;max-width:100%;min-width:0}.mppcm-cam button{font:inherit;font-weight:600;cursor:pointer}' +
      '.mppcm-legend{position:absolute;left:8px;bottom:30px;z-index:1;display:flex;flex-wrap:wrap;gap:4px;max-width:calc(100% - 90px)}' +
      '.mppcm-legend button{display:flex;align-items:center;gap:5px;font-family:inherit;font-weight:600;font-size:12px;line-height:1;padding:7px 9px;min-height:32px;' +
      'border:0;border-radius:16px;background:rgba(255,255,255,.93);color:#222;box-shadow:0 1px 3px rgba(0,0,0,.3);cursor:pointer}' +
      '.mppcm-legend button span{width:10px;height:10px;border-radius:50%;display:inline-block}' +
      '.mppcm-legend button[aria-pressed=false]{opacity:.5;text-decoration:line-through}' +
      '.mppcm-pop h3{margin:0 0 4px;font-size:15px}.mppcm-pop p{margin:0;white-space:pre-line}.mppcm-pop a{font-weight:600}' +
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
    var head = (rows.shift() || []).map(function (h) { return h.trim().toLowerCase(); });
    return rows.filter(function (r) { return r.some(function (v) { return v.trim(); }); }).map(function (r) {
      var o = {}; head.forEach(function (h, k) { o[h] = (r[k] || '').trim(); }); return o;
    });
  }
  function pick(o, names) { for (var i = 0; i < names.length; i++) if (o[names[i]]) return o[names[i]]; return ''; }
  /** Rows with a Title but no Lat/Long are pinned at the named place (assets/places.json, fetched only when needed);
   *  the longest place name found in the title wins ("Connector Entrance" before "Connector"). */
  function norm(s) {
    return ' ' + String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
  }
  function placed(inst, rows) {
    var title = function (r) { return pick(r, ['title', 'name']); };
    var bare = function (r) { return title(r) && isNaN(parseFloat(pick(r, ['latitude', 'lat']))); };
    if (!rows.some(bare)) return rows;
    inst.placesP = inst.placesP || fetch(inst.cfg.assets + 'places.json?v=' + inst.man.version)
      .then(function (r) { return r.json(); }).then(function (j) { return j.places; }).catch(function () { return []; });
    return inst.placesP.then(function (places) {
      var keys = [];
      places.forEach(function (p) { [p[0]].concat(p[3] || []).forEach(function (n) { keys.push([norm(n), p]); }); });
      keys.sort(function (a, b) { return b[0].length - a[0].length; });
      return rows.map(function (r) {
        if (!bare(r)) return r;
        var nt = norm(title(r)), hit = null, o = {}, k;
        for (k = 0; k < keys.length && !hit; k++) if (nt.indexOf(keys[k][0]) >= 0) hit = keys[k][1];
        if (!hit) { log('no place matches', title(r)); return r; }
        for (k in r) o[k] = r[k];
        o.lat = String(hit[2]); o.long = String(hit[1]); return o;
      });
    });
  }
  function addPois(inst, rows) {
    var mapboxgl = window.mapboxgl, c = inst.cfg, cats = {};
    var list = function (v) { return String(v || '').split(',').map(function (x) { return x.trim().toLowerCase(); }).filter(Boolean); };
    var only = list(c.categories), skip = only.length ? [] : list(c.hideCategories);   // an include list wins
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
      var el = document.createElement('button');
      el.type = 'button'; el.className = 'mppcm-pin'; el.setAttribute('aria-label', title || 'Map point');
      el.innerHTML = '<b>' + esc(title) + '</b><i style="height:' + stem + 'px;background:' + color + '"></i><u style="background:' + color + '"></u>';
      if (cat) { el.dataset.cat = cat; if (!cats[cat]) cats[cat] = color; }
      var html = '<div class="mppcm-pop"><h3>' + esc(title) + '</h3>' + (desc ? '<p>' + esc(desc) + '</p>' : '') +
        (/^https?:\/\//i.test(link) ? '<p><a href="' + esc(link) + '" target="_blank" rel="noopener">More information</a></p>' : '') + '</div>';
      var popup = new mapboxgl.Popup({ offset: 28 + stem, maxWidth: '280px', focusAfterOpen: true }).setHTML(html);
      inst.markers.push(new mapboxgl.Marker({ element: el, anchor: 'bottom' }).setLngLat([lng, lat]).setPopup(popup).addTo(inst.map));
    });
    var fit = c.view === 'points' || (c.view === 'auto' && only.length && !c.camera);
    if (fit && inst.markers.length > 1 && !inst.fitted) {
      inst.fitted = true;                                     // once: don't fight a visitor who has moved the map
      var b = new mapboxgl.LngLatBounds();
      inst.markers.forEach(function (m) { b.extend(m.getLngLat()); });
      inst.map.fitBounds(b, { padding: { top: 90, bottom: 60, left: 50, right: 70 }, pitch: inst.map.getPitch(), bearing: inst.map.getBearing(), maxZoom: 18.2, duration: 0 });
      if (inst.pinVis) inst.pinVis(true);
    }
    var names = Object.keys(cats);
    if (c.legend === 'on' || (c.legend === 'auto' && names.length > 1)) legend(inst, names, cats);
    declutter(inst);
  }
  /** Labels that would overlap an earlier row's label are hidden (pin and dot stay; hover/tap shows it). */
  function declutter(inst) {
    var shown = [];
    inst.markers.forEach(function (m) {
      var e = m.getElement(), r;
      e.classList.remove('mppcm-crowd');
      if (e.style.display === 'none' || !(r = e.firstChild.getBoundingClientRect()).width) return;
      if (shown.some(function (s) { return r.left < s.right + 3 && r.right > s.left - 3 && r.top < s.bottom + 2 && r.bottom > s.top - 2; }))
        e.classList.add('mppcm-crowd');
      else shown.push(r);
    });
  }
  /** Category chips over the map: tap to show/hide that category's points. */
  function legend(inst, names, cats) {
    var box = document.createElement('div'), hidden = {};
    box.className = 'mppcm-legend'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Show or hide map points');
    names.forEach(function (n) {
      var b = document.createElement('button');
      b.type = 'button'; b.setAttribute('aria-pressed', 'true');
      b.innerHTML = '<span style="background:' + cats[n] + '"></span>' + esc(n);
      b.addEventListener('click', function () {
        hidden[n] = !hidden[n]; b.setAttribute('aria-pressed', String(!hidden[n]));
        inst.markers.forEach(function (m) {
          var e = m.getElement(); if (e.dataset.cat === n) { e.style.display = hidden[n] ? 'none' : ''; if (hidden[n] && m.getPopup().isOpen()) m.togglePopup(); }
        });
        declutter(inst);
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
    this.el = el; this.cfg = cfg; this.markers = []; this.visible = true; this.started = false;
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
    if (!c.token) return this.fail('The map is missing its Mapbox access token.');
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
        cooperativeGestures: coop, respectPrefersReducedMotion: true,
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
    this.pinVis = function (restart) {
      if (restart) self.startZoom = map.getZoom();
      el.classList.toggle('mppcm-nopins', map.getZoom() < lim());
    };
    this.pinVis(true); map.on('zoom', function () { self.pinVis(); });
    var lastDc = 0;   // while orbiting every frame ends a move: re-check overlaps at most twice a second
    map.on('moveend', function () { var n = Date.now(); if (!self.orbitRun || n - lastDc > 500) { lastDc = n; declutter(self); } });
    map.on('resize', function () { declutter(self); });
    if (/[?&]mppc-camera(=|&|$)/.test(location.search)) this.cameraPicker();
    map.once('load', function () { self.ph.classList.add('mppcm-gone'); self.orbitUI(); });   // not 'idle': falling snow never idles
    // Divi tabs/toggles and responsive columns change the size without a window resize
    if ('ResizeObserver' in window) new ResizeObserver(function () { map.resize(); }).observe(el);
    // pause the animated weather and the clock while the map is off-screen or the tab is hidden
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { self.visible = es[0].isIntersecting; self.tick(); }).observe(el);
    document.addEventListener('visibilitychange', function () { self.tick(); });
    this.timer = setInterval(function () { self.tick(); }, 60000);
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
  /** ?mppc-camera in the page URL: a box with the current view as a camera setting to copy into the snippet. */
  Instance.prototype.cameraPicker = function () {
    var self = this, map = this.map, el = this.el, box = document.createElement('div');
    box.className = 'mppcm-cam';
    box.innerHTML = '<input readonly aria-label="Camera setting for the snippet"><button type="button">Copy</button>';
    var input = box.firstChild, btn = box.lastChild;
    var show = function () {
      var ce = map.getCenter();
      input.value = "camera: '" + [ce.lng.toFixed(6), ce.lat.toFixed(6), (map.getZoom() - widthZoom(el)).toFixed(2),
        Math.round(map.getPitch()), Math.round(self.orbitRun ? self.orbitMid : map.getBearing())].join(',') + "',";
    };
    btn.addEventListener('click', function () {
      input.select();
      var done = function () { btn.textContent = 'Copied'; setTimeout(function () { btn.textContent = 'Copy'; }, 1500); };
      if (navigator.clipboard) navigator.clipboard.writeText(input.value).then(done, function () { document.execCommand('copy'); done(); });
      else { document.execCommand('copy'); done(); }
    });
    el.appendChild(box); map.on('moveend', show); show();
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
    pois.then(function (rows) { return placed(self, rows); }).then(function (rows) { addPois(self, rows); });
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
    if (key === 'orbit') { if (this.orbitBox) { this.orbitBox.checked = value !== 'off'; this.orbitBox.onchange(); } }
    else if (key === 'terrain') { this.terrainOn = onOff(value); this.refresh(); this.applyTerrain(); }
    else if (key === 'labels' || key === 'theme' || key === 'objects3d') this.applyBasemap(true);
    else if (key === 'pois' || key === 'poisUrl' || key === 'categories' || key === 'hideCategories' || key === 'legend') {
      var self = this, seq = this.poiSeq = (this.poiSeq || 0) + 1;      // only the latest change draws (no doubled pins)
      var draw = function (rows) {
        if (seq !== self.poiSeq) return;
        self.markers.forEach(function (m) { m.remove(); }); self.markers = [];
        if (self.legendEl) { self.legendEl.remove(); self.legendEl = null; }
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
