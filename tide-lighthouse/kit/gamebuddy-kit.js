/* GameBuddy Kit (see KIT_VERSION below) — engine-agnostic runtime + FLUX SDK/UI bridge + probe (window.__GAMEBUDDY__).
 * Load as a classic <script> BEFORE the game module. Protocol: gamebuddy/kit/PROBE.md
 * The game calls GameBuddyKit.create({...}) exactly once.
 */
(function () {
  "use strict";
  var KIT_VERSION = "0.10.0";
  var PROTOCOL = "0.6";
  var STEP = 1 / 60;
  var CORE_ACTIONS = ["left", "right", "up", "down", "jump", "fire", "action"];
  var ACTIONS = [
    "left", "right", "up", "down", "jump", "fire", "action",
    "secondary", "shop", "nextWave",
    "slot1", "slot2", "slot3", "slot4", "slot5", "slot6", "slot7", "slot8", "slot9"
  ];
  // test modes are injected by the local verifier (window.__GAMEBUDDY_MODE__); a published game always runs "play"
  var MODE_CFG = window.__GAMEBUDDY_MODE__;
  if (typeof MODE_CFG === "string") MODE_CFG = { mode: MODE_CFG };
  if (!MODE_CFG || typeof MODE_CFG !== "object") MODE_CFG = {};
  var MODE = MODE_CFG.mode === "selftest" || MODE_CFG.mode === "cover" || MODE_CFG.mode === "probe" ? MODE_CFG.mode : "play";
  var SELFTEST = MODE === "selftest";
  var COVER = MODE === "cover"; // packaging screenshot: auto-start, random input, never game over
  var PROBE_ONLY = MODE === "probe"; // fast probe-only harness entry without running full selftest()
  var QUIET = SELFTEST || COVER || PROBE_ONLY;
  // selftest/probe must be reproducible: seed Math.random so the same build always yields the same verdict
  var _seed = 20261123;
  function reseed(s) { _seed = s >>> 0; }
  if (QUIET) {
    Math.random = function () {
      _seed = (_seed + 0x6d2b79f5) >>> 0;
      var t = _seed;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var errors = [];
  var events = [];
  var t0 = performance.now();
  function now() { return Math.round(performance.now() - t0); }
  function pushError(message, stack) {
    if (errors.length < 50) errors.push({ message: String(message), stack: stack ? String(stack).slice(0, 2000) : "", t: now() });
  }
  // ---------- DOM builders: every UI node is created via DOM APIs, text always goes through text nodes ----------
  var SVG_NS = "http://www.w3.org/2000/svg";
  function setAttrs(n, attrs) {
    for (var k in attrs || {}) {
      var v = attrs[k];
      if (v == null || v === false) continue;
      if (/^on/i.test(k)) continue;
      if (k === "style" && typeof v === "object") { for (var s in v) n.style.setProperty(s, v[s]); continue; }
      n.setAttribute(k, v === true ? "" : String(v));
    }
  }
  function append(n, c) {
    if (c == null || c === false || c === "") return;
    if (Array.isArray(c)) { for (var i = 0; i < c.length; i++) append(n, c[i]); return; }
    n.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  function el(tag, attrs, children) {
    var n = document.createElement(tag);
    setAttrs(n, attrs); append(n, children);
    return n;
  }
  function svgEl(tag, attrs, children) {
    var n = document.createElementNS(SVG_NS, tag);
    setAttrs(n, attrs); append(n, children);
    return n;
  }
  function setChildren(host, children) {
    while (host.firstChild) host.removeChild(host.firstChild);
    append(host, children);
  }
  window.addEventListener("error", function (e) {
    if (e.target && e.target !== window && (e.target.src || e.target.href)) {
      pushError("资源加载失败: " + (e.target.src || e.target.href));
    } else {
      pushError(e.message || "error", e.error && e.error.stack);
    }
  }, true);
  window.addEventListener("unhandledrejection", function (e) {
    var r = e.reason;
    pushError((r && r.message) || String(r), r && r.stack);
  });

  // ---------- Kit v0.8 SVG Icon Library, Sanitizer, Themes & Procedural SVG DataURL ----------
  var ICONS = {
    heart: [["path",{"d":"M12 21s-7-4.6-9.2-8.6C1 8.8 3.4 4.5 7.5 4.5c2.1 0 3.6 1.1 4.5 2.6.9-1.5 2.4-2.6 4.5-2.6 4.1 0 6.5 4.3 4.7 7.9C19 16.4 12 21 12 21z","fill":"currentColor"}]],
    shield: [["path",{"d":"M12 2.5l8 3.2v5.8c0 5.3-3.4 9.6-8 11-4.6-1.4-8-5.7-8-11V5.7l8-3.2zm0 3.1L6.5 7.8v3.7c0 3.7 2.3 6.9 5.5 8.1 3.2-1.2 5.5-4.4 5.5-8.1V7.8L12 5.6z","fill":"currentColor"}]],
    gold: [["circle",{"cx":"12","cy":"12","r":"9","fill":"none","stroke":"currentColor","stroke-width":"2"}],["polygon",{"points":"12,6.5 15.8,12 12,17.5 8.2,12","fill":"currentColor"}]],
    sword: [["path",{"d":"M19.5 4.5l-9.8 9.8-2.2-.5-3 3 2.2 2.2 3-3-.5-2.2 9.8-9.8V4.5h-.5zM5 17l2 2","stroke":"currentColor","stroke-width":"2","stroke-linecap":"round","stroke-linejoin":"round","fill":"none"}]],
    bow: [["path",{"d":"M6 4c8 2.5 10.5 13.5 0 16M6 4l12 8-12 8M4 12h15","stroke":"currentColor","stroke-width":"2","stroke-linecap":"round","stroke-linejoin":"round","fill":"none"}]],
    cannon: [["path",{"d":"M4 16l11-9 4 4-9 11-6-6zm11-9l3-2 2 2-2 3M5 19a3 3 0 1 0 6 0 3 3 0 0 0-6 0z","stroke":"currentColor","stroke-width":"2","stroke-linejoin":"round","fill":"none"}]],
    frost: [["path",{"d":"M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17M12 6l-2.5-2M12 6l2.5-2M12 18l-2.5 2M12 18l2.5 2","stroke":"currentColor","stroke-width":"1.9","stroke-linecap":"round","fill":"none"}]],
    bolt: [["polygon",{"points":"13,2 4.5,13.5 11.5,13.5 10.5,22 19.5,10.5 12.5,10.5","fill":"currentColor"}]],
    turret: [["path",{"d":"M7 20h10l-1.2-6H8.2L7 20zm0-8h10V8h3V6h-4.5L14 4h-4L8.5 6H6v6h1z","fill":"currentColor"}]],
    repair: [["path",{"d":"M14.7 6.3a4.5 4.5 0 0 0-5.8 5.8L4 17l3 3 4.9-4.9a4.5 4.5 0 0 0 5.8-5.8l-2.6 2.6-2-2 2.6-2.6z","fill":"currentColor"}]],
    wave: [["path",{"d":"M2 9c2.5-2.5 5-2.5 7.5 0s5 2.5 7.5 0 3.5-2 5-0.5M2 15c2.5-2.5 5-2.5 7.5 0s5 2.5 7.5 0 3.5-2 5-0.5","stroke":"currentColor","stroke-width":"2.1","stroke-linecap":"round","fill":"none"}]],
    skull: [["path",{"d":"M12 3a8 8 0 0 0-8 8c0 3 1.6 5.5 4 6.8V21h8v-3.2c2.4-1.3 4-3.8 4-6.8a8 8 0 0 0-8-8zm-3 9a1.6 1.6 0 1 1 0-3.2A1.6 1.6 0 0 1 9 12zm6 0a1.6 1.6 0 1 1 0-3.2 1.6 1.6 0 0 1 0 3.2z","fill":"currentColor"}]],
    crown: [["polygon",{"points":"3,18 5,7 9.5,12 12,5 14.5,12 19,7 21,18","fill":"currentColor"}]],
    star: [["polygon",{"points":"12,2.5 14.9,8.6 21.6,9.5 16.7,14.2 17.9,20.9 12,17.7 6.1,20.9 7.3,14.2 2.4,9.5 9.1,8.6","fill":"currentColor"}]],
    flame: [["path",{"d":"M12.5 2.5c.6 3.5-2.5 5.4-2.5 8.5 0 1.8 1.3 3.2 3 3.2 2 0 3.2-1.8 3-4 2.4 1.8 3.5 4.3 3.5 6.8a7.5 7.5 0 1 1-15 0c0-3.8 2.6-6.9 8-14.5z","fill":"currentColor"}]],
    gear: [["path",{"d":"M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zm8.5 3.5l-1.9-.7a6.8 6.8 0 0 0-.6-1.5l.9-1.8-1.9-1.9-1.8.9c-.5-.3-1-.5-1.5-.6L13 3.5h-2l-.7 1.9c-.5.1-1 .3-1.5.6l-1.8-.9-1.9 1.9.9 1.8c-.3.5-.5 1-.6 1.5L3.5 11v2l1.9.7c.1.5.3 1 .6 1.5l-.9 1.8 1.9 1.9 1.8-.9c.5.3 1 .5 1.5.6l.7 1.9h2l.7-1.9c.5-.1 1-.3 1.5-.6l1.8.9 1.9-1.9-.9-1.8c.3-.5.5-1 .6-1.5l1.9-.7v-2z","fill":"currentColor"}]],
    ammo: [["path",{"d":"M8 10l2-6 2 6v10H8V10zm6 0l2-6 2 6v10h-4V10zM4 20h16","stroke":"currentColor","stroke-width":"1.9","stroke-linejoin":"round","fill":"none"}]],
    radar: [["circle",{"cx":"12","cy":"12","r":"9","fill":"none","stroke":"currentColor","stroke-width":"1.9"}],["circle",{"cx":"12","cy":"12","r":"4.5","fill":"none","stroke":"currentColor","stroke-width":"1.6"}],["path",{"d":"M12 12l6.3-6.3","stroke":"currentColor","stroke-width":"2","stroke-linecap":"round"}]],
    boot: [["path",{"d":"M7 4h5v7l5.5 3.2A2.5 2.5 0 0 1 19 16.5V19H5v-5l2-3V4z","fill":"currentColor"}]],
    potion: [["path",{"d":"M9 3h6M10 3v4.2L5.6 14.5A3.8 3.8 0 0 0 8.9 20h6.2a3.8 3.8 0 0 0 3.3-5.5L14 7.2V3","stroke":"currentColor","stroke-width":"2","stroke-linecap":"round","stroke-linejoin":"round","fill":"none"}]],
    score: [["path",{"d":"M6 4h12v4a6 6 0 0 1-12 0V4zm-2 1h2v3a2 2 0 0 1-2-2V5zm16 0h-2v3a2 2 0 0 0 2-2V5zM12 14v4m-4 2h8","stroke":"currentColor","stroke-width":"2","stroke-linecap":"round","fill":"none"}]],
    timer: [["circle",{"cx":"12","cy":"13","r":"8","fill":"none","stroke":"currentColor","stroke-width":"2"}],["path",{"d":"M10 2h4M12 9v4l2.8 2","stroke":"currentColor","stroke-width":"2","stroke-linecap":"round"}]],
    gem: [["polygon",{"points":"6,4 18,4 21,9.5 12,20.5 3,9.5","fill":"none","stroke":"currentColor","stroke-width":"2","stroke-linejoin":"round"}],["path",{"d":"M3 9.5h18M9 4l-2 5.5L12 20.5 17 9.5 15 4","stroke":"currentColor","stroke-width":"1.5","fill":"none"}]],
    check: [["path",{"d":"M5 12.5l4.5 4.5L19 7.5","stroke":"currentColor","stroke-width":"2.4","stroke-linecap":"round","stroke-linejoin":"round","fill":"none"}]]
  };
  var ALLOWED_SVG_TAGS = { svg: 1, g: 1, path: 1, circle: 1, ellipse: 1, rect: 1, line: 1, polyline: 1, polygon: 1, defs: 1, lineargradient: 1, radialgradient: 1, stop: 1, clippath: 1 };
  function sanitizeSvg(raw) {
    if (typeof raw !== "string") return "";
    var s = raw.trim();
    if (!/^<svg[\s>]/i.test(s) || !/<\/svg>$/i.test(s)) return "";
    if (/<script|<foreignObject|javascript:|data:text\/html|\bon[a-z]+\s*=/i.test(s)) return "";
    var urls = s.match(/https?:\/\/[^\s"'<>)]+/gi) || [];
    for (var u = 0; u < urls.length; u++) if (!/^https?:\/\/www\.w3\.org\//i.test(urls[u])) return "";
    var tags = s.match(/<\/?([a-zA-Z][\w-]*)/g) || [];
    for (var i = 0; i < tags.length; i++) {
      var tn = tags[i].replace(/^<\/?/, "").toLowerCase();
      if (!ALLOWED_SVG_TAGS[tn]) return "";
    }
    return s;
  }
  // returns an SVG element for a built-in icon, an <img> for a sanitized custom <svg> string, or null
  function renderIconSvg(nameOrSvg, cls) {
    if (!nameOrSvg) return null;
    var c = cls || "gb-ico";
    var spec = ICONS[nameOrSvg];
    if (spec) {
      return svgEl("svg", { "class": c, viewBox: "0 0 24 24", "aria-hidden": "true" },
        spec.map(function (p) { return svgEl(p[0], p[1]); }));
    }
    var clean = sanitizeSvg(nameOrSvg);
    if (clean && !/\sxmlns=/.test(clean)) clean = clean.replace(/^<svg/i, "<svg xmlns=\"" + SVG_NS + "\"");
    return clean ? el("img", { "class": c, alt: "", src: "data:image/svg+xml;charset=utf-8," + encodeURIComponent(clean) }) : null;
  }
  function guessHudMeta(key) {
    var k = String(key || "");
    if (/金币|金|钱|gold|coin|经济/i.test(k)) return { icon: "gold", tone: "gold" };
    if (/城墙|城门|护盾|护甲|壁垒|防线|gate|armor|shield/i.test(k)) return { icon: "shield", tone: "cyan" };
    if (/生命|血|心|hp|lives|life/i.test(k)) return { icon: "heart", tone: "red" };
    if (/波次|波|阶段|层|关|wave|stage|floor|圈/i.test(k)) return { icon: "wave", tone: "violet" };
    if (/弹药|箭|装填|ammo|clip/i.test(k)) return { icon: "ammo", tone: "amber" };
    if (/连击|暴击|combo|streak|火力|武器/i.test(k)) return { icon: "flame", tone: "amber" };
    if (/击杀|击败|歼敌|消灭|kill/i.test(k)) return { icon: "skull", tone: "slate" };
    if (/时间|倒计时|秒|time/i.test(k)) return { icon: "timer", tone: "cyan" };
    if (/塔|炮|防塔|turret/i.test(k)) return { icon: "turret", tone: "cyan" };
    if (/宝石|水晶|能量|法力|gem|mana/i.test(k)) return { icon: "gem", tone: "violet" };
    if (/速度|氮气|speed/i.test(k)) return { icon: "bolt", tone: "amber" };
    if (/分|score/i.test(k)) return { icon: "score", tone: "gold" };
    return { icon: "star", tone: "slate" };
  }
  var THEMES = {
    "medieval-stone": { accent: "#f59e0b", accent2: "#fde68a", surface: "rgba(28,24,21,.84)", border: "rgba(245,158,11,.38)", glow: "rgba(245,158,11,.26)", topGlow: "rgba(251,191,36,.12)" },
    "cyber-neon":     { accent: "#22d3ee", accent2: "#a855f7", surface: "rgba(8,15,32,.84)",  border: "rgba(34,211,238,.44)", glow: "rgba(34,211,238,.34)", topGlow: "rgba(34,211,238,.14)", scanlines: true },
    "arcane-crystal": { accent: "#c084fc", accent2: "#38bdf8", surface: "rgba(20,14,38,.84)", border: "rgba(192,132,252,.4)", glow: "rgba(192,132,252,.32)", topGlow: "rgba(168,85,247,.14)" },
    "frost-citadel":  { accent: "#38bdf8", accent2: "#e0f2fe", surface: "rgba(12,25,44,.84)", border: "rgba(56,189,248,.42)", glow: "rgba(56,189,248,.28)", topGlow: "rgba(125,211,252,.14)" },
    "solar-arcade":   { accent: "#fb923c", accent2: "#facc15", surface: "rgba(24,18,36,.82)", border: "rgba(251,146,60,.42)", glow: "rgba(251,146,60,.3)",  topGlow: "rgba(250,204,21,.12)" },
    "ink-tactical":   { accent: "#38bdf8", accent2: "#cbd5e1", surface: "rgba(15,23,42,.86)", border: "rgba(148,163,184,.36)", glow: "rgba(56,189,248,.22)", topGlow: "rgba(56,189,248,.08)" }
  };
  // procedural textures are drawn with Canvas2D and returned as PNG data URLs (no SVG markup in the package)
  function starPts(cx, cy, ro, ri) {
    var pts = [];
    for (var i = 0; i < 10; i++) {
      var r = i % 2 ? ri : ro, a = -Math.PI / 2 + i * Math.PI / 5;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    return pts;
  }
  function polyPath(pts) {
    var p = new Path2D();
    for (var i = 0; i < pts.length; i++) i ? p.lineTo(pts[i][0], pts[i][1]) : p.moveTo(pts[i][0], pts[i][1]);
    p.closePath();
    return p;
  }
  function ringPath(r) { var p = new Path2D(); p.arc(128, 128, r, 0, Math.PI * 2); return p; }
  function strokeWith(g, path, color, width, alpha, dash) {
    g.save();
    g.globalAlpha = alpha == null ? 1 : alpha;
    g.strokeStyle = color; g.lineWidth = width;
    g.setLineDash(dash || []);
    g.stroke(path);
    g.restore();
  }
  function makeSvgDataUrl(presetOrSvg, opts) {
    var cv = document.createElement("canvas");
    if (SELFTEST || PROBE_ONLY) {
      cv.width = cv.height = 4;
      var g0 = cv.getContext("2d");
      if (g0) { g0.fillStyle = "#8899aa"; g0.fillRect(0, 0, 4, 4); }
      return cv.toDataURL("image/png");
    }
    opts = opts || {};
    var c1 = opts.color || "#38bdf8", c2 = opts.secondary || "#fde047", bg = opts.bg || "none";
    if (presetOrSvg && presetOrSvg.indexOf("<svg") >= 0) {
      var svg = sanitizeSvg(presetOrSvg);
      if (svg && !/\bwidth\s*=/.test(svg)) svg = svg.replace(/^<svg\b/i, "<svg width=\"256\" height=\"256\"");
      return svg ? "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg) : "";
    }
    cv.width = cv.height = 256;
    var g = cv.getContext("2d");
    if (!g) return "";
    g.lineCap = "butt";
    if (presetOrSvg === "rune-ring") {
      strokeWith(g, ringPath(116), c1, 5, 0.88);
      strokeWith(g, ringPath(96), c2, 2.5, 0.8, [10, 7]);
      strokeWith(g, polyPath(starPts(128, 128, 102, 40)), c1, 2.5, 0.68);
      strokeWith(g, ringPath(42), c2, 3, 0.75);
    } else if (presetOrSvg === "tactical-ring") {
      strokeWith(g, ringPath(118), c1, 4, 0.88, [18, 10]);
      strokeWith(g, ringPath(92), c1, 1.8, 0.45);
      g.lineCap = "round";
      strokeWith(g, new Path2D("M128 6v22M128 228v22M6 128h22M228 128h22"), c2, 4, 1);
    } else if (presetOrSvg === "crest-shield") {
      var grad = g.createLinearGradient(0, 0, 256, 256);
      grad.addColorStop(0, c2); grad.addColorStop(1, c1);
      var shield = new Path2D("M128 18l92 36v68c0 60-39 106-92 120-53-14-92-60-92-120V54l92-36z");
      g.fillStyle = bg === "none" ? "#1e293b" : bg;
      g.fill(shield);
      strokeWith(g, shield, grad, 12, 1);
      g.fillStyle = grad;
      g.fill(polyPath(starPts(128, 130, 72, 32)));
    } else if (presetOrSvg === "masonry-tile") {
      g.fillStyle = bg === "none" ? "#94a3b8" : bg;
      g.fillRect(0, 0, 256, 256);
      strokeWith(g, new Path2D("M0 64h256M0 128h256M0 192h256M64 0v64M192 0v64M128 64v64M0 128v64M128 128v64M64 192v64M192 192v64"), c1, 4, 0.55);
      g.save();
      g.globalAlpha = 0.28; g.fillStyle = c2;
      [[6, 6, 52], [70, 6, 116], [6, 70, 116], [134, 70, 116], [6, 134, 116], [70, 198, 116]].forEach(function (r) { g.fillRect(r[0], r[1], r[2], 10); });
      g.restore();
    } else {
      var star = polyPath(starPts(128, 134, 122, 45));
      g.fillStyle = c1;
      g.fill(star);
      strokeWith(g, star, c2, 6, 1);
    }
    return cv.toDataURL("image/png");
  }


  // ---------- FLUX SDK v1 bridge & standalone fallback (never bundle flux-sdk.js) ----------
  var _localFallbackSdk = null;
  function createLocalFallbackSdk() {
    var sc = 0;
    var ls = { ready: [], score: [], result: [] };
    var info = { mode: "standalone", user: null };
    function fire(name, payload) {
      (ls[name] || []).slice().forEach(function (cb) { try { cb(payload); } catch (e) {} });
    }
    return {
      __standalone: true,
      ready: function () { return Promise.resolve(info); },
      startRound: function () { sc = 0; fire("score", sc); return Promise.resolve(); },
      addScore: function (delta) {
        var d = Math.round(Number(delta) || 0);
        if (d) { sc += d; fire("score", sc); }
        return sc;
      },
      setScore: function (total) {
        var n = Math.round(Number(total) || 0);
        sc = n; fire("score", sc); return sc;
      },
      getScore: function () { return sc; },
      submitScore: function (finalScore) {
        var fin = (finalScore !== undefined && finalScore !== null) ? Math.round(Number(finalScore) || 0) : sc;
        var res = { status: "standalone", score: fin, message: "本地调试模式，成绩未上报" };
        sc = 0;
        fire("result", res);
        return Promise.resolve(res);
      },
      getMode: function () { return "standalone"; },
      getUser: function () { return null; },
      on: function (name, cb) {
        if (ls[name] && typeof cb === "function") {
          ls[name].push(cb);
          if (name === "ready") cb(info);
        }
      },
      off: function (name, cb) {
        if (ls[name]) ls[name] = ls[name].filter(function (fn) { return fn !== cb; });
      }
    };
  }
  function getFluxSdk() {
    if (window.FluxSDK) return window.FluxSDK;
    if (window.FluxUI && typeof window.FluxUI.sdk === "function") return window.FluxUI.sdk();
    if (!_localFallbackSdk) _localFallbackSdk = createLocalFallbackSdk();
    return _localFallbackSdk;
  }
  function formatFluxScore(n) {
    if (window.FluxUI && typeof window.FluxUI.formatScore === "function") return window.FluxUI.formatScore(n);
    return Math.round(Number(n) || 0).toLocaleString("en-US");
  }
  var sdkReady = QUIET;
  var _sdkReportedScore = 0;
  var _roundStartMs = 0;
  var _roundSimMs = 0;
  var _scoreTimeline = [];
  var _lastRoundTimeline = { elapsedMs: 0, finalScore: 0, events: [] };
  var _bestSelftestTimeline = null;
  var _sdkSubmittedThisRound = false;
  var _restartConfirmOpen = false;

  function cleanScoreTag(tag) {
    if (tag === undefined || tag === null) return "";
    return String(tag).replace(/[^\w.:-]/g, "").slice(0, 24);
  }
  function updateFluxScoreDisplay(val) {
    if (scoreValEl) scoreValEl.textContent = formatFluxScore(val);
  }
  function recordScoreDelta(delta, tag) {
    var d = Math.round(Number(delta) || 0);
    if (!d) return _sdkReportedScore;
    if (_sdkReportedScore + d < 0) d = -_sdkReportedScore;
    if (!d) return _sdkReportedScore;
    _sdkReportedScore += d;
    var t = QUIET ? Math.round(_roundSimMs) : Math.max(0, Math.round(performance.now() - _roundStartMs));
    if (_scoreTimeline.length && t < _scoreTimeline[_scoreTimeline.length - 1][1]) t = _scoreTimeline[_scoreTimeline.length - 1][1];
    var ct = cleanScoreTag(tag);
    if (_scoreTimeline.length < 20000) _scoreTimeline.push(ct ? [d, t, ct] : [d, t]);
    if (!QUIET) {
      try { getFluxSdk().addScore(d, ct || undefined); } catch (e) {}
      updateFluxScoreDisplay(_sdkReportedScore);
    }
    return _sdkReportedScore;
  }
  function syncScoreFromTotal(total, tag) {
    var n = Number(total);
    if (!isFinite(n)) return _sdkReportedScore;
    var target = Math.max(0, Math.round(n));
    var diff = target - _sdkReportedScore;
    if (diff !== 0) return recordScoreDelta(diff, tag || "score");
    return _sdkReportedScore;
  }
  function renderSdkPending(box, text) {
    if (!box) return;
    if (window.FluxUI && typeof window.FluxUI.renderPending === "function") {
      window.FluxUI.renderPending(box, text);
      return;
    }
    box.className = "flux-result flux-result--pending";
    setChildren(box, el("div", { "class": "flux-result__title" }, text || "成绩上报中…"));
  }
  function renderSdkResult(box, res) {
    if (!box) return;
    if (window.FluxUI && typeof window.FluxUI.renderResult === "function") {
      window.FluxUI.renderResult(box, res);
      return;
    }
    var st = (res && res.status) || "standalone";
    box.className = "flux-result flux-result--" + String(st).replace(/[^\w-]/g, "");
    setChildren(box, [
      el("div", { "class": "flux-result__title" }, st === "recorded" ? "成绩已记录" : st === "rejected" ? "成绩未通过校验" : "本地调试"),
      el("div", { "class": "flux-result__message" }, (res && res.message) || "")
    ]);
  }

  // ---------- DOM: FLUX UI shell + 3D stage, atmosphere, HUD, overlay, SVG+CSS UI ----------
  // styles live in kit/gamebuddy-kit.css (linked from index.html); add the link only if an older index.html lacks it
  if (!document.querySelector("link[href$=\"gamebuddy-kit.css\"]")) {
    document.head.appendChild(el("link", { rel: "stylesheet", href: "./kit/gamebuddy-kit.css" }));
  }
  var appRoot = document.createElement("div");
  appRoot.id = "gb-app";
  appRoot.className = "flux-app";
  var fluxHudBar = document.createElement("header");
  fluxHudBar.id = "gb-flux-hud";
  fluxHudBar.className = "flux-hud";
  if (QUIET) fluxHudBar.style.display = "none";
  var scoreItem = document.createElement("div");
  scoreItem.className = "flux-hud__item";
  var scoreValEl = el("span", { "class": "flux-hud__value", id: "gb-score-val" }, "0");
  append(scoreItem, [el("span", { "class": "flux-hud__label" }, "得分"), scoreValEl]);
  var hud = document.createElement("div");
  hud.id = "gb-hud";
  var hudSpacer = document.createElement("div");
  hudSpacer.className = "flux-hud__spacer";
  var hudActions = document.createElement("div");
  hudActions.className = "flux-hud__actions";
  var modeBadgeEl = document.createElement("span");
  modeBadgeEl.id = "gb-mode-badge";
  modeBadgeEl.className = "flux-badge flux-badge--standalone";
  modeBadgeEl.textContent = "本地调试";
  var muteBtnEl = document.createElement("button");
  muteBtnEl.type = "button";
  muteBtnEl.id = "gb-mute-btn";
  muteBtnEl.className = "flux-btn flux-btn--sm flux-btn--ghost";
  muteBtnEl.title = "切换音效 [M]";
  muteBtnEl.textContent = "音效";
  var pauseBtnEl = document.createElement("button");
  pauseBtnEl.type = "button";
  pauseBtnEl.id = "gb-pause-btn";
  pauseBtnEl.className = "flux-btn flux-btn--sm flux-btn--ghost";
  pauseBtnEl.title = "暂停 [P / Esc]";
  pauseBtnEl.textContent = "暂停";
  hudActions.appendChild(modeBadgeEl);
  hudActions.appendChild(muteBtnEl);
  hudActions.appendChild(pauseBtnEl);
  fluxHudBar.appendChild(scoreItem);
  fluxHudBar.appendChild(hud);
  fluxHudBar.appendChild(hudSpacer);
  fluxHudBar.appendChild(hudActions);
  var stageEl = document.createElement("main");
  stageEl.id = "gb-stage";
  stageEl.className = "flux-stage";
  var canvas = document.createElement("canvas");
  canvas.id = "gb-canvas";
  canvas.className = "flux-canvas";
  canvas.tabIndex = 0;
  var atmoEl = document.createElement("div");
  atmoEl.id = "gb-atmo";
  var overlay = document.createElement("div");
  overlay.id = "gb-overlay";
  overlay.className = "flux-overlay";
  append(overlay, el("div", { "class": "flux-panel gb-panel-box" }, [
    el("p", { "class": "flux-panel__eyebrow" }, "FLUX 3D"),
    el("h1", { "class": "flux-panel__title" }, "加载中…")
  ]));
  var pauseOverlay = document.createElement("div");
  pauseOverlay.id = "gb-pause";
  pauseOverlay.className = "flux-overlay is-hidden";
  var banner = document.createElement("div"); banner.id = "gb-banner";
  var bar = document.createElement("div"); bar.id = "gb-bar";
  var barLabel = el("span"), barGhost = el("u"), barFill = el("b");
  append(bar, [barLabel, el("i", null, [barGhost, barFill])]);
  var flash = document.createElement("div"); flash.id = "gb-flash";
  var floatsEl = document.createElement("div"); floatsEl.id = "gb-floats";
  var crosshairEl = document.createElement("div"); crosshairEl.id = "gb-crosshair";
  var chNodes = {
    bg: svgEl("circle", { "class": "gb-ch-bg", cx: 0, cy: 0, r: 24, fill: "none", stroke: "rgba(255,255,255,.16)", "stroke-width": 2 }),
    arc: svgEl("circle", { "class": "gb-ch-arc", cx: 0, cy: 0, r: 24, fill: "none", stroke: "#38bdf8", "stroke-width": 2.4, "stroke-linecap": "round", transform: "rotate(-90)", "stroke-dasharray": "0 200" }),
    ring: svgEl("circle", { "class": "gb-ch-ring", cx: 0, cy: 0, r: 14, fill: "none", stroke: "#38bdf8", "stroke-width": 1.5, opacity: ".7" }),
    arms: svgEl("g", { "class": "gb-ch-arms", stroke: "#38bdf8", "stroke-width": 2, "stroke-linecap": "round", fill: "none" }),
    armPath: svgEl("path", { d: "" }),
    armPoly: svgEl("polygon", { points: "", "stroke-width": 1.6 }),
    hit: svgEl("g", { "class": "gb-ch-hit", stroke: "#ef4444", "stroke-width": 2.4, "stroke-linecap": "round", opacity: 0 },
      svgEl("path", { d: "M-8-8L-3-3M8-8L3-3M-8 8L-3 3M8 8L3 3" })),
    dot: svgEl("circle", { "class": "gb-ch-dot", cx: 0, cy: 0, r: 2, fill: "#f8fafc" })
  };
  append(chNodes.arms, [chNodes.armPath, chNodes.armPoly]);
  append(crosshairEl, svgEl("svg", { viewBox: "-52 -52 104 104", "aria-hidden": "true" },
    [chNodes.bg, chNodes.arc, chNodes.ring, chNodes.arms, chNodes.hit, chNodes.dot]));
  var uiLayer = document.createElement("div"); uiLayer.id = "gb-ui-layer";
  var actionsEl = document.createElement("div"); actionsEl.id = "gb-actions";
  var panelWrap = document.createElement("div"); panelWrap.id = "gb-panel-wrap";
  var panelEl = document.createElement("div"); panelEl.id = "gb-panel";
  panelWrap.appendChild(panelEl);
  uiLayer.appendChild(actionsEl);
  uiLayer.appendChild(panelWrap);
  // 防止点击内置 UI 或顶栏按钮时误触发画布开火 / 放塔
  function stopUiPtr(e) { e.stopPropagation(); }
  actionsEl.addEventListener("pointerdown", stopUiPtr);
  panelWrap.addEventListener("pointerdown", stopUiPtr);
  fluxHudBar.addEventListener("pointerdown", stopUiPtr);
  panelWrap.addEventListener("click", function (e) {
    if (e.target === panelWrap && panelConfig && typeof panelConfig.onClose === "function") panelConfig.onClose();
  });

  function mountDom() {
    stageEl.appendChild(canvas);
    stageEl.appendChild(atmoEl);
    stageEl.appendChild(flash);
    stageEl.appendChild(floatsEl);
    stageEl.appendChild(crosshairEl);
    stageEl.appendChild(bar);
    stageEl.appendChild(banner);
    stageEl.appendChild(uiLayer);
    stageEl.appendChild(pauseOverlay);
    stageEl.appendChild(overlay);
    appRoot.appendChild(fluxHudBar);
    appRoot.appendChild(stageEl);
    document.body.appendChild(appRoot);
  }
  if (document.body) mountDom(); else document.addEventListener("DOMContentLoaded", mountDom);

  // ---------- input ----------
  var input = { aimX: 0, aimY: 0 };
  var prevInput = {};
  var edgeQueue = {};
  var framePressed = {};
  ACTIONS.forEach(function (a) { input[a] = false; prevInput[a] = false; edgeQueue[a] = false; framePressed[a] = false; });
  var KEYMAP = {
    ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
    ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down",
    Space: "jump", KeyJ: "fire", KeyK: "action", KeyE: "action", ShiftLeft: "action",
    Tab: "shop", KeyB: "shop", KeyN: "nextWave",
    Digit1: "slot1", Digit2: "slot2", Digit3: "slot3", Digit4: "slot4", Digit5: "slot5",
    Digit6: "slot6", Digit7: "slot7", Digit8: "slot8", Digit9: "slot9"
  };

  // ---------- floatText pool (DOM, 0 WebGL draw calls) ----------
  var MAX_FLOATS = 48;
  var floatPool = [];
  function ensureFloatPool() {
    if (floatPool.length) return;
    for (var i = 0; i < MAX_FLOATS; i++) {
      var el = document.createElement("span");
      el.className = "gb-ft";
      floatsEl.appendChild(el);
      floatPool.push({ el: el, active: false, x: 0, y: 0, dy: -46, age: 0, dur: 0.72, mergeKey: null, numVal: null, crit: false, baseSize: 15 });
    }
  }
  function clearFloats() {
    for (var i = 0; i < floatPool.length; i++) {
      floatPool[i].active = false;
      floatPool[i].el.style.display = "none";
    }
  }
  function updateFloats(dt) {
    if (SELFTEST || COVER || !floatPool.length) return;
    var w = window.innerWidth || 960, h = window.innerHeight || 600;
    for (var i = 0; i < floatPool.length; i++) {
      var f = floatPool[i];
      if (!f.active) continue;
      f.age += dt;
      if (f.age >= f.dur) { f.active = false; f.el.style.display = "none"; continue; }
      var k = f.age / f.dur;
      var ease = 1 - (1 - k) * (1 - k);
      var px = f.x * w, py = f.y * h + f.dy * ease;
      var sc = f.crit ? (1.28 - 0.25 * k) : (1.06 - 0.12 * k);
      f.el.style.opacity = String(k < 0.7 ? 1 : Math.max(0, (1 - k) / 0.3));
      f.el.style.transform = "translate3d(" + px.toFixed(1) + "px," + py.toFixed(1) + "px,0) translate(-50%,-50%) scale(" + sc.toFixed(2) + ")";
    }
  }
  function parseSignedNumber(str) {
    var m = String(str).trim().match(/^([+-]?)(\d+(?:\.\d+)?)$/);
    return m ? { sign: m[1], val: parseFloat(m[2]) } : null;
  }
  function spawnFloatText(text, x, y, opts) {
    if (SELFTEST || COVER) return;
    ensureFloatPool();
    opts = opts || {};
    var w = window.innerWidth || 960, h = window.innerHeight || 600;
    var sx = +x || 0.5, sy = +y || 0.5;
    if (opts.coord === "ndc") { sx = (sx + 1) * 0.5; sy = (1 - sy) * 0.5; }
    else if (Math.abs(sx) > 1.5 || Math.abs(sy) > 1.5) { sx = sx / w; sy = sy / h; }
    sx = Math.max(0.03, Math.min(0.97, sx));
    sy = Math.max(0.05, Math.min(0.94, sy));
    var txt = String(text == null ? "" : text);
    var parsed = parseSignedNumber(txt);
    if (opts.mergeKey) {
      for (var i = 0; i < floatPool.length; i++) {
        var cur = floatPool[i];
        if (cur.active && cur.mergeKey === opts.mergeKey && cur.age <= 0.18 && parsed && cur.numVal != null) {
          cur.numVal += parsed.val;
          cur.age = 0;
          cur.x = sx; cur.y = sy;
          cur.crit = cur.crit || !!opts.crit;
          cur.el.textContent = parsed.sign + Math.round(cur.numVal) + (cur.crit ? "!" : "");
          if (opts.color) cur.el.style.color = opts.color;
          return;
        }
      }
    }
    var slot = null, oldest = floatPool[0];
    for (var j = 0; j < floatPool.length; j++) {
      if (!floatPool[j].active) { slot = floatPool[j]; break; }
      if (floatPool[j].age > oldest.age) oldest = floatPool[j];
    }
    slot = slot || oldest;
    slot.active = true;
    slot.x = sx; slot.y = sy;
    slot.dy = typeof opts.dy === "number" ? opts.dy : (opts.crit ? -62 : -44);
    slot.age = 0;
    slot.dur = typeof opts.duration === "number" ? Math.max(0.2, opts.duration) : (opts.crit ? 0.9 : 0.72);
    slot.mergeKey = opts.mergeKey || null;
    slot.numVal = parsed ? parsed.val : null;
    slot.crit = !!opts.crit;
    slot.baseSize = typeof opts.size === "number" ? opts.size : (opts.crit ? 19 : 15);
    slot.el.textContent = txt;
    slot.el.style.color = opts.color || (opts.crit ? "#facc15" : "#f8fafc");
    slot.el.style.fontSize = slot.baseSize + "px";
    slot.el.style.opacity = "1";
    slot.el.style.display = "block";
    slot.el.style.transform = "translate3d(" + (sx * w).toFixed(1) + "px," + (sy * h).toFixed(1) + "px,0) translate(-50%,-50%)";
  }

  // ---------- vector SVG crosshair & trauma shake ----------
  var crosshairCfg = null;
  var lastChStyleKey = "";
  function applyTheme(presetOrCfg) {
    if (!presetOrCfg) return;
    var presetName = typeof presetOrCfg === "string" ? presetOrCfg : presetOrCfg.preset;
    var base = THEMES[presetName] || THEMES["ink-tactical"];
    var cfg = typeof presetOrCfg === "object" ? Object.assign({}, base, presetOrCfg) : base;
    var rootStyle = document.documentElement.style;
    if (cfg.accent) rootStyle.setProperty("--gb-accent", cfg.accent);
    if (cfg.accent2) rootStyle.setProperty("--gb-accent-2", cfg.accent2);
    if (cfg.surface) rootStyle.setProperty("--gb-surface", cfg.surface);
    if (cfg.border) rootStyle.setProperty("--gb-border", cfg.border);
    if (cfg.glow) rootStyle.setProperty("--gb-glow", cfg.glow);
    if (cfg.topGlow != null) rootStyle.setProperty("--gb-top-glow", cfg.topGlow === false ? "transparent" : cfg.topGlow);
    atmoEl.style.display = cfg.vignette === false ? "none" : "block";
    atmoEl.classList.toggle("has-scan", !!cfg.scanlines);
    if (typeof cfg.danger === "number") atmoEl.classList.toggle("is-danger", cfg.danger > 0.25);
  }
  function renderCrosshair() {
    if (QUIET || !crosshairCfg || !crosshairCfg.visible || phase !== "playing") {
      crosshairEl.style.display = "none";
      canvas.style.cursor = "";
      return;
    }
    var w = window.innerWidth || 960, h = window.innerHeight || 600;
    var px = (input.aimX + 1) * 0.5 * w;
    var py = (1 - input.aimY) * 0.5 * h;
    var spread = Math.max(0, Math.min(1, +crosshairCfg.spread || 0));
    var hit = Math.max(0, Math.min(1, +crosshairCfg.hit || 0));
    var arcVal = Math.max(0, Math.min(1, +(crosshairCfg.charge != null ? crosshairCfg.charge : crosshairCfg.heat) || 0));
    var st = crosshairCfg.style || "tactical";
    var gap = +(6 + spread * 18 - hit * 3).toFixed(1);
    var col = hit > 0.05 ? (crosshairCfg.crit ? "#facc15" : "#ef4444") : arcVal > 0.78 ? "#f97316" : (crosshairCfg.color || "var(--gb-accent)");
    canvas.style.cursor = "none";
    crosshairEl.style.display = "block";
    crosshairEl.style.transform = "translate3d(" + px.toFixed(1) + "px," + py.toFixed(1) + "px,0)";

    var r = +(12 + spread * 14 - hit * 3).toFixed(1);
    chNodes.ring.setAttribute("r", String(st === "dot" ? 6 : r));
    chNodes.ring.setAttribute("stroke", col);
    chNodes.ring.setAttribute("opacity", st === "siege" ? "0.45" : (arcVal > 0.65 || hit > 0.05 ? "0.95" : "0.6"));
    chNodes.bg.style.display = arcVal > 0.02 ? "block" : "none";
    if (arcVal > 0.02) {
      var circ = 150.8;
      chNodes.arc.style.display = "block";
      chNodes.arc.setAttribute("stroke", arcVal > 0.78 ? "#f97316" : (crosshairCfg.charge != null ? "#fde047" : col));
      chNodes.arc.setAttribute("stroke-dasharray", (circ * arcVal).toFixed(1) + " 200");
    } else {
      chNodes.arc.style.display = "none";
    }
    var g2 = +(gap + 8).toFixed(1);
    var styleKey = st + "|" + gap + "|" + col;
    if (styleKey !== lastChStyleKey) {
      lastChStyleKey = styleKey;
      chNodes.arms.setAttribute("stroke", col);
      var pathD = "", polyPts = "", pathW = "2";
      if (st === "siege") {
        // Ballistic rangefinder: horizontal brackets + drop ladder ticks below reticle
        pathD = "M-" + g2 + " 0H-" + gap + "M" + gap + " 0H" + g2 + "M0 -" + g2 + "V-" + gap + "M-4 " + (gap + 5) + "H4M-6 " + (gap + 12) + "H6M-3 " + (gap + 19) + "H3";
      } else if (st === "arcane") {
        var d = +(gap + 4).toFixed(1);
        polyPts = "0,-" + d + " " + d + ",0 0," + d + " -" + d + ",0";
      } else if (st === "sniper") {
        pathD = "M-28 0H-" + gap + "M" + gap + " 0H28M0 -28V-" + gap + "M0 " + gap + "V28";
        pathW = "1.4";
      } else if (st !== "dot") {
        pathD = "M0 -" + g2 + "V-" + gap + "M0 " + gap + "V" + g2 + "M-" + g2 + " 0H-" + gap + "M" + gap + " 0H" + g2;
      }
      chNodes.armPath.setAttribute("d", pathD);
      chNodes.armPath.setAttribute("stroke-width", pathW);
      chNodes.armPath.style.display = pathD ? "" : "none";
      chNodes.armPoly.setAttribute("points", polyPts);
      chNodes.armPoly.style.display = polyPts ? "" : "none";
    }
    chNodes.hit.setAttribute("opacity", hit > 0.04 ? String(Math.min(1, hit * 1.4).toFixed(2)) : "0");
    if (crosshairCfg.crit) chNodes.hit.setAttribute("stroke", "#facc15");
    else chNodes.hit.setAttribute("stroke", "#ef4444");
  }

  var shakeState = { trauma: 0, decay: 2.8, t: 0 };
  function addShake(trauma, opts) {
    var v = Math.max(0, Math.min(1, +trauma || 0));
    if (v > shakeState.trauma) shakeState.trauma = v;
    if (opts && typeof opts.decay === "number" && opts.decay > 0) shakeState.decay = opts.decay;
  }
  function stepShake(dt) {
    shakeState.t += dt;
    var intensity = shakeState.trauma * shakeState.trauma;
    var out = {
      x: intensity ? Math.sin(shakeState.t * 53) * intensity : 0,
      y: intensity ? Math.cos(shakeState.t * 67) * intensity : 0,
      angle: intensity ? Math.sin(shakeState.t * 41) * intensity * 0.025 : 0,
      intensity: intensity
    };
    shakeState.trauma = Math.max(0, shakeState.trauma - shakeState.decay * dt);
    return out;
  }

  // ---------- v0.7 interactive action bar & armory/shop panel ----------
  var actionItems = [];
  var panelItems = [];
  var actionMap = Object.create(null);
  var lastActionsSig = "";
  var lastPanelSig = "";
  var panelConfig = null;

  function rebuildActionMap() {
    actionMap = Object.create(null);
    for (var i = 0; i < actionItems.length; i++) {
      var a = actionItems[i];
      if (a && a.id) actionMap[a.id] = { item: a, source: "actions" };
    }
    for (var j = 0; j < panelItems.length; j++) {
      var p = panelItems[j];
      if (p && p.id) actionMap[p.id] = { item: p, source: "panel" };
    }
  }
  function invokeAction(id) {
    var rec = actionMap[id];
    if (!rec || !rec.item || rec.item.disabled) return false;
    if (typeof rec.item.onSelect === "function") {
      try {
        rec.item.onSelect(rec.item);
        api.emit("ui-action", { id: id, source: rec.source });
        return true;
      } catch (e) {
        pushError(e && e.message, e && e.stack);
        return false;
      }
    }
    return false;
  }
  function serializeItems(list) {
    return (list || []).map(function (it) {
      if (!it) return null;
      var cd = typeof it.cooldown === "number" ? Math.round(it.cooldown * 25) : 0;
      return [it.id, it.key, it.label, it.sublabel, it.desc, it.stat, it.cost, !!it.affordable, it.level, it.maxLevel, !!it.active, !!it.disabled, it.badge, it.icon, it.tier, cd];
    });
  }
  function renderLevelPips(lv, maxLv) {
    if (lv == null || maxLv == null || maxLv <= 0 || maxLv > 6) return null;
    var pips = [];
    for (var i = 0; i < maxLv; i++) pips.push(el("i", { "class": "gb-pip" + (i < lv ? " on" : "") }));
    return el("span", { "class": "gb-pips" }, pips);
  }
  function setActions(items) {
    if (!Array.isArray(items) || !items.length) {
      actionItems = [];
      rebuildActionMap();
      if (lastActionsSig !== "") { lastActionsSig = ""; actionsEl.style.display = "none"; setChildren(actionsEl, null); }
      return;
    }
    actionItems = items.slice();
    rebuildActionMap();
    if (QUIET) return;
    var sigStr = JSON.stringify(serializeItems(actionItems));
    if (sigStr === lastActionsSig) return;
    lastActionsSig = sigStr;
    actionsEl.style.display = "flex";
    var btns = [];
    for (var i = 0; i < actionItems.length; i++) {
      var it = actionItems[i];
      if (!it) continue;
      var lvText = (it.level != null && it.maxLevel != null) ? ("Lv" + it.level + "/" + it.maxLevel) : (it.sublabel || "");
      var costText = it.cost != null ? (typeof it.cost === "number" ? (it.cost + "金") : String(it.cost)) : "";
      var cd = typeof it.cooldown === "number" ? Math.max(0, Math.min(1, it.cooldown)) : 0;
      var cdEl = null;
      if (cd > 0.02) {
        cdEl = el("span", { "class": "gb-act-cd" });
        cdEl.style.background = "conic-gradient(rgba(2,6,23,.76) " + Math.round(cd * 360) + "deg,transparent 0)";
      }
      btns.push(el("button", {
        type: "button",
        "class": "gb-act" + (it.active ? " is-active" : "") + (it.disabled ? " is-disabled" : ""),
        "data-tier": it.tier || null,
        "data-act-id": it.id
      }, [
        cdEl,
        el("div", { "class": "gb-act-top" }, [
          it.key ? el("span", { "class": "gb-act-key" }, it.key) : el("span"),
          renderLevelPips(it.level, it.maxLevel),
          it.affordable && !it.disabled && cd <= 0.02 ? el("span", { "class": "gb-act-dot", title: "可购买/可用" }) : null
        ]),
        el("div", { "class": "gb-act-lbl" }, [renderIconSvg(it.icon), el("span", null, it.label || it.id)]),
        el("div", { "class": "gb-act-sub" }, [
          el("span", null, lvText),
          costText ? el("span", { "class": "gb-act-cost" }, costText) : null
        ])
      ]));
    }
    setChildren(actionsEl, btns);
  }
  actionsEl.addEventListener("click", function (e) {
    var btn = e.target && e.target.closest ? e.target.closest("[data-act-id]") : null;
    if (!btn) return;
    e.stopPropagation();
    invokeAction(btn.getAttribute("data-act-id"));
  });

  function setPanel(cfg) {
    panelConfig = cfg || null;
    panelItems = [];
    if (cfg && Array.isArray(cfg.columns)) {
      for (var c = 0; c < cfg.columns.length; c++) {
        var col = cfg.columns[c];
        if (col && Array.isArray(col.items)) {
          for (var i = 0; i < col.items.length; i++) if (col.items[i]) panelItems.push(col.items[i]);
        }
      }
    }
    rebuildActionMap();
    if (QUIET) return;
    if (!cfg || !cfg.open) {
      if (lastPanelSig !== "") { lastPanelSig = ""; panelWrap.style.display = "none"; setChildren(panelEl, null); }
      return;
    }
    var sigStr = JSON.stringify({
      t: cfg.title, s: cfg.subtitle, f: cfg.footer, i: cfg.icon,
      cols: (cfg.columns || []).map(function (col) { return { t: col.title, i: col.icon, it: serializeItems(col.items) }; })
    });
    if (sigStr === lastPanelSig) return;
    lastPanelSig = sigStr;
    panelWrap.style.display = "flex";
    var cols = [];
    for (var ci = 0; ci < (cfg.columns || []).length; ci++) {
      var colObj = cfg.columns[ci];
      var rows = [el("h4", null, [renderIconSvg(colObj.icon), colObj.title || ""])];
      for (var ri = 0; ri < (colObj.items || []).length; ri++) {
        var it = colObj.items[ri];
        if (!it) continue;
        var lv = (it.level != null && it.maxLevel != null) ? (" Lv" + it.level + "/" + it.maxLevel) : "";
        var cost = it.cost != null ? (typeof it.cost === "number" ? (it.cost + " 金") : String(it.cost)) : "";
        rows.push(el("div", { "class": "gb-pnl-row" + (it.disabled ? " is-disabled" : ""), "data-pnl-id": it.id }, [
          el("div", { "class": "gb-pnl-row-l" }, [
            el("div", { "class": "gb-pnl-row-t" }, [
              it.key ? el("span", { "class": "gb-act-key" }, it.key) : null,
              renderIconSvg(it.icon),
              el("span", null, String(it.label || it.id) + lv),
              renderLevelPips(it.level, it.maxLevel),
              it.affordable && !it.disabled ? el("span", { "class": "gb-act-dot" }) : null
            ]),
            it.desc || it.stat ? el("div", { "class": "gb-pnl-row-d" }, it.stat || it.desc) : null
          ]),
          el("div", { "class": "gb-pnl-row-r" }, [
            cost ? el("span", { "class": "gb-act-cost" }, cost) : null,
            it.badge ? el("span", { "class": "gb-pnl-row-d" }, it.badge) : null
          ])
        ]));
      }
      cols.push(el("div", { "class": "gb-pnl-col" }, rows));
    }
    setChildren(panelEl, [
      el("div", { "class": "gb-pnl-hd" }, [
        el("div", null, [
          el("h3", null, [renderIconSvg(cfg.icon || "gear"), cfg.title || "军械库"]),
          cfg.subtitle ? el("div", { "class": "gb-pnl-sub" }, cfg.subtitle) : null
        ]),
        el("button", { type: "button", "class": "gb-pnl-close", "data-pnl-close": "1" }, "关闭 [Tab]")
      ]),
      el("div", { "class": "gb-pnl-cols" }, cols),
      cfg.footer ? el("div", { "class": "gb-pnl-ft" }, cfg.footer) : null
    ]);
  }
  panelEl.addEventListener("click", function (e) {
    if (e.target && e.target.getAttribute && e.target.getAttribute("data-pnl-close")) {
      e.stopPropagation();
      if (panelConfig && typeof panelConfig.onClose === "function") panelConfig.onClose();
      else setPanel(null);
      return;
    }
    var row = e.target && e.target.closest ? e.target.closest("[data-pnl-id]") : null;
    if (!row) return;
    e.stopPropagation();
    invokeAction(row.getAttribute("data-pnl-id"));
  });

  // ---------- engine-agnostic draw stats: wrap WebGL draw calls ----------
  var glStat = { calls: 0, triangles: 0, lastCalls: 0, lastTriangles: 0, maxCalls: 0, maxTriangles: 0 };
  (function hookGL() {
    var TRI = 4, STRIP = 5, FAN = 6;
    function tris(mode, count, inst) {
      var n = mode === TRI ? count / 3 : (mode === STRIP || mode === FAN) ? Math.max(0, count - 2) : 0;
      return n * (inst || 1);
    }
    [window.WebGLRenderingContext, window.WebGL2RenderingContext].forEach(function (C) {
      if (!C) return;
      var P = C.prototype;
      [["drawArrays", 0, 2, -1], ["drawElements", 0, 1, -1], ["drawArraysInstanced", 0, 2, 3],
       ["drawElementsInstanced", 0, 1, 4], ["drawRangeElements", 0, 3, -1]].forEach(function (d) {
        var orig = P[d[0]];
        if (typeof orig !== "function" || orig.__gb) return;
        var w = function () {
          glStat.calls++;
          glStat.triangles += tris(arguments[d[1]], arguments[d[2]], d[3] >= 0 ? arguments[d[3]] : 1);
          return orig.apply(this, arguments);
        };
        w.__gb = true;
        P[d[0]] = w;
      });
    });
  })();
  var game = null;
  var phase = "boot";
  var knobs = {};
  var knobReads = {};
  var perfStat = { renders: 0, renderMs: 0 };
  var api = null;

  function renderPausePanel(confirmRestart) {
    _restartConfirmOpen = !!confirmRestart;
    var btn = function (cls, act, text) { return el("button", { type: "button", "class": "flux-btn" + cls, "data-gb-act": act }, text); };
    var panel = function (eyebrow, title, text, btns) {
      return el("div", { "class": "flux-panel gb-panel-box" }, [
        el("p", { "class": "flux-panel__eyebrow" }, eyebrow),
        el("h2", { "class": "flux-panel__title" }, title),
        el("p", { "class": "flux-panel__text" }, text),
        el("div", { "class": "flux-panel__actions" }, btns)
      ]);
    };
    if (confirmRestart) {
      setChildren(pauseOverlay, panel("重新开始确认", "结束当前对局？",
        "当前得分 " + formatFluxScore(_sdkReportedScore || safeState().score) + "，可选择先结算上报成绩，或直接放弃本局重开。", [
          btn(" flux-btn--primary", "settle-restart", "结算后重开"),
          btn(" flux-btn--danger", "discard-restart", "放弃本局重开"),
          btn(" flux-btn--ghost", "resume", "继续游玩")
        ]));
    } else {
      setChildren(pauseOverlay, panel("PAUSED", "已暂停", "按 Esc / P 继续 · 按 M 切换音效 · 按 R 重新开始", [
        btn(" flux-btn--primary", "resume", "继续游戏"),
        btn("", "ask-restart", "重新开始")
      ]));
    }
  }
  function setPhase(p) {
    phase = p;
    if (p === "over") { banner.style.opacity = "0"; clearTimeout(banner._t); atmoEl.classList.remove("is-danger"); }
    if (p === "paused") {
      renderPausePanel(_restartConfirmOpen);
      pauseOverlay.classList.remove("is-hidden");
    } else {
      _restartConfirmOpen = false;
      pauseOverlay.classList.add("is-hidden");
    }
    if (p === "title") {
      showOverlay(
        api.title || "开始游戏",
        api.hint || "按空格或点击开始",
        null,
        (game && game.emblem) || "shield",
        sdkReady ? "开始游戏" : "连接平台中…",
        { mode: "title" }
      );
    } else if (p === "over") {
      var end = api._end || {};
      var finalScore = _sdkReportedScore || Math.max(0, Math.round(safeState().score || 0));
      var baseStats = [{ label: "最终得分", value: formatFluxScore(finalScore), icon: "score" }];
      if (Array.isArray(end.stats)) {
        for (var i = 0; i < end.stats.length; i++) if (end.stats[i]) baseStats.push(end.stats[i]);
      }
      showOverlay(
        end.title || (api._win ? "胜利凯旋！" : "本局结束"),
        end.subtitle || ("本局最终得分 " + formatFluxScore(finalScore)),
        baseStats,
        end.emblem || (api._win ? "crown" : "skull"),
        "再来一局",
        { mode: "over" }
      );
    } else {
      overlay.classList.add("is-hidden");
    }
    if (p !== "playing") {
      crosshairEl.style.display = "none";
      canvas.style.cursor = "";
    }
  }
  function showOverlay(title, sub, stats, emblem, cta, opts) {
    opts = opts || {};
    var emb = renderIconSvg(emblem);
    var statEls = null;
    if (stats && stats.length) {
      statEls = el("div", { "class": "flux-stats", id: "gb-stats" });
      for (var i = 0; i < stats.length; i++) {
        var s = stats[i];
        if (!s) continue;
        append(statEls, el("div", { "class": "flux-stat" }, [
          el("div", { "class": "flux-stat__label" }, [renderIconSvg(s.icon || guessHudMeta(s.label).icon), s.label == null ? "" : String(s.label)]),
          el("div", { "class": "flux-stat__value" }, s.value == null ? "" : String(s.value))
        ]));
      }
    }
    setChildren(overlay, el("div", { "class": "flux-panel gb-panel-box" }, [
      el("p", { "class": "flux-panel__eyebrow" }, opts.mode === "over" ? "ROUND COMPLETE" : "FLUX 3D"),
      emb ? el("div", { "class": "gb-emblem" }, emb) : null,
      el("h1", { "class": "flux-panel__title" }, title == null ? "" : String(title)),
      el("p", { "class": "flux-panel__text" }, sub == null ? "" : String(sub)),
      statEls,
      opts.mode === "over" ? el("div", { id: "gb-flux-result", "class": "flux-result flux-result--pending" },
        el("div", { "class": "flux-result__title" }, "准备结算…")) : null,
      cta ? el("div", { "class": "flux-panel__actions" },
        el("button", { type: "button", "class": "flux-btn flux-btn--primary flux-btn--lg", "data-gb-act": "start", disabled: opts.mode === "title" && !sdkReady }, cta)) : null,
      opts.mode === "title" ? el("p", { "class": "flux-hint" }, "空格 / 回车开始 · Esc / P 暂停 · M 静音 · R 重开") : null
    ]));
    overlay.classList.remove("is-hidden");
  }
  function setPaused(flag, confirmRestart) {
    if (SELFTEST || COVER) return;
    if (flag && (phase === "playing" || phase === "paused")) {
      releaseAll();
      _restartConfirmOpen = !!confirmRestart;
      setPhase("paused");
    } else if (!flag && phase === "paused") {
      last = 0; acc = 0;
      _restartConfirmOpen = false;
      setPhase("playing");
      canvas.focus();
    }
  }
  function syncMuteUi() {
    if (muteBtnEl) muteBtnEl.textContent = muted ? "静音" : "音效";
  }
  muteBtnEl.addEventListener("click", function (e) {
    e.stopPropagation();
    muted = !muted;
    syncMuteUi();
    api.banner(muted ? "已静音 [M]" : "音效已开启 [M]", 0.8);
  });
  pauseBtnEl.addEventListener("click", function (e) {
    e.stopPropagation();
    if (phase === "playing") setPaused(true, false);
    else if (phase === "paused") setPaused(false);
  });
  pauseOverlay.addEventListener("click", function (e) {
    var btn = e.target && e.target.closest ? e.target.closest("[data-gb-act]") : null;
    if (!btn) {
      if (!_restartConfirmOpen && e.target === pauseOverlay) setPaused(false);
      return;
    }
    var act = btn.getAttribute("data-gb-act");
    if (act === "resume") setPaused(false);
    else if (act === "ask-restart") renderPausePanel(true);
    else if (act === "discard-restart") {
      _restartConfirmOpen = false;
      freshStart();
    } else if (act === "settle-restart") {
      _restartConfirmOpen = false;
      if (!QUIET && !_sdkSubmittedThisRound) {
        _sdkSubmittedThisRound = true;
        syncScoreFromTotal(safeState().score, "settle");
        var p = null;
        try { p = getFluxSdk().submitScore(_sdkReportedScore); } catch (err) { p = null; }
        if (p && typeof p.then === "function") p.then(function () { freshStart(); }, function () { freshStart(); });
        else freshStart();
      } else {
        freshStart();
      }
    }
  });

  function call(fn, args) {
    if (!fn) return undefined;
    try { return fn.apply(game, args || []); } catch (e) { pushError(e && e.message, e && e.stack); return undefined; }
  }
  function safeState() {
    var s = call(game && game.state) || {};
    var out = {
      score: typeof s.score === "number" ? s.score : 0,
      lives: typeof s.lives === "number" ? s.lives : null,
      level: typeof s.level === "number" ? s.level : null,
      player: s.player || null,
      entities: typeof s.entities === "number" ? s.entities : null
    };
    // keep game-specific extra fields (e.g. distance, bossHp, gold, wave) as long as they are JSON-serializable primitives/objects
    for (var k in s) {
      if (k in out) continue;
      var v = s[k];
      if (v === null || typeof v === "number" || typeof v === "string" || typeof v === "boolean") out[k] = v;
      else if (typeof v === "object") { try { out[k] = JSON.parse(JSON.stringify(v)); } catch (e) { /* skip */ } }
    }
    return out;
  }
  function safePerf() {
    var p = call(game && game.perf) || {};
    return {
      drawCalls: glStat.lastCalls,
      triangles: Math.round(glStat.lastTriangles),
      maxDrawCalls: glStat.maxCalls,
      maxTriangles: Math.round(glStat.maxTriangles),
      textures: p.textures == null ? null : p.textures,
      sfx: sfxCount,
      frameMs: perfStat.renders ? +(perfStat.renderMs / perfStat.renders).toFixed(2) : null
    };
  }
  function doRender() {
    var a = performance.now();
    glStat.calls = 0; glStat.triangles = 0;
    call(game.render, [api]);
    renderCrosshair();
    glStat.lastCalls = glStat.calls; glStat.lastTriangles = glStat.triangles;
    if (glStat.calls > glStat.maxCalls) glStat.maxCalls = glStat.calls;
    if (glStat.triangles > glStat.maxTriangles) glStat.maxTriangles = glStat.triangles;
    perfStat.renders++;
    perfStat.renderMs += performance.now() - a;
  }
  function runUpdateStep() {
    for (var i = 0; i < ACTIONS.length; i++) {
      var a = ACTIONS[i];
      framePressed[a] = !!(edgeQueue[a] || (input[a] && !prevInput[a]));
      edgeQueue[a] = false;
    }
    _roundSimMs += STEP * 1000;
    call(game.update, [STEP, api]);
    if (phase === "playing" && game && typeof game.state === "function") {
      try {
        var st = game.state();
        if (st && typeof st.score === "number" && isFinite(st.score)) {
          var target = Math.max(0, Math.round(st.score));
          if (target !== _sdkReportedScore) syncScoreFromTotal(target, "frame");
        }
      } catch (e) { /* state errors handled via safeState */ }
    }
    updateFloats(STEP);
    for (var j = 0; j < ACTIONS.length; j++) {
      var b = ACTIONS[j];
      prevInput[b] = !!input[b];
    }
  }
  function stepSim(seconds) {
    var n = Math.max(1, Math.round(seconds / STEP));
    for (var i = 0; i < n && phase === "playing"; i++) runUpdateStep();
  }
  function start() {
    if (!game || (phase !== "title" && phase !== "over")) return;
    if (!QUIET && !sdkReady) return;
    api._win = false; api._end = null;
    _sdkReportedScore = 0;
    _roundStartMs = performance.now();
    _roundSimMs = 0;
    _scoreTimeline = [];
    _sdkSubmittedThisRound = false;
    updateFluxScoreDisplay(0);
    bar.style.display = "none"; banner.style.opacity = "0";
    clearFloats();
    shakeState.trauma = 0; shakeState.t = 0;
    setActions(null);
    setPanel(null);
    crosshairCfg = null;
    for (var i = 0; i < ACTIONS.length; i++) {
      var a = ACTIONS[i];
      prevInput[a] = !!input[a];
      edgeQueue[a] = false;
      framePressed[a] = false;
    }
    if (!QUIET) {
      try { getFluxSdk().startRound(); } catch (e) {}
    }
    call(game.reset, [api]);
    setPhase("playing");
    canvas.focus();
  }
  // selftest helper: reset the game even if a previous segment left it playing (start() is a no-op then)
  function freshStart() { if (phase === "playing" || phase === "paused") phase = "over"; start(); }
  function resize() {
    var w = window.innerWidth || 800, h = window.innerHeight || 600;
    if (COVER) {
      // cover is read back from the canvas itself (toDataURL), so render at the exact cover size regardless of viewport
      w = +MODE_CFG.w || 1280; h = +MODE_CFG.h || 720;
      canvas.style.width = w + "px"; canvas.style.height = h + "px";
      canvas.style.right = "auto"; canvas.style.bottom = "auto";
    }
    call(game && game.resize, [w, h, api]);
  }

  // ---------- procedural sound effects (WebAudio, no asset files) ----------
  var SFX = {
    jump:    { type: "square",   f: [330, 660], d: 0.15, v: 0.25 },
    coin:    { type: "square",   f: [988, 1319], d: 0.12, v: 0.2, step: true },
    shoot:   { type: "sawtooth", f: [880, 220], d: 0.1,  v: 0.15 },
    hit:     { type: "sawtooth", f: [220, 80],  d: 0.2,  v: 0.3 },
    explode: { type: "noise",    noise: true, d: 0.45, v: 0.4 },
    powerup: { type: "triangle", f: [262, 330, 392, 523], d: 0.4, v: 0.25, step: true },
    click:   { type: "triangle", f: [660, 660], d: 0.05, v: 0.15 },
    win:     { type: "triangle", f: [523, 659, 784, 1047], d: 0.7, v: 0.3, step: true },
    lose:    { type: "triangle", f: [392, 330, 262, 196], d: 0.8, v: 0.3, step: true },
    armor:   { type: "triangle", f: [1480, 920], d: 0.08, v: 0.22 },
    crit:    { type: "sine",     f: [1320, 1760], d: 0.14, v: 0.26, step: true },
    build:   { type: "triangle", f: [240, 480, 640], d: 0.18, v: 0.24, step: true },
    warning: { type: "square",   f: [760, 520, 760], d: 0.24, v: 0.18, step: true },
    horn:    { type: "sawtooth", f: [180, 110], d: 0.65, v: 0.26 }
  };
  var audio = null, sfxCount = 0, muted = QUIET;
  function unlockAudio() {
    if (muted || audio) return;
    try { var AC = window.AudioContext || window.webkitAudioContext; if (AC) audio = new AC(); } catch (e) { audio = null; }
  }
  var sfxLast = {};
  var coverWanted = false;
  function playSfx(name, opts, auto) {
    if (!auto) sfxCount++;
    // rate limit: the same sound at most every 60 ms (rapid fire stays readable instead of a buzz)
    var nowMs = performance.now();
    if (sfxLast[name] && nowMs - sfxLast[name] < 60) return;
    sfxLast[name] = nowMs;
    var s = SFX[name] || SFX.click;
    if (muted || !audio) return;
    try {
      var vol = (opts && typeof opts.volume === "number" ? opts.volume : 1) * s.v;
      var tStart = audio.currentTime, g = audio.createGain();
      g.gain.setValueAtTime(vol, tStart);
      g.gain.exponentialRampToValueAtTime(0.0001, tStart + s.d);
      g.connect(audio.destination);
      if (s.noise) {
        var len = Math.floor(audio.sampleRate * s.d), buf = audio.createBuffer(1, len, audio.sampleRate), ch = buf.getChannelData(0);
        for (var i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
        var src = audio.createBufferSource(); src.buffer = buf; src.connect(g); src.start(tStart);
      } else {
        var o = audio.createOscillator(); o.type = s.type; o.connect(g);
        var n = s.f.length;
        if (s.step) for (var j = 0; j < n; j++) o.frequency.setValueAtTime(s.f[j], tStart + (s.d / n) * j);
        else { o.frequency.setValueAtTime(s.f[0], tStart); o.frequency.exponentialRampToValueAtTime(s.f[n - 1], tStart + s.d); }
        o.start(tStart); o.stop(tStart + s.d + 0.02);
      }
    } catch (e) { /* audio is best effort */ }
  }
  window.addEventListener("pointerdown", unlockAudio, true);
  window.addEventListener("keydown", unlockAudio, true);

  // ---------- deterministic helpers (v0.6+) ----------
  function makeMulberry(seed) {
    var s = (seed == null ? 1 : seed) >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var DEFAULT_ASCII_LEGEND = {
    "#": { type: "wall", solid: true },
    ".": { type: "floor", solid: false },
    " ": { type: "floor", solid: false },
    "P": { type: "player", solid: false },
    "E": { type: "enemy", solid: false },
    "B": { type: "boss", solid: false },
    "G": { type: "goal", solid: false },
    "O": { type: "box", solid: false },
    "X": { type: "target", solid: false },
    "T": { type: "item", solid: false },
    "K": { type: "key", solid: false },
    "D": { type: "door", solid: true },
  };
  function gridFromAscii(lines, legendOrOpts, cellSizeArg) {
    var raw = typeof lines === "string" ? lines.replace(/\r/g, "").split("\n") : (Array.isArray(lines) ? lines.slice() : []);
    while (raw.length && !raw[0].length) raw.shift();
    while (raw.length && !raw[raw.length - 1].length) raw.pop();
    var opts = (legendOrOpts && typeof legendOrOpts === "object" && ("cellSize" in legendOrOpts || "legend" in legendOrOpts))
      ? legendOrOpts : { legend: legendOrOpts, cellSize: cellSizeArg };
    var cellSize = (typeof opts.cellSize === "number" && opts.cellSize > 0) ? opts.cellSize : 2;
    var legend = Object.assign({}, DEFAULT_ASCII_LEGEND, opts.legend || {});
    var rows = raw.length;
    var cols = raw.reduce(function (m, r) { return Math.max(m, String(r).length); }, 0);
    var halfW = ((cols - 1) * cellSize) / 2;
    var halfD = ((rows - 1) * cellSize) / 2;
    var toWorld = function (col, row) { return { x: col * cellSize - halfW, z: row * cellSize - halfD }; };
    var toGrid = function (x, z) { return { col: Math.round((x + halfW) / cellSize), row: Math.round((z + halfD) / cellSize) }; };
    var cells = [];
    var grid = [];
    var byType = {};
    for (var r = 0; r < rows; r++) {
      var line = String(raw[r] || "");
      var rowArr = [];
      for (var c = 0; c < cols; c++) {
        var ch = c < line.length ? line[c] : " ";
        var def = legend[ch] || { type: "floor", solid: false };
        if (typeof def === "string") def = { type: def, solid: def === "wall" };
        var pos = toWorld(c, r);
        var cell = { col: c, row: r, ch: ch, type: def.type || "floor", solid: !!def.solid, x: pos.x, z: pos.z, meta: def };
        cells.push(cell);
        rowArr.push(cell);
        if (!byType[cell.type]) byType[cell.type] = [];
        byType[cell.type].push(cell);
      }
      grid.push(rowArr);
    }
    var isSolid = function (col, row) {
      if (row < 0 || row >= rows || col < 0 || col >= cols) return true;
      return !!grid[row][col].solid;
    };
    return {
      rows: rows, cols: cols, cellSize: cellSize,
      width: cols * cellSize, depth: rows * cellSize,
      bounds: { minX: -cols * cellSize / 2, maxX: cols * cellSize / 2, minZ: -rows * cellSize / 2, maxZ: rows * cellSize / 2 },
      cells: cells, grid: grid, byType: byType,
      spawns: {
        player: (byType.player && byType.player[0]) || null,
        boss: (byType.boss && byType.boss[0]) || null,
        goals: byType.goal || [],
        enemies: byType.enemy || [],
        items: byType.item || [],
        boxes: byType.box || [],
        targets: byType.target || [],
      },
      toWorld: toWorld, toGrid: toGrid, isSolid: isSolid,
    };
  }

  var lastHudSig = "";
  // ---------- public API for the game ----------
  api = {
    version: KIT_VERSION,
    canvas: canvas,
    input: input,
    selftest: SELFTEST || PROBE_ONLY,
    mode: MODE, // "play" | "selftest" | "probe" | "cover"
    title: null,
    hint: null,
    _win: false,
    rng: makeMulberry,
    gridFromAscii: gridFromAscii,
    theme: applyTheme,
    icon: function (nameOrSvg) { return renderIconSvg(nameOrSvg); },
    svgDataUrl: makeSvgDataUrl,
    justPressed: function (action) { return !!framePressed[action]; },
    knob: function (name) { if (SELFTEST && knobs[name]) knobReads[name] = (knobReads[name] || 0) + 1; return knobs[name] ? knobs[name].value : undefined; },
    emit: function (type, data) {
      var t = String(type);
      if (events.length < 500) events.push({ type: t, t: now(), data: data === undefined ? null : data });
      if (t === "score" && phase === "playing" && !(data && data.__fromAddScore)) {
        if (data && typeof data.delta === "number") recordScoreDelta(data.delta, data.tag || "score");
        else if (data && typeof data.score === "number") syncScoreFromTotal(data.score, data.tag || "score");
        else if (game && typeof game.state === "function") {
          var st = safeState();
          if (typeof st.score === "number") syncScoreFromTotal(st.score, (data && data.tag) || "score");
        }
      }
    },
    addScore: function (delta, tag) {
      var total = recordScoreDelta(delta, tag);
      api.emit("score", { score: total, delta: Math.round(Number(delta) || 0), tag: cleanScoreTag(tag), __fromAddScore: true });
      return total;
    },
    getScore: function () { return _sdkReportedScore; },
    fluxSdk: function () { return getFluxSdk(); },
    sfx: function (name, opts) { playSfx(name, opts); },
    godMode: false, // true during the selftest stage run and cover play: the game should not take lives away
    coverShot: function () { coverWanted = true; }, // ask for the cover screenshot at this moment (cover mode only)
    setPaused: setPaused,
    actions: setActions,
    panel: setPanel,
    floatText: spawnFloatText,
    crosshair: function (cfg) {
      if (!cfg || cfg === false) { crosshairCfg = null; renderCrosshair(); return; }
      crosshairCfg = Object.assign({ visible: true }, cfg);
    },
    shake: addShake,
    getShake: stepShake,
    banner: function (text, seconds, opts) {
      if (QUIET) return;
      if (!text) { banner.style.opacity = "0"; clearTimeout(banner._t); return; }
      var ico = opts && opts.icon ? renderIconSvg(opts.icon) : null;
      setChildren(banner, [ico, ico ? " " : null, String(text), opts && opts.sub ? el("small", null, String(opts.sub)) : null]);
      banner.style.opacity = "1";
      clearTimeout(banner._t);
      banner._t = setTimeout(function () { banner.style.opacity = "0"; }, (seconds || 1.3) * 1000);
    },
    bar: function (ratio, label, opts) {
      if (ratio === null || ratio === undefined) { bar.style.display = "none"; bar._r = null; return; }
      if (QUIET) return;
      var clamped = Math.max(0, Math.min(1, +ratio));
      if (bar._r != null && clamped < bar._r - 0.005 && bar.animate && !(opts && opts.shake === false)) {
        bar.animate([{ transform: "translateX(-50%)" }, { transform: "translateX(calc(-50% - 4px))" }, { transform: "translateX(calc(-50% + 4px))" }, { transform: "translateX(-50%)" }], { duration: 160 });
      }
      bar.style.display = "block";
      barLabel.textContent = label || "";
      var pct = (clamped * 100).toFixed(1) + "%";
      barFill.style.width = pct;
      barGhost.style.width = pct;
      bar._r = clamped;
    },
    flash: function (color, seconds) {
      if (QUIET) return;
      flash.style.transition = "none"; flash.style.background = color || "rgba(239,68,68,.35)"; flash.style.opacity = "1";
      void flash.offsetWidth;
      flash.style.transition = "opacity " + (seconds || 0.3) + "s"; flash.style.opacity = "0";
    },
    hud: function (obj) {
      if (QUIET) return;
      if (typeof obj === "string") {
        if (lastHudSig === "s:" + obj) return;
        lastHudSig = "s:" + obj;
        hud.className = "is-text";
        hud.textContent = obj;
        return;
      }
      if (!obj || typeof obj !== "object") return;
      var items = Array.isArray(obj.items) ? obj.items : null;
      var sig = JSON.stringify(obj);
      if (sig === lastHudSig) return;
      lastHudSig = sig;
      hud.className = "";
      var chips = [], lowDanger = false, shown = 0;
      if (!items) {
        items = [];
        for (var k in obj) items.push({ label: k, value: obj[k] });
      }
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        if (!it) continue;
        // 顶栏最左侧固定为「得分」，避免右侧胶囊重复展示
        if (/^(得分|分数|总分|score)$/i.test(String(it.label || "").trim())) {
          if (typeof it.value === "number" && isFinite(it.value)) updateFluxScoreDisplay(it.value);
          continue;
        }
        var meta = guessHudMeta(it.label);
        var tone = it.tone || meta.tone;
        var valStr = String(it.value == null ? "" : it.value);
        if ((tone === "red" || tone === "cyan") && /^(\d+)\s*\/\s*(\d+)$/.test(valStr)) {
          var m = valStr.match(/^(\d+)\s*\/\s*(\d+)$/);
          if (+m[2] > 0 && (+m[1] / +m[2]) <= 0.3) lowDanger = true;
        }
        if (shown >= 4) continue;
        shown++;
        var barEl = null;
        if (typeof it.bar === "number") {
          var barFillEl = el("i");
          barFillEl.style.width = Math.round(Math.max(0, Math.min(1, it.bar)) * 100) + "%";
          barEl = el("span", { "class": "gb-chip-bar" }, barFillEl);
        }
        chips.push(el("div", { "class": "gb-chip", "data-tone": tone }, [
          renderIconSvg(it.icon || meta.icon),
          it.label ? el("span", { "class": "gb-chip-l" }, String(it.label)) : null,
          el("span", { "class": "gb-chip-v" }, valStr),
          barEl
        ]));
      }
      if (typeof obj.danger === "number") lowDanger = obj.danger > 0.25;
      atmoEl.classList.toggle("is-danger", lowDanger);
      setChildren(hud, chips);
    },
    gameOver: function (winOrOpts, optsArg) {
      if (phase !== "playing") return;
      var win = false, opts = null;
      if (winOrOpts && typeof winOrOpts === "object") {
        opts = winOrOpts;
        win = !!opts.win;
        if (opts.summary && !opts.subtitle) opts = Object.assign({}, opts, { subtitle: opts.summary });
      } else {
        win = !!winOrOpts;
        opts = optsArg || null;
      }
      var stScore = safeState().score;
      var finalScore = Math.max(0, Math.round((opts && typeof opts.score === "number" ? opts.score : stScore) || _sdkReportedScore));
      syncScoreFromTotal(finalScore, "finish");
      _lastRoundTimeline = {
        elapsedMs: QUIET ? Math.round(_roundSimMs) : Math.max(0, Math.round(performance.now() - _roundStartMs)),
        finalScore: _sdkReportedScore,
        events: _scoreTimeline.slice()
      };
      api._win = win;
      api._end = opts;
      bar.style.display = "none";
      setPanel(null);
      api.emit(win ? "win" : "die");
      playSfx(win ? "win" : "lose", null, true);
      setPhase("over");
      if (!QUIET && !_sdkSubmittedThisRound) {
        _sdkSubmittedThisRound = true;
        var resBox = document.getElementById("gb-flux-result");
        renderSdkPending(resBox, "正在向 FLUX 平台上报成绩…");
        try {
          var p = getFluxSdk().submitScore(_sdkReportedScore);
          if (p && typeof p.then === "function") {
            p.then(
              function (res) { renderSdkResult(document.getElementById("gb-flux-result"), res); },
              function (err) { renderSdkResult(document.getElementById("gb-flux-result"), { status: "error", message: (err && err.message) || "成绩上报失败" }); }
            );
          } else {
            renderSdkResult(resBox, p || { status: "standalone", score: _sdkReportedScore, message: "本地调试模式，成绩未上报" });
          }
        } catch (err) {
          renderSdkResult(resBox, { status: "error", message: (err && err.message) || "成绩上报失败" });
        }
      }
      if (COVER) setTimeout(start, 0);
    }
  };

  window.GameBuddyKit = {
    version: KIT_VERSION,
    create: function (def) {
      if (game) { pushError("GameBuddyKit.create 被调用了多次"); return api; }
      game = def || {};
      api.title = def.title || null;
      api.hint = def.hint || null;
      if (def.theme) applyTheme(def.theme);
      var k = def.knobs || {};
      var ov = window.GAMEBUDDY_KNOBS || {}; // player tuning from knobs.js, applied without touching game.js
      for (var name in k) {
        var d = k[name];
        var v = d.value;
        if (typeof ov[name] === "number" && isFinite(ov[name])) v = Math.max(d.min, Math.min(d.max, ov[name]));
        knobs[name] = { value: v, min: d.min, max: d.max, label: d.label || name, default: d.value };
      }
      probe.genre = def.genre || "unknown";
      probe.stages = def.stages > 1 ? def.stages | 0 : 1;
      probe.engine = def.engine || "unknown";
      probe.hasPlaytestBot = typeof def.playtestBot === "function";
      var ready = function () {
        resize();
        window.addEventListener("resize", resize);
        if (!QUIET) {
          var client = getFluxSdk();
          if (window.FluxUI && typeof window.FluxUI.bindModeBadge === "function") {
            try { window.FluxUI.bindModeBadge(modeBadgeEl, client); } catch (e) {}
          }
          var markSdkReady = function () {
            if (sdkReady) return;
            sdkReady = true;
            if (phase === "title") {
              var btn = overlay.querySelector('[data-gb-act="start"]');
              if (btn) { btn.disabled = false; btn.textContent = "开始游戏"; }
            }
          };
          if (client && typeof client.ready === "function") {
            try {
              var rp = client.ready();
              if (rp && typeof rp.then === "function") rp.then(markSdkReady, markSdkReady);
              else markSdkReady();
            } catch (e) { markSdkReady(); }
          } else {
            markSdkReady();
          }
        }
        setPhase("title");
        if (COVER) {
          var harness = window.__GAMEBUDDY_HARNESS__;
          if (harness && typeof harness.cover === "function") harness.cover(def);
          else pushError("cover 模式缺少测试探针（/__gb/probe.js 未注入）");
        } else if (PROBE_ONLY) {
          doRender();
          probe.ready = true;
          window.__GAMEBUDDY_PROBE_READY__ = true;
          document.documentElement.setAttribute("data-probe-ready", "1");
        } else if (!SELFTEST) requestAnimationFrame(loop);
      };
      var r = call(def.init, [api]);
      if (r && typeof r.then === "function") r.then(ready, function (e) { pushError("init 失败: " + (e && e.message), e && e.stack); });
      else ready();
      return api;
    }
  };

  // ---------- realtime loop ----------
  var last = 0, acc = 0;
  function loop(ts) {
    if (!last) last = ts;
    var dt = Math.min(0.1, (ts - last) / 1000);
    last = ts;
    if (phase === "playing") {
      acc += dt;
      while (acc >= STEP && phase === "playing") { runUpdateStep(); acc -= STEP; }
    } else acc = 0;
    doRender();
    requestAnimationFrame(loop);
  }

  window.addEventListener("keydown", function (e) {
    if (!SELFTEST && !COVER) {
      if ((e.code === "Escape" || e.code === "KeyP") && (phase === "playing" || phase === "paused")) {
        e.preventDefault();
        setPaused(phase === "playing");
        return;
      }
      if (e.code === "KeyM" && (phase === "playing" || phase === "paused")) {
        muted = !muted;
        syncMuteUi();
        api.banner(muted ? "已静音 [M]" : "音效已开启 [M]", 0.8);
        return;
      }
      if (e.code === "KeyR" && (phase === "playing" || phase === "paused")) {
        e.preventDefault();
        setPaused(true, true);
        return;
      }
    }
    var a = KEYMAP[e.code];
    if (a) {
      if (!input[a]) edgeQueue[a] = true;
      input[a] = true;
      e.preventDefault();
    }
    if ((e.code === "Space" || e.code === "Enter") && (phase === "title" || phase === "over")) start();
  });
  window.addEventListener("keyup", function (e) { var a = KEYMAP[e.code]; if (a) input[a] = false; });
  window.addEventListener("pointermove", function (e) {
    var w = window.innerWidth || 1, h = window.innerHeight || 1;
    input.aimX = Math.max(-1, Math.min(1, (e.clientX / w) * 2 - 1));
    input.aimY = Math.max(-1, Math.min(1, -((e.clientY / h) * 2 - 1)));
  });
  window.addEventListener("pointerdown", function (e) {
    if (phase !== "playing") return;
    if (e.target && (uiLayer.contains(e.target) || fluxHudBar.contains(e.target))) return;
    if (e.button === 2) { if (!input.secondary) edgeQueue.secondary = true; input.secondary = true; }
    else { if (!input.fire) edgeQueue.fire = true; input.fire = true; }
  });
  window.addEventListener("pointerup", function (e) {
    if (e.button === 2) input.secondary = false;
    else input.fire = false;
  });
  canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  overlay.addEventListener("click", function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('[data-gb-act="start"]') : null;
    if (btn && btn.disabled) return;
    if (btn || e.target === overlay) start();
  });
  window.addEventListener("blur", function () { releaseAll(); });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && phase === "playing" && !SELFTEST && !COVER) setPaused(true);
  });

  // ---------- probe ----------
  var observedMaxStage = 1;
  var observedEventTypes = {};
  var lastSelftestChecks = null;
  function evaluateCriteria(criteriaList) {
    var list = Array.isArray(criteriaList) ? criteriaList : [];
    var st = game ? safeState() : {};
    var checkMap = {};
    (lastSelftestChecks || []).forEach(function (c) { checkMap[c.id] = c; });
    var results = list.map(function (ac, idx) {
      var id = (ac && ac.id) || ("AC-" + (idx + 1));
      var desc = (ac && ac.description) || id;
      var chk = ac && ac.check;
      if (!chk || typeof chk !== "object") return { id: id, description: desc, ok: true, detail: "描述型条目（无自动断言规则）" };
      var type = chk.type;
      if (type === "boot" || type === "start" || type === "input" || type === "outcome" || type === "perf" || type === "errors" || type === "stages") {
        var found = checkMap[type];
        return found
          ? { id: id, description: desc, ok: !!found.ok, detail: found.detail }
          : { id: id, description: desc, ok: true, detail: "未运行对应自检项（" + type + "）" };
      }
      if (type === "stage-reach") {
        var target = +chk.value || 1;
        var reached = Math.max(observedMaxStage, typeof st.stage === "number" ? st.stage : 1);
        return { id: id, description: desc, ok: reached >= target, detail: "最高到达阶段 " + reached + "（要求 >= " + target + "）" };
      }
      if (type === "event") {
        var evName = String(chk.name || "");
        var count = (observedEventTypes[evName] || 0) + events.filter(function (e) { return e.type === evName; }).length;
        return { id: id, description: desc, ok: count > 0, detail: "事件 " + evName + " 触发次数=" + count };
      }
      if (type === "state-field") {
        var field = String(chk.field || "");
        var val = st[field];
        var op = chk.op || "defined";
        var ok = false;
        if (op === "defined") ok = val !== undefined && val !== null;
        else if (op === "gt") ok = typeof val === "number" && val > chk.value;
        else if (op === "gte") ok = typeof val === "number" && val >= chk.value;
        else if (op === "lt") ok = typeof val === "number" && val < chk.value;
        else if (op === "lte") ok = typeof val === "number" && val <= chk.value;
        else if (op === "eq") ok = val === chk.value;
        return { id: id, description: desc, ok: ok, detail: "state." + field + "=" + JSON.stringify(val) + "（条件 " + op + (chk.value !== undefined ? " " + chk.value : "") + "）" };
      }
      return { id: id, description: desc, ok: true, detail: "未识别断言类型 " + type + "，跳过" };
    });
    return { ok: results.every(function (r) { return r.ok; }), results: results };
  }

  function listProbeActions() {
    var out = [];
    for (var id in actionMap) {
      var rec = actionMap[id], it = rec.item;
      out.push({
        id: it.id, key: it.key || null, label: it.label || it.id,
        cost: it.cost != null ? it.cost : null, affordable: !!it.affordable,
        level: it.level != null ? it.level : null, maxLevel: it.maxLevel != null ? it.maxLevel : null,
        active: !!it.active, disabled: !!it.disabled, source: rec.source
      });
    }
    return out;
  }

  var fastRenderAcc = 0;
  var probe = {
    protocol: PROTOCOL,
    kit: KIT_VERSION,
    engine: "unknown",
    genre: "unknown",
    ready: false,
    hasPlaytestBot: false,
    phase: function () { return phase; },
    start: start,
    resetWithSeed: function (seed) { reseed(seed == null ? 20261123 : seed); events.length = 0; fastRenderAcc = 0; freshStart(); return safeState(); },
    input: function (action, down) {
      if (ACTIONS.indexOf(action) >= 0) {
        if (down && !input[action]) edgeQueue[action] = true;
        input[action] = !!down;
      }
    },
    aim: function (x, y) { input.aimX = Math.max(-1, Math.min(1, +x || 0)); input.aimY = Math.max(-1, Math.min(1, +y || 0)); },
    step: function (ms) { if (game) { stepSim((ms || 16) / 1000); doRender(); } },
    stepFast: function (ms, renderEveryMs) {
      if (!game) return;
      var dtMs = ms || 16;
      stepSim(dtMs / 1000);
      if (renderEveryMs > 0) {
        fastRenderAcc += dtMs;
        if (fastRenderAcc >= renderEveryMs) { fastRenderAcc = 0; doRender(); }
      }
    },
    render: function () { if (game) doRender(); },
    actions: listProbeActions,
    triggerAction: invokeAction,
    runBotStep: function (tier, t, rngFn) {
      if (game && typeof game.playtestBot === "function") {
        call(game.playtestBot, [tier, t, api, rngFn || Math.random]);
        return true;
      }
      return false;
    },
    setGodMode: function (flag) { api.godMode = !!flag; },
    state: safeState,
    perf: safePerf,
    knobs: knobs,
    setKnob: function (name, value) {
      var k = knobs[name];
      if (!k) return false;
      var v = Math.max(k.min, Math.min(k.max, +value));
      k.value = v;
      call(game && game.onKnob, [name, v, api]);
      return true;
    },
    checkCriteria: evaluateCriteria,
    scoreTimeline: function () {
      if (phase === "playing") {
        return {
          elapsedMs: QUIET ? Math.round(_roundSimMs) : Math.max(0, Math.round(performance.now() - _roundStartMs)),
          finalScore: _sdkReportedScore,
          events: _scoreTimeline.slice()
        };
      }
      return {
        elapsedMs: _lastRoundTimeline.elapsedMs,
        finalScore: _lastRoundTimeline.finalScore,
        events: _lastRoundTimeline.events.slice()
      };
    },
    errors: errors,
    events: events
  };
  // closure access for the verifier-injected harness (kit/gamebuddy-probe.js); never exposed in play mode
  if (QUIET) {
    probe.__internal = {
      mode: MODE, modeCfg: MODE_CFG,
      PROTOCOL: PROTOCOL, KIT_VERSION: KIT_VERSION, STEP: STEP, ACTIONS: ACTIONS, CORE_ACTIONS: CORE_ACTIONS,
      api: api, probe: probe, errors: errors, events: events, input: input, edgeQueue: edgeQueue,
      knobs: knobs, knobReads: knobReads, glStat: glStat, observedEventTypes: observedEventTypes,
      overlay: overlay, banner: banner, flash: flash, canvas: canvas,
      get phase() { return phase; },
      get game() { return game; },
      get sfxCount() { return sfxCount; },
      get coverWanted() { return coverWanted; },
      get actionItems() { return actionItems; },
      get _roundSimMs() { return _roundSimMs; },
      get _sdkReportedScore() { return _sdkReportedScore; },
      get _scoreTimeline() { return _scoreTimeline; },
      get _lastRoundTimeline() { return _lastRoundTimeline; },
      get _bestSelftestTimeline() { return _bestSelftestTimeline; },
      set _bestSelftestTimeline(v) { _bestSelftestTimeline = v; },
      get observedMaxStage() { return observedMaxStage; },
      set observedMaxStage(v) { observedMaxStage = v; },
      get lastSelftestChecks() { return lastSelftestChecks; },
      set lastSelftestChecks(v) { lastSelftestChecks = v; },
      reseed: reseed, start: start, freshStart: freshStart, call: call, runUpdateStep: runUpdateStep,
      doRender: doRender, safePerf: safePerf, safeState: safeState, invokeAction: invokeAction,
      releaseAll: releaseAll, pushError: pushError
    };
  }
  window.__GAMEBUDDY__ = probe;

  function releaseAll() {
    ACTIONS.forEach(function (a) { input[a] = false; edgeQueue[a] = false; });
  }
})();
