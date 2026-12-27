(function () {
  "use strict";
  const E = window.SoloEngine;
  const Bots = window.SoloBots;
  const root = document.getElementById("solo-root");
  if (!E || !Bots || !root) return;

  const NAME_POOL = ["Cooper", "Nonny", "Kirsten", "Peter", "Gretchen", "Alvina", "Yuhui", "Nika", "Derek", "Blaze", "Levi"];
  const SUIT_MARK = { c: "♣", s: "♠", h: "♥", d: "♦" };
  const RANK_LABEL = { 6: "6", 7: "7", 8: "8", 9: "9", t: "10", j: "J", q: "Q", k: "K", a: "A" };
  const PIPS = {
    7: [
      [38, 62],
      [102, 62],
      [38, 88],
      [102, 88],
      [70, 108],
      [38, 142, 1],
      [102, 142, 1],
    ],
    8: [
      [38, 58],
      [102, 58],
      [38, 84],
      [102, 84],
      [38, 118, 1],
      [102, 118, 1],
      [38, 146, 1],
      [102, 146, 1],
    ],
    9: [
      [38, 56],
      [102, 56],
      [38, 80],
      [102, 80],
      [70, 102],
      [38, 124, 1],
      [102, 124, 1],
      [38, 148, 1],
      [102, 148, 1],
    ],
    t: [
      [38, 52],
      [102, 52],
      [70, 68],
      [38, 84],
      [102, 84],
      [38, 116, 1],
      [102, 116, 1],
      [70, 132, 1],
      [38, 150, 1],
      [102, 150, 1],
    ],
  };
  const NONNY_PIPS = {
    7: [
      [58, 86],
      [96, 86],
      [77, 108],
      [58, 130],
      [96, 130],
      [58, 154, 1],
      [96, 154, 1],
    ],
    8: [
      [58, 82],
      [96, 82],
      [58, 106],
      [96, 106],
      [58, 132, 1],
      [96, 132, 1],
      [58, 156, 1],
      [96, 156, 1],
    ],
    9: [
      [58, 78],
      [96, 78],
      [58, 100],
      [96, 100],
      [77, 118],
      [58, 138, 1],
      [96, 138, 1],
      [58, 160, 1],
      [96, 160, 1],
    ],
    t: [
      [58, 76],
      [96, 76],
      [77, 94],
      [58, 112],
      [96, 112],
      [58, 134, 1],
      [96, 134, 1],
      [77, 150, 1],
      [58, 166, 1],
      [96, 166, 1],
    ],
  };
  const SPEED = {
    fast: [340, 620],
    normal: [1000, 1700],
    slow: [1800, 2800],
  };
  const COLLECT = {
    fast: [520, 780],
    normal: [950, 1350],
    slow: [1400, 1900],
  };
  const VOICINGS = [
    [53, 60, 64, 69],
    [51, 58, 62, 67],
    [55, 62, 65, 69],
    [48, 55, 60, 64],
    [50, 57, 62, 65],
    [46, 53, 58, 65],
    [58, 62, 67, 72],
    [43, 55, 59, 62],
  ];

  let pid = sessionStorage.getItem("solo-pid");
  if (!pid) {
    pid = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    sessionStorage.setItem("solo-pid", pid);
  }

  let isHost = false;
  let code = "";
  let myName = "";
  let match = null;
  let view = null;
  let mySeat = -1;
  let myHand = [];
  let handOrder = [];
  let handDeal = null;
  let chatDraft = "";
  let chatCaret = 0;
  let chatFocused = false;
  let chatHold = false;
  let suppressCardClick = false;
  let myOffers = null;
  let pendingCall = null;
  let soundOn = localStorage.getItem("solo-sound") !== "off";
  let botSpeed = localStorage.getItem("solo-bot-speed") || "normal";
  if (!SPEED[botSpeed]) botSpeed = "normal";
  let jazzVolume = Number(localStorage.getItem("solo-jazz"));
  if (!isFinite(jazzVolume)) jazzVolume = 30;
  const MIX_ROWS = [
    ["piano", "Piano", 100],
    ["bass", "Bass", 100],
    ["hats", "Hats", 100],
    ["ride", "Ride", 100],
    ["horn", "Horn", 100],
    ["bells", "Bells", 100],
    ["pluck", "Pluck", 100],
    ["strings", "Strings", 55],
  ];
  let mix = loadMix();
  const PLAY_MODES = ["soft", "steady", "bombastic", "off"];
  const MODE_LABEL = { soft: "Soft", steady: "Steady", bombastic: "Bombastic", off: "Off" };
  let modes = loadModes();
  let musicOpen = false;
  let musicSeq = 0;
  let musicHeard = 0;
  let nonny = localStorage.getItem("solo-nonny") === "on";
  let assist = localStorage.getItem("solo-assist") !== "off";
  let autosort = localStorage.getItem("solo-autosort");
  if (autosort == null) autosort = assist;
  else autosort = autosort !== "off";
  const CHAT_COLORS = ["#5eecc8", "#ff6d4d", "#ffe14a", "#7ad7ff", "#e2b6ff", "#ffb088", "#c6f26d", "#f3b6d0"];
  let historyOpen = localStorage.getItem("solo-history") !== "off";
  let chatOpen = false;
  let tauntTimer = null;
  let speech = null;
  let speechTimer = null;
  let speechToken = 0;
  let gatePick = null;
  let gateCode = "";
  let watchSeat = -1;
  let lobbyGear = false;
  let debugLog = [];
  let debugOpen = false;
  let debugFlagId = null;
  let debugDraft = "";
  let debugStatus = "";
  let debugSending = false;
  let debugPlayN = 0;
  const ALL_BIDS = ["pass", "frock", "club-frock", "nolo", "wedding", "solo", "updibuck", "grando", "solo-du", "grando-du"];
  let wantFill = true;
  let optionsOpen = false;
  let audioCtx = null;
  let jazz = null;
  let lastTrickN = 0;
  let logPinned = true;
  let logScroll = 0;
  let prevPoints = [];
  let heardLog = [];
  let lastCueAt = 0;
  let lastCueKind = "";
  let sweepId = 0;
  let sweepFor = null;
  let tallyFor = null;
  let tallyId = 0;
  let tallyLanded = false;
  let heldPoints = null;
  let leaveOpen = false;
  let leftClean = false;
  let botTimer = null;
  let updiSearch = 0;
  let updiBusy = false;
  let updiDeal = null;
  let helloTimer = null;
  let helloTries = 0;
  let bc = null;
  let mqttClient = null;
  let relayOn = false;
  const seen = new Set();

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function ink(suit) {
    if (nonny) return suit === "h" || suit === "d" ? "#e10600" : "#000";
    return suit === "h" || suit === "d" ? "#9d1c1c" : "#161616";
  }

  function svgOpen() {
    return '<svg class="solo-svg" viewBox="0 0 140 196" xmlns="http://www.w3.org/2000/svg">';
  }

  function backSvg() {
    return (
      svgOpen() +
      '<rect x="0" y="0" width="140" height="196" rx="10" fill="#1e3f66"/>' +
      '<rect x="12" y="12" width="116" height="172" rx="6" fill="none" stroke="#d7e4f2" stroke-width="4"/>' +
      '<rect x="22" y="22" width="96" height="152" rx="4" fill="none" stroke="#d7e4f2" stroke-width="3"/></svg>'
    );
  }

  function stackSvg(tilt) {
    return (
      '<svg class="solo-svg" viewBox="0 0 188 230" xmlns="http://www.w3.org/2000/svg" style="transform:rotate(' +
      tilt +
      'deg)">' +
      '<g transform="translate(40 22)">' +
      '<rect width="140" height="196" rx="10" fill="#16324f" stroke="#0c2033" stroke-width="3"/>' +
      "</g>" +
      '<g transform="translate(20 11)">' +
      '<rect width="140" height="196" rx="10" fill="#24507c" stroke="#0c2033" stroke-width="3"/>' +
      "</g>" +
      '<g transform="translate(0 0)">' +
      '<rect width="140" height="196" rx="10" fill="#1e3f66" stroke="#d7e4f2" stroke-width="3"/>' +
      '<rect x="10" y="10" width="120" height="176" rx="7" fill="none" stroke="#d7e4f2" stroke-width="3"/>' +
      "</g></svg>"
    );
  }

  function corner(label, mark, color) {
    const size = (label.length > 1 ? 20 : 26) * (nonny ? 1.15 : 1);
    const markSize = nonny ? 18 : 22;
    const one =
      '<text x="10" y="28" font-size="' +
      size +
      '" font-weight="700">' +
      label +
      '</text><text x="10" y="' +
      (nonny ? 46 : 48) +
      '" font-size="' +
      markSize +
      '">' +
      mark +
      "</text>";
    return '<g fill="' + color + '" font-family="Outfit, Trebuchet MS, sans-serif">' + one + '<g transform="rotate(180 70 98)">' + one + "</g></g>";
  }

  function pipMark(mark, color, x, y, flip) {
    const spin = flip ? ' transform="rotate(180 ' + x + " " + y + ')"' : "";
    return (
      '<text x="' +
      x +
      '" y="' +
      y +
      '" text-anchor="middle" dominant-baseline="middle" font-size="' +
      (nonny ? 24 : 30) +
      '" fill="' +
      color +
      '"' +
      spin +
      ">" +
      mark +
      "</text>"
    );
  }

  function cardSvg(c) {
    if (!c) return backSvg();
    const suit = c.wild ? c.wild.suit : c.suit;
    const rank = c.wild ? "6" : c.rank;
    const color = ink(suit);
    const mark = SUIT_MARK[suit] || "";
    const label = RANK_LABEL[rank] || "?";
    let body = "";
    if (rank === "a") {
      body =
        '<text x="70" y="108" text-anchor="middle" dominant-baseline="middle" font-size="' +
        (nonny ? 92 : 76) +
        '" fill="' +
        color +
        '">' +
        mark +
        "</text>";
    } else if (rank === "j" || rank === "q" || rank === "k" || rank === "6") {
      body =
        '<text x="70" y="96" text-anchor="middle" font-family="Outfit, Trebuchet MS, sans-serif" font-size="58" font-weight="700" fill="' +
        color +
        '">' +
        label +
        '</text><text x="70" y="142" text-anchor="middle" font-size="36" fill="' +
        color +
        '">' +
        mark +
        "</text>";
    } else {
      body = ((nonny && NONNY_PIPS[rank]) || PIPS[rank] || [])
        .map(function (p) {
          return pipMark(mark, color, p[0], p[1], p[2]);
        })
        .join("");
    }
    const unknown = c.wild ? '<text x="70" y="184" text-anchor="middle" font-size="11" font-family="Georgia, serif" fill="#555">unknown</text>' : "";
    return (
      svgOpen() +
      '<rect x="0" y="0" width="140" height="196" rx="10" fill="#fbfbf8"/>' +
      corner(label, mark, color) +
      body +
      unknown +
      "</svg>"
    );
  }

  function stacksHtml(n) {
    if (!n) return "";
    const tilts = [-6, 5, -3, 6, -4, 3, 5, -5];
    let html = '<div class="solo-won" aria-label="' + n + ' tricks">';
    for (let i = 0; i < n; i++) {
      html +=
        '<div class="solo-stack" style="transform:rotate(' +
        tilts[i % tilts.length] +
        "deg);z-index:" +
        (i + 1) +
        '">' +
        backSvg() +
        "</div>";
    }
    return html + "</div>";
  }

  function normalizeCode(raw) {
    return String(raw || "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .slice(0, 16);
  }

  function suggestCode() {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let out = "";
    for (let i = 0; i < 4; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
    return out;
  }

  function ensureAudio() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }

  function blip(freqs, dur, amp) {
    if (!soundOn) return;
    if (!ensureAudio()) return;
    const now = audioCtx.currentTime;
    const peak = amp || 0.05;
    freqs.forEach(function (f, i) {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = "triangle";
      o.frequency.value = f;
      const t0 = now + i * 0.055;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(peak, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g);
      g.connect(audioCtx.destination);
      o.start(t0);
      o.stop(t0 + dur + 0.02);
    });
  }

  function noiseHit(freq, dur, amp) {
    if (!soundOn || !ensureAudio()) return;
    const now = audioCtx.currentTime;
    const len = Math.floor(audioCtx.sampleRate * dur);
    const buffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = audioCtx.createBufferSource();
    src.buffer = buffer;
    const filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = freq;
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(amp, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(audioCtx.destination);
    src.start(now);
  }

  function midi(n) {
    return 440 * Math.pow(2, (n - 69) / 12);
  }

  function loadMix() {
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem("solo-mix") || "{}") || {};
    } catch (err) {
      saved = {};
    }
    const out = {};
    MIX_ROWS.forEach(function (row) {
      const n = Number(saved[row[0]]);
      out[row[0]] = isFinite(n) ? Math.max(0, Math.min(100, n)) : row[2];
    });
    return out;
  }

  function saveMix() {
    try {
      localStorage.setItem("solo-mix", JSON.stringify(mix));
    } catch (err) {}
  }

  function loadModes() {
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem("solo-modes") || "{}") || {};
    } catch (err) {
      saved = {};
    }
    const out = {};
    MIX_ROWS.forEach(function (row) {
      out[row[0]] = PLAY_MODES.indexOf(saved[row[0]]) >= 0 ? saved[row[0]] : "steady";
    });
    return out;
  }

  function saveModes() {
    try {
      localStorage.setItem("solo-modes", JSON.stringify(modes));
    } catch (err) {}
  }

  function bus(inst) {
    return jazz && jazz.bus ? jazz.bus[inst] : null;
  }

  function pianoNote(note, when, vel) {
    const dest = bus("piano");
    if (!dest) return;
    const freq = midi(note);
    const weight = [1, 0.28, 0.13, 0.07, 0.035, 0.018];
    for (let n = 1; n <= weight.length; n++) {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = "sine";
      o.frequency.value = freq * n * (1 + 0.00012 * n * n);
      const peak = Math.max(0.0002, vel * weight[n - 1]);
      const decay = (2.6 + (note < 55 ? 1.2 : 0)) / Math.sqrt(n);
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(peak, when + 0.012);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * 0.32), when + 0.1);
      g.gain.exponentialRampToValueAtTime(0.0001, when + decay);
      o.connect(g);
      g.connect(dest);
      o.start(when);
      o.stop(when + decay + 0.04);
    }
    const len = Math.floor(audioCtx.sampleRate * 0.025);
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    const filter = audioCtx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 1400;
    const hammer = audioCtx.createGain();
    hammer.gain.value = vel * 0.22;
    src.connect(filter);
    filter.connect(hammer);
    hammer.connect(dest);
    src.start(when);
  }

  function ensureJazz() {
    if (jazz || !ensureAudio()) return jazz;
    const master = audioCtx.createGain();
    master.gain.value = 0;
    master.connect(audioCtx.destination);
    const lanes = {};
    MIX_ROWS.forEach(function (row) {
      const gain = audioCtx.createGain();
      gain.gain.value = 0;
      gain.connect(master);
      lanes[row[0]] = gain;
    });
    jazz = { master: master, bus: lanes, timer: null, chord: 0 };
    return jazz;
  }

  function applyJazzGain() {
    if (!jazz || !audioCtx) return;
    const level = soundOn ? (jazzVolume / 100) * 0.7 : 0;
    jazz.master.gain.setTargetAtTime(level, audioCtx.currentTime, 0.12);
    MIX_ROWS.forEach(function (row) {
      const lane = jazz.bus[row[0]];
      if (!lane) return;
      lane.gain.setTargetAtTime((mix[row[0]] || 0) / 100, audioCtx.currentTime, 0.08);
    });
  }

  function schedulePiano(sec) {
    if (!jazz) return;
    clearTimeout(jazz.timer);
    jazz.timer = setTimeout(jazzTick, sec * 1000);
  }

  function musicStyle() {
    const id = (match && match.contract) || (view && view.contract) || "";
    const styles = {
      frock: { rest: 0.36, notes: 2, bass: true, hat: 0, bell: false, ride: false, horn: 0, gap: 1.45, spread: 1.5, pluck: true },
      "club-frock": { rest: 0.32, notes: 2, bass: true, hat: 1, bell: false, ride: false, horn: 0, gap: 1.3, spread: 1.3, pluck: true },
      nolo: { rest: 0.5, notes: 2, bass: true, hat: 0, bell: false, ride: false, horn: 0, gap: 1.9, spread: 2.1, low: true },
      wedding: { rest: 0.22, notes: 2, bass: false, hat: 0, bell: true, ride: false, horn: 0, gap: 1.25, spread: 1.15 },
      solo: { rest: 0.28, notes: 3, bass: true, hat: 1, bell: false, ride: false, horn: 0, gap: 1.25, spread: 1.2 },
      updibuck: { rest: 0.2, notes: 3, bass: true, hat: 2, bell: false, ride: false, horn: 0, gap: 1.05, spread: 0.9, odd: true },
      grando: { rest: 0.18, notes: 3, bass: true, hat: 2, bell: false, ride: true, horn: 0, gap: 1.0, spread: 0.85 },
      "solo-du": { rest: 0.12, notes: 4, bass: true, hat: 3, bell: false, ride: true, horn: 0.4, gap: 0.82, spread: 0.55 },
      "grando-du": { rest: 0.08, notes: 4, bass: true, hat: 3, bell: false, ride: true, horn: 0.55, gap: 0.72, spread: 0.45 },
    };
    return styles[id] || { rest: 0.44, notes: 2, bass: false, hat: 0, bell: false, ride: false, horn: 0, gap: 1.7, spread: 2.2 };
  }

  function chime(freq, when, vel) {
    busNote("bells", "sine", freq, when, vel, 0.85);
    busNote("bells", "triangle", freq * 2.01, when, vel * 0.22, 0.55);
  }

  function busNote(inst, type, freq, when, vel, decay) {
    const dest = bus(inst);
    if (!dest || !audioCtx) return;
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type;
    o.frequency.value = freq;
    const peak = Math.max(0.00015, vel);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(peak, when + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0001, when + decay);
    o.connect(g);
    g.connect(dest);
    o.start(when);
    o.stop(when + decay + 0.03);
  }

  function bassNote(note, when, vel) {
    busNote("bass", "triangle", midi(note), when, vel, 0.4);
    busNote("bass", "sine", midi(note) * 0.5, when, vel * 0.4, 0.34);
  }

  function shaker(inst, when, vel) {
    const dest = bus(inst);
    if (!dest || !audioCtx) return;
    const len = Math.floor(audioCtx.sampleRate * 0.055);
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    const filter = audioCtx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = inst === "ride" ? 4800 : 6200;
    filter.Q.value = 0.7;
    const g = audioCtx.createGain();
    g.gain.value = vel;
    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(when);
  }

  function ride(when, vel) {
    busNote("ride", "triangle", 1480, when, vel * 0.4, 0.16);
    shaker("ride", when, vel * 0.3);
  }

  function hornStab(note, when, vel) {
    const dest = bus("horn");
    if (!dest || !audioCtx) return;
    const o = audioCtx.createOscillator();
    const over = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    const filter = audioCtx.createBiquadFilter();
    o.type = "sawtooth";
    over.type = "triangle";
    o.frequency.value = midi(note);
    over.frequency.value = midi(note) * 2;
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(480, when);
    filter.frequency.exponentialRampToValueAtTime(1600, when + 0.07);
    filter.frequency.exponentialRampToValueAtTime(640, when + 0.32);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vel), when + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.4);
    o.connect(filter);
    over.connect(filter);
    filter.connect(g);
    g.connect(dest);
    o.start(when);
    over.start(when);
    o.stop(when + 0.46);
    over.stop(when + 0.46);
  }

  function stringPad(note, when, vel) {
    busNote("strings", "sawtooth", midi(note), when, vel * 0.22, 1.15);
    busNote("strings", "sine", midi(note), when, vel * 0.45, 1.25);
  }

  function musicDriver() {
    if (!code) return true;
    return !!isHost;
  }

  function planTick() {
    const style = musicStyle();
    const roll = Math.random();
    if (roll < style.rest) return { events: [], wait: style.gap + Math.random() * style.spread };
    const chord = VOICINGS[jazz.chord % VOICINGS.length].map(function (n) {
      return style.low ? n - 5 : style.odd ? n + 1 : n;
    });
    const events = [];
    if (roll < style.rest + 0.24) {
      const note = chord[Math.floor(Math.random() * chord.length)] + (Math.random() < 0.25 ? 12 : 0);
      if (style.bell) events.push({ inst: "bells", note: note + 12, t: 0, vel: 0.02 });
      else if (style.pluck) events.push({ inst: "pluck", note: note, t: 0, vel: 0.03, decay: 0.22 });
      else events.push({ inst: "piano", note: note, t: 0, vel: 0.028 });
      if (style.hat) events.push({ inst: "hats", t: 0, vel: 0.01 });
      events.push({ inst: "strings", note: note, t: 0, vel: 0.014 });
      return { events: events, wait: style.gap * 0.65 + Math.random() * 0.8 };
    }
    jazz.chord += 1;
    chord
      .slice()
      .sort(function () {
        return Math.random() - 0.5;
      })
      .slice(0, style.notes)
      .sort(function (a, b) {
        return a - b;
      })
      .forEach(function (n, i) {
        const t = i * 0.045;
        if (style.bell) events.push({ inst: "bells", note: n + 12, t: t, vel: 0.018 });
        else if (style.pluck) events.push({ inst: "pluck", note: n + 12, t: t, vel: 0.026, decay: 0.28 });
        else events.push({ inst: "piano", note: n, t: t, vel: 0.024 });
      });
    if (style.bass) events.push({ inst: "bass", note: chord[0] - 12, t: 0, vel: style.ride ? 0.04 : 0.03 });
    if (style.hat) {
      for (let i = 0; i < style.hat; i++) events.push({ inst: "hats", t: i * 0.22, vel: 0.009 + style.hat * 0.002 });
    }
    if (style.ride) events.push({ inst: "ride", t: 0.18, vel: 0.014 });
    if (style.horn && Math.random() < style.horn) events.push({ inst: "horn", note: chord[chord.length - 1], t: 0.05, vel: 0.012 });
    events.push({ inst: "strings", note: chord[0], t: 0.02, vel: 0.016 });
    return { events: events, wait: style.gap + Math.random() * style.spread };
  }

  function voiceInst(inst, note, when, vel, mode, decay) {
    const soft = mode === "soft";
    if (inst === "piano") {
      if (soft) busNote("piano", "sine", midi(note), when, vel, 1.35);
      else pianoNote(note, when, vel);
    } else if (inst === "bass") {
      if (soft) busNote("bass", "sine", midi(note), when, vel, 0.7);
      else bassNote(note, when, vel);
    } else if (inst === "hats") shaker("hats", when, vel);
    else if (inst === "ride") {
      if (soft) busNote("ride", "sine", 740, when, vel, 0.28);
      else ride(when, vel);
    } else if (inst === "horn") {
      if (soft) busNote("horn", "sine", midi(note), when, vel, 0.6);
      else hornStab(note, when, vel);
    } else if (inst === "bells") {
      if (soft) busNote("bells", "sine", midi(note), when, vel, 1.15);
      else chime(midi(note), when, vel);
    } else if (inst === "pluck") busNote("pluck", soft ? "sine" : "triangle", midi(note), when, vel, soft ? 0.5 : decay || 0.24);
    else if (inst === "strings") {
      if (soft) busNote("strings", "sine", midi(note), when, vel, 1.7);
      else stringPad(note, when, vel);
    }
  }

  function playPlan(plan) {
    if (!jazz || !audioCtx || !plan) return;
    const now = audioCtx.currentTime + 0.04;
    (plan.events || []).forEach(function (ev) {
      const mode = modes[ev.inst] || "steady";
      if (mode === "off") return;
      if (mode === "soft" && (ev.t || 0) > 0.09) return;
      const when = now + (ev.t || 0);
      const vel = ev.vel || 0.02;
      const note = ev.note == null ? null : ev.note + (mode === "soft" ? -12 : 0);
      voiceInst(ev.inst, note, when, vel, mode, ev.decay);
      if (mode === "bombastic") {
        if (note != null) voiceInst(ev.inst, note + 12, when + 0.05, vel, "bombastic", ev.decay);
        else voiceInst(ev.inst, null, when + 0.1, vel, "bombastic");
      }
    });
  }

  function publishMusic(events) {
    if (!events || !events.length || !isHost || !match) return;
    let remote = false;
    (match.players || []).forEach(function (p) {
      if (p && p.pid && !p.bot && p.pid !== pid) remote = true;
    });
    if (!remote) return;
    const msg = { kind: "music", seq: ++musicSeq, events: events };
    stamp(msg);
    const text = JSON.stringify(msg);
    Object.keys(peers).forEach(function (id) {
      const peer = peers[id];
      if (!peer.open || !peer.dc) return;
      try {
        peer.dc.send(text);
      } catch (err) {
        peer.open = false;
      }
    });
    if (bc) {
      try {
        bc.postMessage(msg);
      } catch (err) {}
    }
    if (relayStillNeeded() && mqttClient && relayOn) {
      try {
        mqttClient.publish(topic(), text);
      } catch (err) {}
    }
  }

  function jazzTick() {
    if (!jazz || !audioCtx || !musicDriver()) return;
    const plan = planTick();
    playPlan(plan);
    publishMusic(plan.events);
    schedulePiano(plan.wait);
  }

  function startJazz() {
    if (!soundOn) return;
    const bed = ensureJazz();
    if (!bed) return;
    applyJazzGain();
    if (!musicDriver()) {
      if (bed.timer) {
        clearTimeout(bed.timer);
        bed.timer = null;
      }
      return;
    }
    if (bed.timer) return;
    schedulePiano(0.9);
  }

  function pokeJazz() {
    if (!soundOn) return;
    const fresh = !jazz || !jazz.timer;
    const suspended = !audioCtx || audioCtx.state === "suspended";
    startJazz();
    if (!audioCtx || !musicDriver()) return;
    const greet = function () {
      applyJazzGain();
      if (!(fresh || suspended)) return;
      const now = audioCtx.currentTime + 0.05;
      [55, 62, 65, 69].forEach(function (n, i) {
        pianoNote(n, now + i * 0.03, 0.036);
      });
    };
    if (audioCtx.state === "suspended") audioCtx.resume().then(greet);
    else greet();
  }

  function stopJazz() {
    if (!jazz) return;
    clearTimeout(jazz.timer);
    jazz.timer = null;
    jazz.master.gain.value = 0;
  }

  function topic() {
    return "coopersolo/v1/" + code;
  }

  const ICE = { iceServers: [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }] };
  let peers = {};

  function stamp(msg) {
    msg.id = msg.id || pid + "-" + Date.now() + "-" + Math.random().toString(36).slice(2);
    msg.from = pid;
    msg.code = code;
    return msg;
  }

  function relay(msg) {
    stamp(msg);
    if (bc) {
      try {
        bc.postMessage(msg);
      } catch (err) {}
    }
    if (mqttClient && relayOn) {
      try {
        mqttClient.publish(topic(), JSON.stringify(msg));
      } catch (err) {}
    }
  }

  function linkOpen() {
    return Object.keys(peers).some(function (id) {
      return peers[id].open;
    });
  }

  function markLink() {
    if (!root) return;
    if (linkOpen()) root.dataset.link = "direct";
    else if (relayOn) root.dataset.link = "relay";
    else root.dataset.link = "local";
  }

  function relayStillNeeded() {
    const people = (match && match.players) || (view && view.players) || [];
    let waiting = false;
    let any = false;
    people.forEach(function (p) {
      if (!p || !p.pid || p.bot || p.pid === pid) return;
      any = true;
      const peer = peers[p.pid];
      if (!peer || !peer.open) waiting = true;
    });
    if (!any) return true;
    return waiting;
  }

  function send(msg) {
    stamp(msg);
    const text = JSON.stringify(msg);
    Object.keys(peers).forEach(function (id) {
      const peer = peers[id];
      if (!peer.open || !peer.dc) return;
      try {
        peer.dc.send(text);
      } catch (err) {
        peer.open = false;
      }
    });
    if (bc) {
      try {
        bc.postMessage(msg);
      } catch (err) {}
    }
    if (relayStillNeeded() && mqttClient && relayOn) {
      try {
        mqttClient.publish(topic(), text);
      } catch (err) {}
    }
    markLink();
  }

  function bindChannel(peer, dc) {
    peer.dc = dc;
    dc.onopen = function () {
      peer.open = true;
      markLink();
    };
    dc.onclose = function () {
      peer.open = false;
      markLink();
    };
    dc.onmessage = function (ev) {
      try {
        onPacket(JSON.parse(ev.data));
      } catch (err) {}
    };
  }

  function flushIce(peer) {
    if (!peer.pc.remoteDescription) return;
    peer.ice.forEach(function (candidate) {
      peer.pc.addIceCandidate(candidate).catch(function () {});
    });
    peer.ice = [];
  }

  function ensurePeer(remotePid, makeOffer) {
    if (!remotePid || remotePid === pid || !window.RTCPeerConnection) return null;
    const existing = peers[remotePid];
    if (existing && existing.pc.connectionState !== "failed" && existing.pc.connectionState !== "closed") {
      if (makeOffer && existing.pc.localDescription && !existing.open) relay({ kind: "signal", to: remotePid, signal: { sdp: existing.pc.localDescription } });
      return existing;
    }
    if (existing) {
      try {
        existing.pc.close();
      } catch (err) {}
    }
    const pc = new RTCPeerConnection(ICE);
    const peer = { pc: pc, dc: null, open: false, ice: [], remote: remotePid };
    peers[remotePid] = peer;
    pc.onicecandidate = function (ev) {
      if (!ev.candidate) return;
      relay({ kind: "signal", to: remotePid, signal: { ice: ev.candidate } });
    };
    pc.onconnectionstatechange = function () {
      if (pc.connectionState === "failed" || pc.connectionState === "closed") peer.open = false;
      markLink();
    };
    if (makeOffer) {
      bindChannel(peer, pc.createDataChannel("solo"));
      pc.createOffer()
        .then(function (offer) {
          return pc.setLocalDescription(offer);
        })
        .then(function () {
          relay({ kind: "signal", to: remotePid, signal: { sdp: pc.localDescription } });
        })
        .catch(function () {});
    } else {
      pc.ondatachannel = function (ev) {
        bindChannel(peer, ev.channel);
      };
    }
    return peer;
  }

  function onSignal(msg) {
    if (!msg || msg.to !== pid || !msg.signal) return;
    const peer = ensurePeer(msg.from, false);
    if (!peer) return;
    const signal = msg.signal;
    if (signal.sdp) {
      peer.pc
        .setRemoteDescription(signal.sdp)
        .then(function () {
          flushIce(peer);
          if (signal.sdp.type !== "offer") return null;
          return peer.pc.createAnswer().then(function (answer) {
            return peer.pc.setLocalDescription(answer);
          });
        })
        .then(function () {
          if (!peer.pc.localDescription || signal.sdp.type !== "offer") return;
          relay({ kind: "signal", to: msg.from, signal: { sdp: peer.pc.localDescription } });
        })
        .catch(function () {});
      return;
    }
    if (signal.ice) {
      peer.ice.push(signal.ice);
      flushIce(peer);
    }
  }

  function closePeers() {
    Object.keys(peers).forEach(function (id) {
      try {
        peers[id].pc.close();
      } catch (err) {}
    });
    peers = {};
    markLink();
  }

  function onPacket(msg) {
    if (!msg || msg.from === pid || msg.code !== code || seen.has(msg.id)) return;
    seen.add(msg.id);
    if (msg.kind === "hello") return onHello(msg);
    if (msg.kind === "signal") return onSignal(msg);
    if (msg.kind === "act") return onAct(msg);
    if (msg.kind === "state") return onState(msg);
    if (msg.kind === "reject" && msg.to === pid) {
      clearInterval(helloTimer);
      paintGate(msg.error || "Couldn't join that table.");
    }
    if (msg.kind === "bye") return onBye(msg);
    if (msg.kind === "replace") return onReplace(msg);
    if (msg.kind === "crown" && msg.to === pid) return onCrown(msg);
    if (msg.kind === "close") return onClose(msg);
    if (msg.kind === "chat") return onChat(msg);
    if (msg.kind === "music") return onMusic(msg);
    if (msg.kind === "toast" && msg.to === pid) note(msg.error);
  }

  function connectTransports() {
    bc = new BroadcastChannel("solo-table-" + code);
    bc.onmessage = function (ev) {
      onPacket(ev.data);
    };
    const script = document.createElement("script");
    script.src = "https://unpkg.com/mqtt@5.10.3/dist/mqtt.min.js";
    script.onload = function () {
      if (!window.mqtt) return;
      mqttClient = window.mqtt.connect("wss://broker.emqx.io:8084/mqtt", {
        clientId: "s" + Math.random().toString(36).slice(2, 10) + pid.slice(0, 6),
        clean: true,
        keepalive: 30,
        protocolVersion: 4,
        connectTimeout: 8000,
        reconnectPeriod: 1500,
      });
      mqttClient.on("connect", function () {
        relayOn = true;
        mqttClient.subscribe(topic());
        if (!isHost) send({ kind: "hello", name: myName, pid: pid });
        paint();
      });
      mqttClient.on("message", function (t, buf) {
        if (t !== topic()) return;
        try {
          onPacket(JSON.parse(buf.toString()));
        } catch (err) {}
      });
      mqttClient.on("error", function () {
        relayOn = false;
      });
      mqttClient.on("close", function () {
        relayOn = false;
      });
    };
    script.onerror = function () {
      relayOn = false;
    };
    document.head.appendChild(script);
  }

  function onHello(msg) {
    if (!isHost || !match) return;
    const known = match.players.findIndex(function (p) {
      return p.pid === msg.pid;
    });
    if (known >= 0) {
      ensurePeer(msg.pid, true);
      return broadcast();
    }
    if (match.phase !== "lobby") return send({ kind: "reject", to: msg.pid, error: "That table has already dealt." });
    if (match.players.length >= 7) return send({ kind: "reject", to: msg.pid, error: "That table is full (7)." });
    const name =
      String(msg.name || "Guest")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 18) || "Guest";
    match.players.push({ name: name, points: 0, bot: false, pid: msg.pid, away: false });
    ensurePeer(msg.pid, true);
    broadcast();
  }

  function onAct(msg) {
    if (!isHost || !match) return;
    const seat = match.players.findIndex(function (p) {
      return p.pid === msg.from;
    });
    if (seat < 0 || !msg.action || msg.action.seat !== seat) return;
    const hostSeat = match.players.findIndex(function (p) {
      return p.pid === pid;
    });
    if (msg.action.type === "deal" && seat !== hostSeat) return;
    const power = msg.action.type === "play" ? blunderPower(seat, msg.action.cardId) : 0;
    const err = E.act(match, msg.action);
    if (err) {
      punish(seat, msg.action);
      broadcast();
      return;
    }
    recordAction(msg.action);
    clearSeatFlags(seat);
    if (power) maybeMad(seat, power);
    broadcast();
  }

  function onBye(msg) {
    if (!isHost || !match) return;
    const seat = match.players.findIndex(function (p) {
      return p.pid === msg.from;
    });
    if (seat < 0) return;
    if (match.phase === "lobby") {
      if (seat < match.dealer) match.dealer -= 1;
      else if (seat === match.dealer) match.dealer = 0;
      match.players.splice(seat, 1);
    }
    else match.players[seat].away = true;
    broadcast();
  }

  function onMusic(msg) {
    if (!msg || isHost) return;
    const seq = Number(msg.seq) || 0;
    if (seq && seq <= musicHeard) return;
    if (seq) musicHeard = seq;
    if (!soundOn) return;
    const bed = ensureJazz();
    if (!bed) return;
    applyJazzGain();
    playPlan({ events: msg.events || [] });
  }

  function onState(msg) {
    if (isHost || !msg.snap) return;
    view = msg.snap.pub;
    mySeat = view.players.findIndex(function (p) {
      return p.pid === pid;
    });
    if (mySeat >= 0 && (linkOpen() || helloTries > 8)) clearInterval(helloTimer);
    const hands = msg.snap.hands || [];
    myHand = mySeat >= 0 && hands[mySeat] ? hands[mySeat] : [];
    myOffers = msg.snap.offers ? msg.snap.offers[mySeat] : null;
    sounds(view);
    paint();
  }

  function broadcast() {
    if (match.phase === "done") noteLoser();
    view = E.publicState(match);
    const offers = {};
    if (match.turn != null) {
      if (match.phase === "bid") offers[match.turn] = { kind: "bid", items: E.legalBids(match, match.turn) };
      if (match.phase === "call") offers[match.bidder] = { kind: "call", items: E.legalCalls(match) };
      if (match.phase === "trump") {
        offers[match.turn] = {
          kind: "suit",
          items: E.legalTrump(match, match.turn),
        };
      }
    }
    mySeat = match.players.findIndex(function (p) {
      return p.pid === pid;
    });
    myOffers = offers[mySeat] || null;
    myHand = mySeat >= 0 && match.hands && match.hands[mySeat] ? match.hands[mySeat] : [];
    const timing = collectTiming();
    view.collectPause = timing.pause;
    view.collectSweep = timing.sweep;
    publishExtras();
    send({ kind: "state", snap: { pub: view, hands: match.hands, offers: offers } });
    sounds(view);
    paint();
    scheduleBot();
  }

  function brass(freq, when, dur, amp) {
    const o = audioCtx.createOscillator();
    const over = audioCtx.createOscillator();
    const filter = audioCtx.createBiquadFilter();
    const g = audioCtx.createGain();
    const overGain = audioCtx.createGain();
    o.type = "sawtooth";
    over.type = "triangle";
    o.frequency.value = freq;
    over.frequency.value = freq * 2;
    overGain.gain.value = 0.28;
    filter.type = "lowpass";
    filter.Q.value = 7;
    filter.frequency.setValueAtTime(260, when);
    filter.frequency.exponentialRampToValueAtTime(Math.max(1100, freq * 4.2), when + Math.min(0.08, dur * 0.3));
    filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.5), when + dur);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(amp, when + 0.025);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, amp * 0.5), when + dur * 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(filter);
    over.connect(overGain);
    overGain.connect(filter);
    filter.connect(g);
    g.connect(audioCtx.destination);
    o.start(when);
    over.start(when);
    o.stop(when + dur + 0.05);
    over.stop(when + dur + 0.05);
  }

  function fanfare(notes, step, dur, amp) {
    const now = audioCtx.currentTime;
    notes.forEach(function (freq, i) {
      brass(freq, now + i * step, dur, amp);
    });
  }

  function chipBell(freq, when, dur, amp) {
    [1, 2.02, 2.78, 4.1].forEach(function (mult, n) {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      const filter = audioCtx.createBiquadFilter();
      o.type = "square";
      o.frequency.value = freq * mult;
      filter.type = "lowpass";
      filter.frequency.value = 1800;
      const peak = amp * (n === 0 ? 0.7 : 0.16 / n);
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), when + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur * (0.45 + n * 0.12));
      o.connect(filter);
      filter.connect(g);
      g.connect(audioCtx.destination);
      o.start(when);
      o.stop(when + dur + 0.02);
    });
  }

  function weddingBells() {
    if (!ensureAudio()) return;
    const now = audioCtx.currentTime;
    [523, 659, 784].forEach(function (freq, i) {
      const t = now + i * 0.16;
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = "sine";
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.01, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
      o.connect(g);
      g.connect(audioCtx.destination);
      o.start(t);
      o.stop(t + 0.75);
    });
  }

  function gruntBid(notes) {
    if (!ensureAudio()) return;
    const now = audioCtx.currentTime;
    notes.forEach(function (freq, i) {
      const t = now + i * 0.16;
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      const filter = audioCtx.createBiquadFilter();
      o.type = "sine";
      o.frequency.value = freq * 0.5;
      filter.type = "lowpass";
      filter.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.011, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      o.connect(filter);
      filter.connect(g);
      g.connect(audioCtx.destination);
      o.start(t);
      o.stop(t + 0.38);
    });
  }

  function playCue(kind) {
    if (!soundOn) return;
    const nowMs = Date.now();
    if (kind === lastCueKind && nowMs - lastCueAt < 420) return;
    lastCueAt = nowMs;
    lastCueKind = kind;
    const run = function () {
      if (kind === "pass") gruntBid([118]);
      else if (kind === "solo-du") gruntBid([168, 142, 206]);
      else if (kind === "grando-du") gruntBid([112, 92, 148]);
      else if (kind === "frock") gruntBid([156]);
      else if (kind === "club-frock") gruntBid([146, 112]);
      else if (kind === "nolo") gruntBid([174, 128]);
      else if (kind === "wedding") weddingBells();
      else if (kind === "solo") gruntBid([162, 196]);
      else if (kind === "updibuck") gruntBid([186, 148, 210]);
      else if (kind === "grando") gruntBid([124, 98]);
      else if (kind === "trick") blip([523, 659, 784], 0.18, 0.08);
      else if (kind === "score") {
        const t = audioCtx.currentTime;
        chipBell(784, t, 0.28, 0.055);
        chipBell(988, t + 0.07, 0.34, 0.05);
        chipBell(1318, t + 0.14, 0.42, 0.04);
      } else if (kind === "lost") {
        noiseHit(240, 0.14, 0.22);
        blip([220, 175], 0.14, 0.035);
      }
      else if (kind === "shuffle") {
        noiseHit(1600, 0.07, 0.22);
        setTimeout(function () {
          noiseHit(900, 0.08, 0.2);
        }, 45);
        setTimeout(function () {
          noiseHit(1300, 0.06, 0.16);
        }, 95);
      } else if (kind === "call") fanfare([494, 659], 0.12, 0.2, 0.1);
      else blip([440, 587], 0.12, 0.06);
    };
    if (!ensureAudio()) return;
    if (audioCtx.state === "suspended") audioCtx.resume().then(run);
    else run();
  }

  function noteSpeech(line) {
    let name = "";
    let text = "";
    let matchLine = line.match(/^(.*) bids ([^.]+)\.$/);
    if (matchLine) {
      name = matchLine[1];
      text = matchLine[2];
    } else if ((matchLine = line.match(/^(.*) names ([^.]+)\.$/)) && matchLine[2] !== "trump") {
      name = matchLine[1];
      text = matchLine[2];
    } else if ((matchLine = line.match(/^(.*) calls the ([^.]+)\./))) {
      name = matchLine[1];
      text = matchLine[2];
    } else if ((matchLine = line.match(/^(.*) passes\.$/))) {
      name = matchLine[1];
      text = "Pass";
    } else return;
    const players = (view && view.players) || (match && match.players) || [];
    const seat = players.findIndex(function (p) {
      return p && p.name === name;
    });
    if (seat < 0) return;
    const token = ++speechToken;
    speech = { seat: seat, text: text };
    clearTimeout(speechTimer);
    speechTimer = setTimeout(function () {
      if (token !== speechToken) return;
      speech = null;
      paint();
    }, 2400);
  }

  function sayHtml(seat) {
    if (!speech || speech.seat !== seat) return "";
    return '<span class="solo-say">' + esc(speech.text) + "</span>";
  }

  function sounds(next) {
    const trickN = (next.trick || []).length;
    if (trickN > lastTrickN) noiseHit(1800, 0.06, 0.16);
    const log = next.log || [];
    let start = 0;
    if (heardLog.length) {
      const tail = heardLog[heardLog.length - 1];
      const idx = log.lastIndexOf(tail);
      start = idx === -1 ? log.length : idx + 1;
    } else start = log.length;
    heardLog = log.slice();
    log.slice(start).forEach(function (line) {
      noteSpeech(line);
      if (/bids Solo-du/.test(line)) playCue("solo-du");
      else if (/bids Grando-du/.test(line)) playCue("grando-du");
      else if (/passes/.test(line)) playCue("pass");
      else if (/bids Club frock/.test(line)) playCue("club-frock");
      else if (/bids Frock/.test(line)) playCue("frock");
      else if (/bids Nolo/.test(line)) playCue("nolo");
      else if (/bids Wedding/.test(line)) playCue("wedding");
      else if (/bids Solo/.test(line)) playCue("solo");
      else if (/bids Updibuck/.test(line)) playCue("updibuck");
      else if (/bids Grando/.test(line)) playCue("grando");
      else if (/names |calls the /.test(line)) playCue("call");
      else if (/^Set\./.test(line)) playCue("lost");
      else if (/deals|goes through|stops|Made|loser/.test(line)) playCue("other");
    });
    lastTrickN = trickN;
  }

  function delayFor(kind) {
    const range = (kind === "collect" ? COLLECT : SPEED)[botSpeed] || SPEED.normal;
    return range[0] + Math.random() * (range[1] - range[0]);
  }

  function collectTiming() {
    const sweep = Math.round(delayFor("collect"));
    return { pause: Math.round(sweep * 0.42), sweep: sweep };
  }

  function resetUpdiSearch(clearCache) {
    updiSearch += 1;
    updiBusy = false;
    if (clearCache && Bots.clearUpdibuckCache) Bots.clearUpdibuckCache();
  }

  function scheduleBot() {
    clearTimeout(botTimer);
    if (!isHost || !match) return;
    if (updiDeal !== (match.deal || 0)) {
      updiDeal = match.deal || 0;
      resetUpdiSearch(true);
    }
    if (match.phase === "collect") {
      const pause = view && view.collectPause != null ? view.collectPause : 420;
      const sweep = view && view.collectSweep != null ? view.collectSweep : 980;
      botTimer = setTimeout(runAutomatic, pause + sweep + 240);
      return;
    }
    if (match.phase === "scored") {
      botTimer = setTimeout(runAutomatic, 3600);
      return;
    }
    const seat = match.turn;
    const actor = seat != null ? match.players[seat] : null;
    const away = actor && (actor.bot || actor.away);
    if (!away) return;
    const updi = match.phase === "play" && match.contract === "updibuck";
    botTimer = setTimeout(runAutomatic, updi ? 30 : delayFor("play"));
  }

  function tableIsBots() {
    if (!match) return false;
    const seats =
      match.active && match.active.length
        ? match.active
        : match.players.map(function (p, i) {
            return i;
          });
    return (
      seats.length > 0 &&
      seats.every(function (s) {
        return match.players[s] && match.players[s].bot;
      })
    );
  }

  function calledId(seat, legal) {
    const call = match.partnerCall;
    if (!call || match.partnerPlayed) return null;
    if (!match.trick.length || match.leadSuit !== call.suit) return null;
    const hand = match.hands[seat] || [];
    for (let i = 0; i < hand.length; i++) {
      const c = hand[i];
      if (legal.indexOf(c.id) === -1) continue;
      const hit = call.unknown ? c.wild && c.wild.suit === call.suit : !c.wild && c.rank === call.rank && c.suit === call.suit;
      if (hit) return c.id;
    }
    return null;
  }

  function suitTally(hand) {
    const n = { c: 0, s: 0, h: 0, d: 0 };
    (hand || []).forEach(function (c) {
      if (c && n[c.suit] != null) n[c.suit] += 1;
    });
    return n;
  }

  function longestSuit(hand) {
    const n = suitTally(hand);
    let best = "c";
    E.SUITS.forEach(function (s) {
      if (n[s] > n[best]) best = s;
    });
    return { suit: best, count: n[best] };
  }

  function trumpScore(hand, suit) {
    let score = 0;
    (hand || []).forEach(function (c) {
      if (!c || c.wild || c.suit !== suit) return;
      score += 2;
      if (c.rank === "7" || c.rank === "a") score += 3;
      if (c.rank === "k" || c.rank === "t") score += 1;
    });
    return score;
  }

  function pickTrump(seat, level) {
    const hand = match.hands[seat] || [];
    const held = E.legalTrump(match, seat);
    if (!held.length) return null;
    if (level === "easy" && Math.random() < 0.4) return held[Math.floor(Math.random() * held.length)];
    return Bots.chooseTrump(hand, held) || held[0];
  }

  function hasBid(bids, id) {
    return bids.indexOf(id) !== -1;
  }

  function cheapestBid(bids) {
    const rank = { pass: 0, frock: 2, nolo: 3, "club-frock": 4, wedding: 5, solo: 6, updibuck: 7, grando: 8, "solo-du": 9, "grando-du": 10 };
    let best = bids[0];
    bids.forEach(function (b) {
      const rb = rank[b] == null ? 99 : rank[b];
      const ra = rank[best] == null ? 99 : rank[best];
      if (rb < ra) best = b;
    });
    return best;
  }

  function pickBid(seat, bids, level) {
    if (!bids || !bids.length) return "pass";
    const hand = match.hands[seat] || [];
    const queens =
      hand.some(function (c) {
        return c.id === "qc";
      }) &&
      hand.some(function (c) {
        return c.id === "qs";
      });
    const out = !!(match.players[seat] && match.players[seat].points >= 26);
    if (out) {
      if (queens && hasBid(bids, "wedding")) return "wedding";
      if (level !== "easy" && hasBid(bids, "club-frock") && Bots.estimateWithTrump(hand, "c").total >= 3) return "club-frock";
      if (hasBid(bids, "pass")) return "pass";
      return cheapestBid(bids);
    }
    const bid = Bots.chooseBid(hand, bids, level);
    if (bids.indexOf(bid) !== -1) return bid;
    if (hasBid(bids, "pass")) return "pass";
    return cheapestBid(bids);
  }

  function isSigrist(level) {
    return level === "sigrist" || level === "sharp";
  }

  function cardStrength(card) {
    return E.strength(card, match.trump, match.leadSuit, match.partnerCall);
  }

  function pickMisere(seat, cards) {
    if (!match.trick.length) return cards[0].id;
    let best = -1;
    let bidderWinning = false;
    let bidderPlayed = false;
    match.trick.forEach(function (play) {
      const s = cardStrength(play.card);
      if (s > best) {
        best = s;
        bidderWinning = play.seat === match.bidder;
      }
      if (play.seat === match.bidder) bidderPlayed = true;
    });
    if (seat === match.bidder || (bidderPlayed && bidderWinning)) {
      for (let i = cards.length - 1; i >= 0; i--) {
        if (cardStrength(cards[i]) < best) return cards[i].id;
      }
      return cards[0].id;
    }
    return cards[0].id;
  }

  function rankedPlays(seat, legal) {
    const hand = match.hands[seat] || [];
    const cards = [];
    legal.forEach(function (id) {
      const found = hand.find(function (c) {
        return c.id === id;
      });
      if (found) cards.push(found);
    });
    cards.sort(function (a, b) {
      return E.strength(a, match.trump, match.leadSuit, match.partnerCall) - E.strength(b, match.trump, match.leadSuit, match.partnerCall);
    });
    return cards;
  }

  function onBidTeam(seat) {
    return seat === match.bidder || (match.partnerSeat != null && seat === match.partnerSeat);
  }

  function trickBest() {
    let best = -1;
    let seat = -1;
    (match.trick || []).forEach(function (play) {
      const s = cardStrength(play.card);
      if (s > best) {
        best = s;
        seat = play.seat;
      }
    });
    return { best: best, seat: seat };
  }

  function cheapestWinner(cards, best) {
    for (let i = 0; i < cards.length; i++) {
      if (cardStrength(cards[i]) > best) return cards[i].id;
    }
    return null;
  }

  function leadCard(cards, team, level) {
    if (!cards.length) return null;
    if (!team || cards.length === 1) return cards[0].id;
    const top = cards[cards.length - 1];
    const under = cards[cards.length - 2];
    const boss = cardStrength(top) >= 998;
    if (boss && (isSigrist(level) || cardStrength(top) - cardStrength(under) > 20)) return under.id;
    return top.id;
  }

  function pickPlay(seat, legal, level) {
    const must = calledId(seat, legal);
    if (must) return must;
    if (!legal || !legal.length) return null;
    if (match.contract === "updibuck") return Bots.chooseUpdibuck(E, match, seat, level, Math.random, updiBudget());
    return Bots.choosePlay(match, seat, legal, level, E.strength);
  }

  function updiBudget() {
    return tableIsBots() ? 180 : 8500;
  }

  function publishExtras() {
    if (!match.settings) match.settings = { faceUp: false, randomDealer: true, showCode: true };
    view.settings = match.settings;
    view.faceUp = !!match.settings.faceUp || !!match.autopilot;
    view.autopilot = !!match.autopilot;
    view.rebuke = match.rebuke || null;
    view.taunt = match.taunt || null;
    view.locks = match.locks || {};
    view.hostPid = pid;
    if (view.faceUp || match.reveal) {
      view.reveal = true;
      view.hands = match.hands;
    }
  }

  function sourNotes() {
    if (!soundOn || !ensureAudio()) return;
    const now = audioCtx.currentTime + 0.02;
    brass(415, now, 0.28, 0.07);
    brass(466, now + 0.08, 0.32, 0.06);
  }

  function describeTry(action) {
    if (!action) return "do that";
    if (action.type === "bid") {
      const info = E.BID_INFO[action.bid];
      return "bid " + (info ? info.label : "that");
    }
    if (action.type === "play") {
      const card = E.card ? E.card(action.cardId) : { id: action.cardId, rank: action.cardId[0], suit: action.cardId[1] };
      return "play the " + E.label(card);
    }
    if (action.type === "trump") return "name " + (E.SUIT_NAME[action.suit] || "that suit");
    if (action.type === "call") return "call that partner";
    return "do that";
  }

  function laughPower(action) {
    if (!action) return 0.5;
    if (action.type === "play") {
      const lead = match.trick && match.trick[0];
      const queen = lead && (lead.card.id === "qc" || lead.card.id === "qs") && match.trick.length === 1;
      return queen ? 0.32 : 0.92;
    }
    if (action.type === "bid") {
      const cur = match.contract;
      const rank = E.BID_INFO[action.bid]
        ? { pass: 0, frock: 2, nolo: 3, "club-frock": 4, wedding: 5, solo: 6, updibuck: 7, grando: 8, "solo-du": 9, "grando-du": 10 }[action.bid]
        : 0;
      const current = cur
        ? { pass: 0, frock: 2, nolo: 3, "club-frock": 4, wedding: 5, solo: 6, updibuck: 7, grando: 8, "solo-du": 9, "grando-du": 10 }[cur] || 0
        : 0;
      if (action.bid === "nolo" && (cur === "club-frock" || cur === "frock")) return 0.28;
      if ((action.bid === "frock" || action.bid === "pass" || action.bid === "nolo") && current >= 5) return 0.95;
      return Math.max(0.3, Math.min(1, 0.34 + Math.max(0, current - rank) * 0.12));
    }
    return 0.45;
  }

  function sigristSeats(except) {
    const seats = [];
    match.players.forEach(function (p, i) {
      if (i !== except && p.bot && isSigrist(p.level)) seats.push(i);
    });
    return seats;
  }

  function showTaunt(seats, kind, power, text) {
    match.taunt = { seats: seats, kind: kind, power: power, text: text, at: Date.now() };
    if (tauntTimer) clearTimeout(tauntTimer);
    tauntTimer = setTimeout(function () {
      tauntTimer = null;
      if (match) match.taunt = null;
      if (view) view.taunt = null;
      if (view) paint();
    }, 900);
  }

  function chuckle(exceptSeat, power) {
    const seats = sigristSeats(exceptSeat);
    if (!seats.length || Math.random() > 0.34) return;
    const text = power > 0.72 ? "Ha Ha Ha" : power > 0.4 ? "Ha Ha" : "Ha";
    showTaunt(seats, "laugh", power, text);
  }

  function maybeMad(seat, power) {
    if (power < 0.22 || Math.random() > power * 0.45) return;
    const seats = sigristSeats(seat);
    if (!seats.length) return;
    showTaunt(seats, "mad", power, power > 0.7 ? "Hmph!" : "Hmph");
  }

  function debugOn() {
    return !!(isHost && match && match.settings && match.settings.debug);
  }

  function noteDebug(entry) {
    if (!debugOn()) return;
    debugLog.push(entry);
  }

  function handIds(seat) {
    return ((match && match.hands && match.hands[seat]) || []).map(function (c) {
      return c.id;
    });
  }

  function debugHistory() {
    return {
      players: (match.players || []).map(function (p, seat) {
        return { seat: seat, name: p.name, bot: !!p.bot, level: p.level || null, points: p.points };
      }),
      playerCount: (match.players || []).length,
      botCount: (match.players || []).filter(function (p) {
        return p.bot;
      }).length,
      deal: match.deal || 0,
      contract: match.contract,
      trump: match.trump,
      events: debugLog.slice(),
      log: (match.log || []).slice(),
    };
  }

  function readDebugFolder() {
    try {
      return JSON.parse(localStorage.getItem("solo-debug-folder") || "[]") || [];
    } catch (err) {
      return [];
    }
  }

  function writeDebugFolder(rows) {
    localStorage.setItem("solo-debug-folder", JSON.stringify(rows));
  }

  function saveDebugRow(row) {
    const rows = readDebugFolder();
    rows.push(row);
    writeDebugFolder(rows);
  }

  function flagButton() {
    if (!debugOn()) return "";
    return '<button type="button" class="solo-btn solo-flag" id="solo-flag">Flag</button>';
  }

  function currentFlags() {
    return readDebugFolder().filter(function (row) {
      return row && row.kind === "report";
    });
  }

  function flagListHtml() {
    const reports = currentFlags();
    if (!reports.length) return '<p class="solo-debug-empty">No flags yet.</p>';
    return (
      '<ol class="solo-debug-list">' +
      reports
        .map(function (row) {
          return "<li>" + esc(row.report || "(no description)") + "</li>";
        })
        .join("") +
      "</ol>"
    );
  }

  function beginFlag() {
    const id = "dbg-" + Date.now();
    const history = debugHistory();
    history.id = id;
    saveDebugRow({ kind: "history", id: id, history: history });
    debugFlagId = id;
  }

  function debugDialog() {
    if (!debugOpen) return "";
    const reports = currentFlags();
    return (
      '<div class="solo-debug" id="solo-debug"><div class="solo-debug-card">' +
      '<button type="button" class="solo-debug-close" id="solo-debug-close" aria-label="Close">X</button>' +
      "<p>What went wrong?</p>" +
      '<textarea id="solo-debug-text" maxlength="2000" placeholder="Describe the issue">' +
      esc(debugDraft) +
      "</textarea>" +
      '<p class="solo-debug-status" id="solo-debug-status">' +
      esc(debugStatus) +
      "</p>" +
      '<div class="solo-debug-actions"><button type="button" class="solo-btn solo-btn-solid" id="solo-debug-submit">Submit</button></div>' +
      "<p>Current flags</p>" +
      flagListHtml() +
      '<div class="solo-debug-actions">' +
      '<button type="button" class="solo-btn" id="solo-debug-copy"' +
      (reports.length && !debugSending ? "" : " disabled") +
      ">Copy flags</button>" +
      '<button type="button" class="solo-btn solo-btn-solid" id="solo-debug-send"' +
      (reports.length && !debugSending ? "" : " disabled") +
      ">Send to Cooper</button></div>" +
      (flagMailHold()
        ? '<div class="solo-debug-actions"><button type="button" class="solo-btn" id="solo-debug-retry"' +
          (reports.length && !debugSending ? "" : " disabled") +
          ">Retry automatic send</button></div>"
        : "") +
      "</div></div>"
    );
  }

  function bindDebug() {
    const flag = root.querySelector("#solo-flag");
    if (flag)
      flag.onclick = function () {
        beginFlag();
        debugDraft = "";
        debugStatus = "";
        debugOpen = true;
        paint();
      };
    const close = root.querySelector("#solo-debug-close");
    if (close)
      close.onclick = function () {
        const box = root.querySelector("#solo-debug-text");
        debugDraft = box ? box.value : debugDraft;
        debugOpen = false;
        paint();
      };
    const box = root.querySelector("#solo-debug-text");
    if (box)
      box.oninput = function () {
        debugDraft = box.value;
      };
    const submit = root.querySelector("#solo-debug-submit");
    if (submit)
      submit.onclick = function () {
        const field = root.querySelector("#solo-debug-text");
        const text = field ? field.value.trim() : "";
        if (!debugFlagId) beginFlag();
        saveDebugRow({ kind: "report", id: debugFlagId, report: text, historyId: debugFlagId });
        debugDraft = "";
        debugStatus = "Flag added.";
        beginFlag();
        paint();
      };
    const copy = root.querySelector("#solo-debug-copy");
    if (copy)
      copy.onclick = function () {
        const field = root.querySelector("#solo-debug-text");
        debugDraft = field ? field.value : debugDraft;
        const batch = flagBatchText();
        if (!batch) {
          debugStatus = "There are no flags to copy.";
          paint();
          return;
        }
        copyFlagText(batch).then(
          function () {
            debugStatus = "Flags copied.";
            paint();
          },
          function () {
            debugStatus = "The flags could not be copied.";
            paint();
          }
        );
      };
    const send = root.querySelector("#solo-debug-send");
    if (send)
      send.onclick = function () {
        sendCurrentFlags(false);
      };
    const retry = root.querySelector("#solo-debug-retry");
    if (retry)
      retry.onclick = function () {
        sendCurrentFlags(true);
      };
    window.soloDebugReports = readDebugFolder;
  }

  function flagHistory(id) {
    const rows = readDebugFolder();
    for (let i = rows.length - 1; i >= 0; i--) {
      if (rows[i] && rows[i].kind === "history" && rows[i].id === id) return rows[i].history || {};
    }
    return {};
  }

  function flagMailHold() {
    try {
      return sessionStorage.getItem("solo-flag-mail-hold") || "";
    } catch (err) {
      return "";
    }
  }

  function setFlagMailHold(value) {
    try {
      if (value) sessionStorage.setItem("solo-flag-mail-hold", value);
      else sessionStorage.removeItem("solo-flag-mail-hold");
    } catch (err) {}
  }

  function flagBatchText() {
    const reports = currentFlags();
    if (!reports.length) return "";
    return reports
      .map(function (row, index) {
        const history = flagHistory(row.historyId || row.id);
        const log = (history.log || []).join("\n");
        return (
          "Flag " +
          (index + 1) +
          " (" +
          (row.id || "") +
          ")\n" +
          (row.report || "(no description)") +
          (log ? "\n\n" + log : "")
        );
      })
      .join("\n\n----\n\n");
  }

  function copyFlagText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.left = "-9999px";
      document.body.appendChild(area);
      area.select();
      try {
        if (document.execCommand("copy")) resolve();
        else reject(new Error("copy failed"));
      } catch (err) {
        reject(err);
      }
      area.remove();
    });
  }

  function openFlagDraft(text) {
    const reports = currentFlags();
    const subject = "Solo flags (" + reports.length + ")";
    const limit = 1600;
    const body =
      text.length > limit ? text.slice(0, limit) + "\n\n[The full flags were copied to the clipboard.]" : text;
    const link = document.createElement("a");
    link.href =
      "mailto:csigrist@umass.edu?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  function handOffFlags(reason) {
    const text = flagBatchText();
    return copyFlagText(text).then(
      function () {
        openFlagDraft(text);
        debugStatus = reason + " The flags were copied, and an email draft to Cooper is open. They stay in this list until you send that draft or an automatic send works.";
        paint();
      },
      function () {
        openFlagDraft(text);
        debugStatus = reason + " An email draft to Cooper is open. The flags are still in this list.";
        paint();
      }
    );
  }

  function sendCurrentFlags(forceAuto) {
    const field = root.querySelector("#solo-debug-text");
    debugDraft = field ? field.value : debugDraft;
    if (!currentFlags().length) {
      debugStatus = "There are no flags to send.";
      paint();
      return;
    }
    if (debugSending) return;
    if (!forceAuto && flagMailHold() === "activation") {
      handOffFlags(
        "FormSubmit is still waiting for the activation link in csigrist@umass.edu, including junk and quarantine."
      );
      return;
    }
    debugSending = true;
    debugStatus = "Sending…";
    paint();
    sendFlagBatch().then(
      function () {
        debugSending = false;
        setFlagMailHold("");
        writeDebugFolder([]);
        debugStatus = "Sent to Cooper.";
        paint();
      },
      function (err) {
        debugSending = false;
        const message = (err && err.message) || "The automatic email did not send.";
        if (/needs Activation/i.test(message)) setFlagMailHold("activation");
        handOffFlags(message);
      }
    );
  }

  function sendFlagBatch() {
    const reports = currentFlags();
    const body = new FormData();
    body.append("_subject", "Solo flags (" + reports.length + ")");
    body.append("_captcha", "false");
    body.append("_template", "box");
    body.append("_url", location.href);
    body.append("report", flagBatchText() || "(no flags)");
    body.append("count", String(reports.length));
    const send = fetch("https://formsubmit.co/ajax/csigrist@umass.edu", {
      method: "POST",
      headers: { Accept: "application/json" },
      body: body,
    }).then(function (res) {
      return res.json().then(function (payload) {
        const ok = payload && (payload.success === true || payload.success === "true");
        if (!res.ok || !ok) throw new Error((payload && payload.message) || "send failed");
        return payload;
      });
    });
    const timeout = new Promise(function (_, reject) {
      setTimeout(function () {
        reject(new Error("send timed out"));
      }, 15000);
    });
    return Promise.race([send, timeout]);
  }

  function recordAction(action) {
    if (!action || !debugOn()) return;
    if (action.type === "bid") noteDebug({ kind: "bid", seat: action.seat, bid: action.bid, hand: handIds(action.seat) });
    if (action.type === "play") {
      debugPlayN += 1;
      noteDebug({ kind: "play", order: debugPlayN, seat: action.seat, card: action.cardId });
    }
    if (action.type === "trump") noteDebug({ kind: "trump", seat: action.seat, suit: action.suit });
    if (action.type === "call") noteDebug({ kind: "call", seat: action.seat, call: action.call });
  }

  function punish(seat, action) {
    noteDebug({ kind: "misplay", seat: seat, action: action, hand: handIds(seat) });
    const player = match.players[seat];
    const name = player ? player.name : "Someone";
    match.rebuke = { seat: seat, text: name + " tried to " + describeTry(action) };
    if (!match.locks) match.locks = {};
    if (!match.locks[seat]) match.locks[seat] = { bids: [], cards: [] };
    if (action && action.type === "bid" && action.bid && match.locks[seat].bids.indexOf(action.bid) === -1) match.locks[seat].bids.push(action.bid);
    if (action && action.type === "play" && action.cardId && match.locks[seat].cards.indexOf(action.cardId) === -1)
      match.locks[seat].cards.push(action.cardId);
    chuckle(seat, laughPower(action));
    sourNotes();
  }

  function clearSeatFlags(seat) {
    if (match.locks) delete match.locks[seat];
    if (match.rebuke && match.rebuke.seat === seat) match.rebuke = null;
  }

  function blunderPower(seat, cardId) {
    if (!match || match.phase !== "play" || !cardId) return 0;
    const legal = E.legalPlays(match, seat);
    if (legal.indexOf(cardId) === -1) return 0;
    if (match.contract === "updibuck" && !(Bots.cachedUpdibuck && Bots.cachedUpdibuck(match))) return 0;
    const ideal = pickPlay(seat, legal, "sigrist");
    if (ideal === cardId) return 0;
    const cards = rankedPlays(seat, legal);
    const played = cards.find(function (c) {
      return c.id === cardId;
    });
    const best = cards.find(function (c) {
      return c.id === ideal;
    });
    if (!played || !best) return 0.2;
    const playedStrength = cardStrength(played);
    const bestStrength = cardStrength(best);
    let winning = -1;
    (match.trick || []).forEach(function (play) {
      const s = cardStrength(play.card);
      if (s > winning) winning = s;
    });
    const zero = match.contract === "nolo" || match.contract === "updibuck";
    if (zero && seat === match.bidder && winning >= 0 && playedStrength > winning && bestStrength < winning) return 0.88;
    if (!zero && (seat === match.bidder || seat === match.partnerSeat) && bestStrength > winning && playedStrength <= winning) return 0.74;
    if (winning >= 0 && playedStrength > winning && bestStrength > winning && playedStrength > bestStrength + 2) return 0.36;
    return 0.18;
  }

  function easySlip(seat, level) {
    if (level !== "easy") return null;
    if (match.easyLeft == null) match.easyLeft = 1 + Math.floor(Math.random() * 3);
    if (match.easyLeft <= 0 || Math.random() > 0.022) return null;
    let slip = null;
    if (match.phase === "bid") {
      const legal = E.legalBids(match, seat);
      const bad = ALL_BIDS.filter(function (id) {
        return legal.indexOf(id) === -1;
      });
      if (bad.length) slip = { seat: seat, type: "bid", bid: bad[Math.floor(Math.random() * bad.length)] };
    } else if (match.phase === "play") {
      const legal = E.legalPlays(match, seat);
      const bad = (match.hands[seat] || []).filter(function (c) {
        return legal.indexOf(c.id) === -1;
      });
      if (bad.length) {
        const card = bad[Math.floor(Math.random() * bad.length)];
        slip = { seat: seat, type: "play", cardId: card.id };
      }
    }
    if (!slip) return null;
    match.easyLeft -= 1;
    return slip;
  }

  function runAutomatic() {
    if (!isHost || !match) return;
    if (match.phase === "collect") {
      E.act(match, { seat: 0, type: "collect" });
      return broadcast();
    }
    if (match.phase === "scored") {
      const seat = match.players.findIndex(function (p) {
        return p.pid === pid;
      });
      E.act(match, { seat: seat < 0 ? 0 : seat, type: "deal" });
      return broadcast();
    }
    const seat = match.turn;
    const actor = match.players[seat];
    if (!actor || (!actor.bot && !actor.away)) return;
    if (match.phase === "play" && match.contract === "updibuck" && updiBusy) return;
    const level = actor.level || "fair";
    const slip = easySlip(seat, level);
    if (slip) {
      const slipped = E.act(match, slip);
      if (slipped) {
        punish(seat, slip);
        broadcast();
        botTimer = setTimeout(runAutomatic, 1100);
        return;
      }
    }
    let action = null;
    if (match.phase === "bid") {
      action = { seat: seat, type: "bid", bid: pickBid(seat, E.legalBids(match, seat), level) };
    } else if (match.phase === "are-they") action = { seat: seat, type: "yes", yes: level !== "easy" };
    else if (match.phase === "frock-nolo") action = { seat: seat, type: "choice", choice: level === "easy" ? "nolo" : "clubs" };
    else if (match.phase === "trump") action = { seat: seat, type: "trump", suit: pickTrump(seat, level) || "c" };
    else if (match.phase === "call") {
      const calls = E.legalCalls(match) || [];
      const call = Bots.chooseCall(calls, match.hands[seat] || []) || calls[0];
      if (call && call.unknown) call.cardId = (match.hands[seat] || [])[0].id;
      action = { seat: seat, type: "call", call: call };
    } else if (match.phase === "play") {
      const legal = E.legalPlays(match, seat);
      if (match.contract === "updibuck") {
        updiBusy = true;
        const searchId = ++updiSearch;
        const thinkSeat = seat;
        const thinkLevel = level;
        Bots.chooseUpdibuckAsync(
          E,
          match,
          thinkSeat,
          thinkLevel,
          Math.random,
          updiBudget(),
          function (cardId) {
            if (searchId !== updiSearch) return;
            updiBusy = false;
            if (!match || match.phase !== "play" || match.turn !== thinkSeat) return;
            const planned = { seat: thinkSeat, type: "play", cardId: cardId };
            const power = blunderPower(thinkSeat, cardId);
            const err = E.act(match, planned);
            if (err) return note(err);
            recordAction(planned);
            clearSeatFlags(thinkSeat);
            if (power) maybeMad(thinkSeat, power);
            broadcast();
          },
          function () {
            return searchId === updiSearch;
          }
        );
        return;
      }
      const cardId = pickPlay(seat, legal, level);
      action = { seat: seat, type: "play", cardId: cardId };
    } else if (match.phase === "go-through") {
      const left = Bots.bestTrumpEstimate(match.hands[seat] || []).total;
      action = { seat: seat, type: "go", go: isSigrist(level) && left >= 3 };
    }
    if (!action) return;
    const power = action.type === "play" ? blunderPower(seat, action.cardId) : 0;
    const err = E.act(match, action);
    if (err) return note(err);
    recordAction(action);
    clearSeatFlags(seat);
    if (power) maybeMad(seat, power);
    broadcast();
  }

  function submit(action) {
    if (isHost) {
      const power = action.type === "play" ? blunderPower(action.seat, action.cardId) : 0;
      const err = E.act(match, action);
      if (err) {
        punish(action.seat, action);
        broadcast();
        return;
      }
      recordAction(action);
      clearSeatFlags(action.seat);
      if (power) maybeMad(action.seat, power);
      pendingCall = null;
      broadcast();
    } else {
      send({ kind: "act", action: action });
      pendingCall = null;
    }
  }

  function note(text) {
    const el = root.querySelector(".solo-status");
    if (el) el.textContent = text;
  }

  function syncFill() {
    document.body.classList.toggle("solo-fill", !!wantFill);
    document.body.classList.toggle("solo-nonny", !!nonny);
  }

  function homeLink() {
    const href = root.getAttribute("data-home") || "/games/";
    return '<a class="solo-home" href="' + esc(href) + '">Home</a>';
  }

  function codeVisible() {
    if (!code) return false;
    if (isHost) return true;
    if (view && view.settings && view.settings.showCode === false) return false;
    return true;
  }

  function bidLabel(id) {
    const info = E.BID_INFO[id];
    if (!info) return id;
    if (id === "pass") return "Pass";
    return info.label + " (" + String(info.points).replace(/\s+/g, "") + ")";
  }

  function speakerButton() {
    const waves = soundOn
      ? '<path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M15.6 9.1a3.5 3.5 0 010 5.8M18 6.8a6.2 6.2 0 010 10.4"/>'
      : '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M16 8.2l6 7.6M22 8.2l-6 7.6"/>';
    return (
      '<button type="button" class="solo-speaker' +
      (soundOn ? "" : " is-off") +
      '" id="solo-sound" aria-label="' +
      (soundOn ? "Sound on" : "Sound off") +
      '" aria-pressed="' +
      (soundOn ? "true" : "false") +
      '"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M3.5 9.2v5.6h3.4L12 19.2V4.8L6.9 9.2H3.5z"/>' +
      waves +
      "</svg></button>"
    );
  }

  function switchHtml(id, checked, text) {
    return (
      '<label class="solo-switch"><input id="' +
      id +
      '" type="checkbox"' +
      (checked ? " checked" : "") +
      '><span class="solo-switch-ui" aria-hidden="true"></span><span>' +
      text +
      "</span></label>"
    );
  }

  function sliderHtml(id, label, value, mixId) {
    return (
      '<label class="solo-mix"><span>' +
      esc(label) +
      '</span><input class="solo-slider" id="' +
      id +
      '"' +
      (mixId ? ' data-mix="' + mixId + '"' : "") +
      ' type="range" min="0" max="100" value="' +
      value +
      '" style="--pct:' +
      value +
      '%"></label>'
    );
  }

  function musicRow(row) {
    const id = row[0];
    const mode = modes[id] || "steady";
    return (
      '<div class="solo-mix-row"><span class="solo-mix-name">' +
      esc(row[1]) +
      '</span><div class="solo-mode"><button type="button" class="solo-mode-btn" data-mode="' +
      id +
      '" data-dir="-1" aria-label="Previous ' +
      esc(row[1]) +
      ' mode">‹</button><span class="solo-mode-name" data-mode-name="' +
      id +
      '">' +
      esc(MODE_LABEL[mode] || "Steady") +
      '</span><button type="button" class="solo-mode-btn" data-mode="' +
      id +
      '" data-dir="1" aria-label="Next ' +
      esc(row[1]) +
      ' mode">›</button></div>' +
      sliderHtml("solo-mix-" + id, "", mix[id], id).replace("<span></span>", "") +
      "</div>"
    );
  }

  function musicButton() {
    if (nonny) return "";
    return (
      '<div class="solo-menu solo-music-menu"><button type="button" class="solo-speaker" id="solo-music" aria-label="Music mix" aria-expanded="' +
      (musicOpen ? "true" : "false") +
      '"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M9 17.8a2.4 2.4 0 1 1-1.7-2.3V6.4l11-2v9.2a2.4 2.4 0 1 1-1.7-2.3V6.7L9 8.1v9.7z"/></svg></button><div class="solo-options-panel solo-music-panel" id="solo-music-panel"' +
      (musicOpen ? "" : " hidden") +
      ">" +
      MIX_ROWS.map(musicRow).join("") +
      "</div></div>"
    );
  }

  function optionsBlock() {
    return (
      '<div class="solo-menu"><button type="button" class="solo-btn" id="solo-options">Options</button>' +
      '<div class="solo-options-panel" id="solo-options-panel"' +
      (optionsOpen ? "" : " hidden") +
      ">" +
      (isHost
        ? '<label class="solo-field">Bot speed<select class="solo-select" id="solo-speed">' +
          ["fast", "normal", "slow"]
            .map(function (id) {
              const name = id === "fast" ? "Fast" : id === "slow" ? "Slow" : "Normal";
              return '<option value="' + id + '"' + (botSpeed === id ? " selected" : "") + ">" + name + "</option>";
            })
            .join("") +
          "</select></label>"
        : "") +
      sliderHtml("solo-jazz", "Music volume", jazzVolume, "") +
      switchHtml("solo-nonny", nonny, "Nonny mode") +
      switchHtml("solo-assist", assist, "Assist mode") +
      switchHtml("solo-autosort", autosort, "Autosort") +
      (codeVisible()
        ? '<p class="solo-tablecode">Table <b>' +
          esc(code.toUpperCase()) +
          '</b></p><button type="button" class="solo-btn" id="solo-copy">Copy invite</button>'
        : "") +
      "</div></div>"
    );
  }

  function hashStr(s) {
    let h = 2166136261;
    const str = String(s || "hand");
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function fanMetrics(key) {
    const h = hashStr(String(key || "hand"));
    const shapes = [
      { spread: 4.2, arch: 0.4, bow: 1.15, lean: -0.6, lap: 30, origin: "50% 140%" },
      { spread: 16, arch: 1.6, bow: 1.25, lean: 1.2, lap: 6, origin: "50% 108%" },
      { spread: 9, arch: 8.5, bow: 1.85, lean: 0.2, lap: 16, origin: "46% 130%" },
      { spread: 7, arch: -6.5, bow: 1.55, lean: 0, lap: 18, origin: "54% 90%" },
      { spread: 12, arch: 3.2, bow: 1.05, lean: 7, lap: 12, origin: "30% 125%" },
      { spread: 8, arch: 4.8, bow: 1.4, lean: -7, lap: 22, origin: "72% 118%" },
      { spread: 5.5, arch: 2.2, bow: 0.72, lean: 2.4, lap: 10, origin: "50% 160%" },
    ];
    return shapes[h % shapes.length];
  }

  function fanPose(key, i, total, close) {
    const shape = fanMetrics(key);
    const mid = (total - 1) / 2;
    const t = mid ? (i - mid) / mid : 0;
    const wob = hashStr(String(key) + ":" + i);
    if (close) {
      const spread = Math.min(6.2, Math.max(3.2, shape.spread * 0.5));
      const lean = Math.max(-1.2, Math.min(1.2, shape.lean * 0.3));
      const arch = Math.max(-1.6, Math.min(2, shape.arch * 0.28));
      const edge = Math.pow(Math.abs(t), 1.4);
      return {
        rot: t * spread + lean + ((wob % 5) - 2) * 0.18,
        y: edge * arch + ((wob >>> 4) % 3) - 1,
        lap: 26 + (shape.lap % 7),
        origin: "50% 132%",
      };
    }
    const edge = Math.pow(Math.abs(t), shape.bow);
    return {
      rot: t * shape.spread + shape.lean + ((wob % 11) - 5) * 0.55,
      y: edge * shape.arch + ((wob >>> 4) % 7) - 3,
      lap: shape.lap,
      origin: shape.origin,
    };
  }

  function fanSlot(i, total, inner, key) {
    const pose = fanPose(key || "me", i, total, true);
    return (
      '<div class="solo-fan-slot" style="--fan-lap:' +
      pose.lap +
      ";--fan-origin:" +
      pose.origin +
      ";transform:translateY(" +
      pose.y.toFixed(1) +
      "px) rotate(" +
      pose.rot.toFixed(1) +
      "deg);z-index:" +
      (i + 1) +
      '">' +
      inner +
      "</div>"
    );
  }

  function cardButton(c, state) {
    const locked = state === "lock";
    const playable = state === "play";
    return (
      '<button type="button" class="solo-card' +
      (playable ? " solo-card-playable" : "") +
      (locked ? " solo-card-locked" : "") +
      '" data-card="' +
      esc(c.id) +
      '"' +
      (locked ? " disabled" : "") +
      ' aria-label="' +
      esc(E.label(c)) +
      '">' +
      cardSvg(c) +
      "</button>"
    );
  }

  function sorted(hand) {
    const trump = view && view.trump;
    const call = view && view.partnerCall;
    return hand.slice().sort(function (a, b) {
      const order = { c: 1, s: 2, h: 3, d: 4 };
      const sa = E.effectiveSuit(a, trump);
      const sb = E.effectiveSuit(b, trump);
      const ka = trump && sa === trump ? 0 : order[sa] || 5;
      const kb = trump && sb === trump ? 0 : order[sb] || 5;
      if (ka !== kb) return ka - kb;
      return E.strength(b, trump, sb, call) - E.strength(a, trump, sa, call);
    });
  }

  function printedSort(hand) {
    const order = { c: 1, s: 2, h: 3, d: 4 };
    const rank = { a: 8, k: 7, q: 6, j: 5, t: 4, "9": 3, "8": 2, "7": 1 };
    return hand.slice().sort(function (a, b) {
      const ka = order[a.suit] || 5;
      const kb = order[b.suit] || 5;
      if (ka !== kb) return ka - kb;
      return (rank[b.rank] || 0) - (rank[a.rank] || 0);
    });
  }

  function arrangeHand(hand) {
    if (!hand || !hand.length) {
      handOrder = [];
      return [];
    }
    if (autosort) return sorted(hand);
    const deal = view ? view.deal : 0;
    if (handDeal !== deal) {
      handDeal = deal;
      handOrder = [];
    }
    const byId = {};
    hand.forEach(function (c) {
      byId[c.id] = c;
    });
    const kept = [];
    handOrder.forEach(function (id) {
      if (byId[id]) {
        kept.push(byId[id]);
        delete byId[id];
      }
    });
    const fresh = [];
    hand.forEach(function (c) {
      if (byId[c.id]) fresh.push(c);
    });
    if (!kept.length) {
      const ordered = printedSort(hand);
      handOrder = ordered.map(function (c) {
        return c.id;
      });
      return ordered;
    }
    fresh.forEach(function (c) {
      kept.push(c);
    });
    handOrder = kept.map(function (c) {
      return c.id;
    });
    return kept;
  }

  function reorderHand(fromId, beforeId) {
    if (autosort || !fromId || fromId === beforeId) return;
    const next = handOrder.filter(function (id) {
      return id !== fromId;
    });
    const at = next.indexOf(beforeId);
    if (at < 0) next.push(fromId);
    else next.splice(at, 0, fromId);
    handOrder = next;
    paint();
  }

  function titleHtml() {
    return (
      '<h1 class="solo-title" aria-label="Solo"><span>S</span><span>o</span><span>l</span><span>o</span></h1>' +
      '<div class="solo-title-suits" aria-hidden="true"><span class="solo-suit-s">♠</span><span class="solo-suit-h">♥</span><span class="solo-suit-c">♣</span><span class="solo-suit-d">♦</span></div>'
    );
  }

  function paintGate(error) {
    view = null;
    syncFill();
    const preset = normalizeCode(new URLSearchParams(location.search).get("table") || "").toUpperCase();
    if (!gateCode) gateCode = preset || suggestCode();
    const picking =
      '<div class="solo-forms" id="solo-picks"><button type="button" class="solo-pick solo-pick-host" id="solo-pick-host">Host</button><button type="button" class="solo-pick solo-pick-join" id="solo-pick-join">Join</button></div>';
    const hosting =
      '<form class="solo-panel" id="solo-host"><div class="solo-panel-body"><h2>Host</h2><label for="solo-host-name">Your name</label><input id="solo-host-name" type="text" maxlength="18" required value="Cooper"><label for="solo-host-code">Table code</label><input id="solo-host-code" type="text" maxlength="16" required value="' +
      esc(gateCode) +
      '"><div class="solo-form-actions"><button class="solo-btn solo-btn-solid" type="submit">Open the table</button><button type="button" class="solo-btn" id="solo-gate-back">Back</button></div></div></form>';
    const joining =
      '<form class="solo-panel" id="solo-join"><div class="solo-panel-body"><h2>Join</h2><label for="solo-join-name">Your name</label><input id="solo-join-name" type="text" maxlength="18" required><label for="solo-join-code">Code</label><input id="solo-join-code" type="text" maxlength="16" required value="' +
      esc(preset || gateCode) +
      '"><div class="solo-form-actions"><button class="solo-btn solo-btn-solid" type="submit">Sit down</button><button type="button" class="solo-btn" id="solo-gate-back">Back</button></div></div></form>';
    root.innerHTML =
      '<div class="solo-gate">' +
      homeLink() +
      '<div class="solo-screen-tools">' +
      speakerButton() +
      musicButton() +
      "</div>" +
      '<div class="solo-gate-stage">' +
      titleHtml() +
      '<div class="solo-gate-card' +
      (gatePick ? " is-form" : "") +
      '">' +
      (error ? '<p class="solo-status">' + esc(error) + "</p>" : '<p class="solo-status"></p>') +
      (gatePick === "host" ? hosting : gatePick === "join" ? joining : picking) +
      (wantFill ? "" : '<button type="button" class="solo-btn" id="solo-fill">Fill page</button>') +
      "</div></div></div>";
    const sound = root.querySelector("#solo-sound");
    if (sound) sound.onclick = toggleSound;
    bindMusic();
    const pickHost = root.querySelector("#solo-pick-host");
    const pickJoin = root.querySelector("#solo-pick-join");
    if (pickHost)
      pickHost.onclick = function () {
        chooseGate("host");
      };
    if (pickJoin)
      pickJoin.onclick = function () {
        chooseGate("join");
      };
    const back = root.querySelector("#solo-gate-back");
    if (back)
      back.onclick = function () {
        retreatGate();
      };
    const hostForm = root.querySelector("#solo-host");
    if (hostForm)
      hostForm.onsubmit = function (ev) {
        ev.preventDefault();
        const name = root.querySelector("#solo-host-name").value.trim();
        const next = normalizeCode(root.querySelector("#solo-host-code").value);
        if (!name || next.length < 3) return note("Use a name and a code of at least 3 letters.");
        openTable(name, next, true);
      };
    const joinForm = root.querySelector("#solo-join");
    if (joinForm)
      joinForm.onsubmit = function (ev) {
        ev.preventDefault();
        const name = root.querySelector("#solo-join-name").value.trim();
        const next = normalizeCode(root.querySelector("#solo-join-code").value);
        if (!name || next.length < 3) return note("Use a name and the table code.");
        openTable(name, next, false);
      };
    const fill = root.querySelector("#solo-fill");
    if (fill)
      fill.onclick = function () {
        wantFill = true;
        paintGate();
      };
  }

  function motionOk() {
    return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function morphEase() {
    return "cubic-bezier(.16, 1, .3, 1)";
  }

  function chooseGate(which) {
    const btn = root.querySelector(which === "host" ? "#solo-pick-host" : "#solo-pick-join");
    const other = root.querySelector(which === "host" ? "#solo-pick-join" : "#solo-pick-host");
    if (!btn || !motionOk()) {
      gatePick = which;
      paintGate();
      return;
    }
    const from = btn.getBoundingClientRect();
    const tone = which === "join" ? "#ff4d8d" : "#ffe14a";
    if (other) {
      other.animate(
        [
          { opacity: 1, transform: "translateX(0) scale(1)" },
          { opacity: 0, transform: (which === "host" ? "translateX(36px)" : "translateX(-36px)") + " scale(.94)" },
        ],
        { duration: 240, easing: morphEase(), fill: "forwards" }
      );
    }
    setTimeout(function () {
      gatePick = which;
      paintGate();
      const form = root.querySelector(".solo-panel");
      if (form) morphOpen(form, from, tone);
    }, 200);
  }

  function morphOpen(form, from, tone) {
    form.style.visibility = "hidden";
    const to = form.getBoundingClientRect();
    form.style.visibility = "";
    const dx = from.left - to.left;
    const dy = from.top - to.top;
    const sx = from.width / Math.max(1, to.width);
    const sy = from.height / Math.max(1, to.height);
    form.style.transformOrigin = "top left";
    const slide = form.animate(
      [
        { transform: "translate(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px) scale(" + sx.toFixed(3) + "," + sy.toFixed(3) + ")", backgroundColor: tone },
        { transform: "translate(0,0) scale(1,1)", backgroundColor: "#241454" },
      ],
      { duration: 520, easing: morphEase(), fill: "both" }
    );
    slide.onfinish = function () {
      form.style.transformOrigin = "";
      slide.cancel();
    };
    const body = form.querySelector(".solo-panel-body");
    if (!body) return;
    body.style.opacity = "0";
    const fade = body.animate(
      [
        { opacity: 0, transform: "translateY(12px)" },
        { opacity: 0, transform: "translateY(8px)", offset: 0.42 },
        { opacity: 1, transform: "none" },
      ],
      { duration: 520, easing: morphEase(), fill: "both" }
    );
    fade.onfinish = function () {
      body.style.opacity = "";
      fade.cancel();
    };
  }

  function retreatGate() {
    const form = root.querySelector(".solo-panel");
    const which = gatePick;
    if (!form || !motionOk()) {
      gatePick = null;
      paintGate();
      return;
    }
    const from = form.getBoundingClientRect();
    const tone = which === "join" ? "#ff4d8d" : "#ffe14a";
    const ink = which === "join" ? "#fff" : "#140c24";
    gatePick = null;
    paintGate();
    const btn = root.querySelector(which === "join" ? "#solo-pick-join" : "#solo-pick-host");
    const other = root.querySelector(which === "join" ? "#solo-pick-host" : "#solo-pick-join");
    if (!btn) return;
    btn.style.visibility = "hidden";
    if (other) other.style.visibility = "hidden";
    const to = btn.getBoundingClientRect();
    btn.style.visibility = "";
    if (other) other.style.visibility = "";
    const dx = from.left - to.left;
    const dy = from.top - to.top;
    const sx = from.width / Math.max(1, to.width);
    const sy = from.height / Math.max(1, to.height);
    btn.style.transformOrigin = "top left";
    const slide = btn.animate(
      [
        { transform: "translate(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px) scale(" + sx.toFixed(3) + "," + sy.toFixed(3) + ")", backgroundColor: "#241454", color: "transparent" },
        { transform: "none", backgroundColor: tone, color: ink },
      ],
      { duration: 480, easing: morphEase(), fill: "both" }
    );
    slide.onfinish = function () {
      btn.style.transformOrigin = "";
      slide.cancel();
    };
    if (other) {
      other.animate(
        [
          { opacity: 0, transform: "translateY(10px) scale(.96)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 340, delay: 140, easing: morphEase(), fill: "backwards" }
      );
    }
  }

  function loadTableSettings() {
    let raw = null;
    try {
      raw = JSON.parse(localStorage.getItem("solo-table-settings") || "null");
    } catch (err) {
      raw = null;
    }
    const limit = raw && Number(raw.nameLimit);
    return {
      faceUp: !!(raw && raw.faceUp),
      randomDealer: !raw || !raw.dealerPicked || raw.randomDealer !== false,
      showCode: !raw || raw.showCode !== false,
      nameLimit: limit >= 4 && limit <= 24 ? Math.round(limit) : 15,
      debug: !!(raw && raw.debug),
    };
  }

  function saveTableSettings(settings) {
    localStorage.setItem(
      "solo-table-settings",
      JSON.stringify({
        faceUp: !!settings.faceUp,
        randomDealer: settings.randomDealer !== false,
        showCode: settings.showCode !== false,
        nameLimit: nameCap(settings),
        debug: !!settings.debug,
        dealerPicked: true,
      })
    );
  }

  function savedLoser() {
    try {
      return JSON.parse(localStorage.getItem("solo-last-loser") || "null");
    } catch (err) {
      return null;
    }
  }

  function noteLoser() {
    if (!match || match.phase !== "done" || match.loser == null || match.players.length < 3) return;
    const p = match.players[match.loser];
    if (!p) return;
    localStorage.setItem("solo-last-loser", JSON.stringify({ pid: p.pid || "", name: p.name, count: match.players.length }));
  }

  function loserSeat(players) {
    const loser = savedLoser();
    if (!loser || loser.count < 3) return -1;
    return players.findIndex(function (p) {
      return (loser.pid && p.pid === loser.pid) || p.name === loser.name;
    });
  }

  function applyDealerRule(players) {
    const seat = loserSeat(players);
    if (seat >= 0) {
      match.dealer = seat;
      match.settings.randomDealer = false;
    } else match.settings.randomDealer = true;
    saveTableSettings(match.settings);
  }

  function setDealer(index) {
    if (!isHost || !match || match.phase !== "lobby") return;
    if (!match.players[index]) return;
    match.dealer = index;
    if (!match.settings) match.settings = { faceUp: false, randomDealer: false, showCode: true };
    match.settings.randomDealer = false;
    saveTableSettings(match.settings);
    broadcast();
  }

  function onChat(msg) {
    if (!isHost || !match) return;
    const text = String(msg.text || "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 140);
    if (!text) return;
    const seat = match.players.findIndex(function (p) {
      return p.pid === msg.from;
    });
    const name = seat >= 0 ? match.players[seat].name : myName || "Guest";
    if (!match.chat) match.chat = [];
    match.chat.push({ name: name, text: text, at: (match.log || []).length });
    if (match.chat.length > 40) match.chat.shift();
    broadcast();
  }

  function postChat(text) {
    const clean = String(text || "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 140);
    if (!clean) return;
    if (isHost) onChat({ from: pid, text: clean });
    else send({ kind: "chat", text: clean });
  }

  function prefersNonny(name) {
    const n = String(name || "").trim().toLowerCase();
    return n === "nonny" || n === "n" || n === "mary les vogel";
  }

  function applyNameNonny(name) {
    if (localStorage.getItem("solo-nonny") != null) return;
    if (!prefersNonny(name)) return;
    nonny = true;
    try {
      localStorage.setItem("solo-nonny", "on");
    } catch (err) {}
  }

  function openTable(name, next, host) {
    applyNameNonny(name);
    myName = name.slice(0, 18);
    code = next;
    isHost = host;
    leftClean = false;
    watchSeat = -1;
    debugLog = [];
    debugPlayN = 0;
    debugOpen = false;
    wantFill = true;
    history.replaceState(null, "", location.pathname + "?table=" + code.toUpperCase());
    connectTransports();
    pokeJazz();
    if (isHost) {
      match = E.createMatch([myName]);
      match.players[0].pid = pid;
      match.settings = loadTableSettings();
      applyDealerRule(match.players);
      broadcast();
    } else {
      view = { phase: "lobby", players: [], log: ["Asking for a seat…"] };
      send({ kind: "hello", name: myName, pid: pid });
      clearInterval(helloTimer);
      helloTries = 0;
      helloTimer = setInterval(function () {
        helloTries += 1;
        if (mySeat >= 0 && (linkOpen() || helloTries > 8)) return clearInterval(helloTimer);
        send({ kind: "hello", name: myName, pid: pid });
      }, 1200);
      paint();
    }
  }

  function relayLabel() {
    if (relayOn) return "Anyone with the code can join from another computer.";
    return "Connecting the public relay… this browser can already seat players in another tab.";
  }

  function paint() {
    if (!view) return paintGate();
    syncFill();
    if (view.phase === "lobby") return paintLobby();
    paintTable();
  }

  function gearButton() {
    return '<button type="button" class="solo-btn solo-gear" id="solo-gear" aria-label="Lobby settings"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M9.7 3.6h4.6l.4 1.8 1.4.6 1.4-1.2 3 3-1.2 1.4.6 1.4 1.8.4v4.6l-1.8.4-.6 1.4 1.2 1.4-3 3-1.4-1.2-1.4.6-.4 1.8H9.7l-.4-1.8-1.4-.6-1.4 1.2-3-3 1.2-1.4-.6-1.4-1.8-.4V9.6l1.8-.4.6-1.4-1.2-1.4 3-3 1.4 1.2 1.4-.6.4-1.8zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"/></svg></button>';
  }

  function gearPanel() {
    const settings = (match && match.settings) || { faceUp: false, randomDealer: true, showCode: true };
    return (
      '<div class="solo-gear-panel" id="solo-gear-panel"' +
      (lobbyGear ? "" : " hidden") +
      ">" +
      switchHtml("set-face", settings.faceUp, "Cards face up") +
      switchHtml("set-dealer", settings.randomDealer, "Random dealer") +
      switchHtml("set-code", settings.showCode !== false, "Show code to all players") +
      switchHtml("set-debug", settings.debug, "Debug mode") +
      '<label class="solo-field">Name length<input class="solo-num" id="set-length" type="number" min="4" max="24" value="' +
      nameCap(settings) +
      '"></label></div>'
    );
  }

  function paintLobby() {
    const players = view.players || [];
    const mine = players.findIndex(function (p) {
      return p.pid === pid;
    });
    root.innerHTML =
      '<div class="solo-lobby">' +
      homeLink() +
      '<div class="solo-screen-tools">' +
      speakerButton() +
      musicButton() +
      optionsBlock() +
      flagButton() +
      (wantFill ? "" : '<button type="button" class="solo-btn" id="solo-fill">Fill page</button>') +
      '<button type="button" class="solo-btn" id="solo-leave">Leave</button></div>' +
      '<div class="solo-lobby-card">' +
      (showLobbyCode() ? '<p class="solo-lobby-code">Table <b>' + esc(code.toUpperCase()) + "</b></p>" : "") +
      (isHost ? gearButton() + gearPanel() : "") +
      '<ul class="solo-roster">' +
      players
        .map(function (p, i) {
          return rosterRow(p, i, mine);
        })
        .join("") +
      "</ul>" +
      (isHost
        ? '<div class="solo-lobby-actions"><button type="button" class="solo-btn solo-plus" id="solo-add-bot" aria-label="Add a practice player"' +
          (players.length >= 7 ? " disabled" : "") +
          '>+</button><button type="button" class="solo-btn solo-btn-solid" id="solo-start"' +
          (players.length >= 4 ? "" : " disabled") +
          ">Deal the first hand</button></div>"
        : '<p class="solo-note">Waiting for the host.</p>') +
      "</div></div>" +
      leaveDialog() +
      debugDialog();
    bindChrome();
    bindBotLevels();
    bindGear();
    bindDealerPicks();
    const add = root.querySelector("#solo-add-bot");
    const start = root.querySelector("#solo-start");
    if (add) add.onclick = addBot;
    if (start)
      start.onclick = function () {
        let seat = match.players.findIndex(function (p) {
          return p.pid === pid;
        });
        if (seat < 0) seat = 0;
        const err = E.act(match, { seat: seat, type: "deal" });
        if (err) return note(err);
        playCue("other");
        broadcast();
      };
  }

  function bindGear() {
    const gear = root.querySelector("#solo-gear");
    if (gear)
      gear.onclick = function () {
        lobbyGear = !lobbyGear;
        const panel = root.querySelector("#solo-gear-panel");
        if (panel) panel.hidden = !lobbyGear;
      };
    ["face", "dealer", "code", "length", "debug"].forEach(function (key) {
      const input = root.querySelector("#set-" + key);
      if (!input) return;
      input.onchange = function () {
        if (!match.settings) match.settings = { faceUp: false, randomDealer: true, showCode: true, nameLimit: 15 };
        if (key === "face") match.settings.faceUp = input.checked;
        if (key === "dealer") match.settings.randomDealer = input.checked;
        if (key === "code") match.settings.showCode = input.checked;
        if (key === "length") match.settings.nameLimit = nameCap({ nameLimit: input.value });
        if (key === "debug") match.settings.debug = input.checked;
        saveTableSettings(match.settings);
        broadcast();
      };
    });
  }

  function levelId(level) {
    if (level === "easy") return "easy";
    if (level === "sigrist" || level === "sharp") return "sigrist";
    return "fair";
  }

  function levelLabel(level) {
    const id = levelId(level);
    if (id === "easy") return "Easy";
    if (id === "sigrist") return "Sigrist";
    return "Fair";
  }

  function showLobbyCode() {
    if (!code) return false;
    if (isHost) return true;
    if (view && view.settings && view.settings.showCode === false) return false;
    return true;
  }

  function nameCap(settings) {
    const raw = settings || (view && view.settings) || (match && match.settings) || {};
    const n = Math.round(Number(raw.nameLimit));
    if (!n || n < 4) return 15;
    return Math.max(4, Math.min(24, n));
  }

  function displayName(name) {
    const clean = String(name || "");
    const cap = nameCap();
    return clean.length > cap ? clean.slice(0, cap) : clean;
  }

  function compactLabels(names) {
    const list = (names || []).map(function (name) {
      return displayName(name);
    });
    const unique = list.map(function (name, index) {
      let len = 1;
      while (len < name.length) {
        const prefix = name.slice(0, len).toLowerCase();
        const clash = list.some(function (other, j) {
          return j !== index && other.toLowerCase().indexOf(prefix) === 0;
        });
        if (!clash) break;
        len += 1;
      }
      return name.slice(0, len);
    });
    const groups = {};
    list.forEach(function (name, index) {
      const key = name.slice(0, 1).toLowerCase();
      if (!groups[key]) groups[key] = [];
      groups[key].push(index);
    });
    const out = unique.slice();
    Object.keys(groups).forEach(function (key) {
      const ids = groups[key].slice().sort(function (a, b) {
        return list[a].localeCompare(list[b]);
      });
      if (ids.length === 1) out[ids[0]] = list[ids[0]].slice(0, 1);
      else {
        out[ids[0]] = list[ids[0]].slice(0, 1);
        for (let n = 1; n < ids.length; n++) out[ids[n]] = unique[ids[n]];
      }
    });
    return out;
  }

  function nameIsCut(el) {
    if (!el) return false;
    const felt = root.querySelector(".solo-felt");
    const score = root.querySelector(".solo-felt-scores");
    const box = el.getBoundingClientRect();
    if (el.scrollWidth > el.clientWidth + 1) return true;
    if (felt && !el.closest(".solo-sitter")) {
      const edge = felt.getBoundingClientRect();
      if (box.left < edge.left + 2 || box.right > edge.right - 2 || box.top < edge.top + 2) return true;
    }
    if (box.left < 2 || box.right > window.innerWidth - 2 || box.top < 2) return true;
    if (score && getComputedStyle(score).display !== "none") {
      const s = score.getBoundingClientRect();
      if (!(box.right <= s.left || box.left >= s.right || box.bottom <= s.top || box.top >= s.bottom)) return true;
    }
    return false;
  }

  function fitSeatNames() {
    const players = (view && view.players) || [];
    const labels = compactLabels(
      players.map(function (p) {
        return p.name;
      })
    );
    const byName = {};
    players.forEach(function (p, i) {
      byName[p.name] = labels[i];
    });
    root.querySelectorAll("[data-full-name]").forEach(function (el) {
      const full = el.getAttribute("data-full-name");
      if (!full) return;
      el.textContent = el.tagName === "B" ? full + ":" : full;
    });
    const score = root.querySelector(".solo-felt-scores");
    let scoreHit = false;
    const named = [...root.querySelectorAll(".solo-seat-name")];
    named.forEach(function (el) {
      if (nameIsCut(el)) scoreHit = true;
    });
    named.forEach(function (el, i) {
      const a = el.getBoundingClientRect();
      named.slice(i + 1).forEach(function (other) {
        const b = other.getBoundingClientRect();
        if (!(a.right <= b.left + 2 || a.left >= b.right - 2 || a.bottom <= b.top + 2 || a.top >= b.bottom - 2)) scoreHit = true;
      });
    });
    if (score && getComputedStyle(score).display !== "none") {
      const s = score.getBoundingClientRect();
      root.querySelectorAll(".solo-seat-name, .solo-sitter").forEach(function (el) {
        const b = el.getBoundingClientRect();
        if (!(b.right <= s.left || b.left >= s.right || b.bottom <= s.top || b.top >= s.bottom)) scoreHit = true;
      });
    }
    if (!scoreHit) return;
    root.querySelectorAll("[data-full-name]").forEach(function (el) {
      const full = el.getAttribute("data-full-name");
      if (!byName[full]) return;
      el.textContent = el.tagName === "B" ? byName[full] + ":" : byName[full];
    });
  }

  function hostSuffix(p) {
    if (!p || !p.pid) return "";
    const hostPid = (view && view.hostPid) || (isHost ? pid : "");
    return hostPid && p.pid === hostPid ? " (host)" : "";
  }

  function dealerPip(seed, inline) {
    const h = hashStr("dealer-spot:" + seed);
    const edge = h % 4;
    const along = (h >>> 4) % 72;
    let left = along + "%";
    let top = "-46px";
    if (edge === 1) {
      left = "calc(100% + 14px)";
      top = along + "%";
    } else if (edge === 2) {
      left = along + "%";
      top = "calc(100% + 14px)";
    } else if (edge === 3) {
      left = "-46px";
      top = along + "%";
    }
    return (
      '<span class="solo-dealer-pip' +
      (inline ? " is-inline" : "") +
      '"' +
      (inline ? "" : ' style="left:' + left + ";top:" + top + '"') +
      ' title="Dealer">D</span>'
    );
  }

  function rosterRow(p, i, mine) {
    const chosen = isHost && view.dealer === i && !(view.settings && view.settings.randomDealer);
    let level = "";
    if (p.bot && isHost && view.phase === "lobby") {
      level =
        '<select class="solo-select" data-bot="' +
        i +
        '">' +
        ["easy", "fair", "sigrist"]
          .map(function (id) {
            return '<option value="' + id + '"' + (levelId(p.level) === id ? " selected" : "") + ">" + levelLabel(id) + "</option>";
          })
          .join("") +
        "</select>";
    } else if (p.bot) level = "<span>" + levelLabel(p.level) + "</span>";
    const name =
      "<span>" + esc(displayName(p.name)) + hostSuffix(p) + (chosen ? dealerPip("lobby:" + i, true) : "") + "</span>";
    return (
      "<li class=\"" +
      (chosen ? "is-dealer" : "") +
      "\"" +
      (isHost ? ' data-dealer="' + i + '"' : "") +
      ">" +
      name +
      level +
      "</li>"
    );
  }

  function bindDealerPicks() {
    if (!isHost) return;
    root.querySelectorAll("[data-dealer]").forEach(function (row) {
      row.onclick = function (ev) {
        if (ev.target && ev.target.closest && ev.target.closest("select")) return;
        setDealer(Number(row.getAttribute("data-dealer")));
      };
    });
  }

  function bindBotLevels() {
    root.querySelectorAll("[data-bot]").forEach(function (sel) {
      sel.onchange = function () {
        const i = Number(sel.getAttribute("data-bot"));
        if (!match || !match.players[i]) return;
        match.players[i].level = sel.value;
        broadcast();
      };
    });
  }

  function pickBotName() {
    const used = {};
    match.players.forEach(function (p) {
      used[String(p.name || "").toLowerCase()] = true;
    });
    const open = NAME_POOL.filter(function (name) {
      return !used[name.toLowerCase()] && !used[(name + " bot").toLowerCase()];
    });
    const list = open.length ? open : NAME_POOL;
    return list[Math.floor(Math.random() * list.length)] + " bot";
  }

  function pushBot() {
    if (!match || match.players.length >= 7) return;
    match.players.push({
      name: pickBotName(),
      points: 0,
      bot: true,
      level: "fair",
      pid: "bot-" + Math.random().toString(36).slice(2),
      away: false,
    });
  }

  function fillBots() {
    let guard = 0;
    while (match.players.length < 4 && guard < 8) {
      pushBot();
      guard += 1;
    }
    broadcast();
  }

  function addBot() {
    pushBot();
    broadcast();
  }

  function botNameFrom(raw) {
    const name = String(raw || "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 18);
    if (!name) return "";
    return / bot$/i.test(name) ? name : name + " Bot";
  }

  function leaveDialog() {
    if (!leaveOpen || !view) return "";
    const players = view.players || [];
    const humans = players.filter(function (p) {
      return p.pid && p.pid !== pid && !p.bot;
    });
    const inHand = view.phase !== "lobby";
    if (isHost) {
      return (
        '<div class="solo-dialog"><form id="solo-leave-form"><h2>Leave the table</h2>' +
        (humans.length ? "" : "<p>Nobody else here can host, so leaving closes the table.</p>") +
        '<label><input type="radio" name="solo-how" value="close" checked> Close the table</label>' +
        '<label><input type="radio" name="solo-how" value="watch"> Let a bot play my seat</label>' +
        humans
          .map(function (p) {
            return '<label><input type="radio" name="solo-how" value="' + esc(p.pid) + '"> Give the table to ' + esc(p.name) + "</label>";
          })
          .join("") +
        '<label class="solo-bot-field">Replace my seat with a bot<input id="solo-bot-name" type="text" maxlength="18" placeholder="Horse"></label>' +
        '<p class="solo-note">A name becomes “Name Bot”. During a hand, or if fewer than four would remain, the bot name is required.</p>' +
        '<div class="solo-actions"><button class="solo-btn solo-btn-solid" type="submit">Leave</button><button type="button" class="solo-btn" id="solo-leave-cancel">Stay</button></div></form></div>'
      );
    }
    return (
      '<div class="solo-dialog"><form id="solo-leave-form"><h2>Leave the table</h2>' +
      '<label><input type="radio" name="solo-how" value="away" checked> ' +
      (inHand ? "Leave — a bot plays my cards" : "Leave my seat") +
      "</label>" +
      '<label><input type="radio" name="solo-how" value="bot"> Replace my seat with a bot</label>' +
      '<label class="solo-bot-field">Bot name<input id="solo-bot-name" type="text" maxlength="18" placeholder="Horse"></label>' +
      '<p class="solo-note">“Horse” sits down as “Horse Bot”.</p>' +
      '<div class="solo-actions"><button class="solo-btn solo-btn-solid" type="submit">Leave</button><button type="button" class="solo-btn" id="solo-leave-cancel">Stay</button></div></form></div>'
    );
  }

  function onReplace(msg) {
    if (!isHost || !match) return;
    const seat = match.players.findIndex(function (p) {
      return p.pid === msg.from;
    });
    if (seat < 0) return;
    match.players[seat].name = botNameFrom(msg.name) || "Player Bot";
    match.players[seat].bot = true;
    match.players[seat].level = "fair";
    match.players[seat].away = false;
    match.players[seat].pid = "bot-" + Math.random().toString(36).slice(2);
    broadcast();
  }

  function onCrown(msg) {
    if (!msg || !msg.match) return;
    match = msg.match;
    isHost = true;
    clearInterval(helloTimer);
    broadcast();
  }

  function onClose(msg) {
    if (leftClean) return;
    leftClean = true;
    clearTimeout(botTimer);
    resetUpdiSearch(true);
    clearInterval(helloTimer);
    closePeers();
    if (bc) bc.close();
    if (mqttClient) mqttClient.end(true);
    bc = null;
    mqttClient = null;
    match = null;
    view = null;
    isHost = false;
    mySeat = -1;
    paintGate((msg && msg.reason) || "The host closed the table.");
    pokeJazz();
  }

  function closeTable(reason) {
    const why = reason || "The host closed the table.";
    send({ kind: "close", reason: why });
    leaveTable({ silent: true, message: why });
  }

  function leaveTable(opts) {
    opts = opts || {};
    leftClean = true;
    leaveOpen = false;
    gatePick = null;
    watchSeat = -1;
    if (!opts.silent) {
      if (isHost) send({ kind: "close", reason: "The host left." });
      else send({ kind: "bye" });
    }
    clearTimeout(botTimer);
    resetUpdiSearch(true);
    clearInterval(helloTimer);
    closePeers();
    if (bc) bc.close();
    if (mqttClient) mqttClient.end(true);
    bc = null;
    mqttClient = null;
    match = null;
    view = null;
    isHost = false;
    mySeat = -1;
    heardLog = [];
    sweepFor = null;
    paintGate(opts.message || "");
    pokeJazz();
  }

  function sitOut(named) {
    if (!isHost || !match) return;
    const me = match.players.findIndex(function (p) {
      return p.pid === pid;
    });
    if (me < 0) return note("You're already watching.");
    watchSeat = me;
    match.players[me].name = named || pickBotName();
    match.players[me].bot = true;
    match.players[me].level = match.players[me].level || "fair";
    match.players[me].away = false;
    match.players[me].pid = "bot-" + Math.random().toString(36).slice(2);
    match.autopilot = true;
    if (!match.settings) match.settings = { faceUp: false, randomDealer: true, showCode: true };
    match.settings.faceUp = true;
    leaveOpen = false;
    mySeat = -1;
    broadcast();
  }

  function confirmLeave(form) {
    const picked = form.querySelector("input[name=solo-how]:checked");
    const how = picked ? picked.value : "close";
    const named = botNameFrom((form.querySelector("#solo-bot-name") || {}).value);
    if (!isHost) {
      if (how === "bot") {
        if (!named) return note("Name the bot taking your seat.");
        send({ kind: "replace", name: named });
        leaveTable({ silent: true, message: named + " has your seat." });
      } else leaveTable();
      return;
    }
    if (how === "watch") return sitOut(named);
    if (how === "close") return closeTable("The host closed the table.");
    const next = match.players.find(function (p) {
      return p.pid === how;
    });
    if (!next) return note("Pick someone to host.");
    const me = match.players.findIndex(function (p) {
      return p.pid === pid;
    });
    const remaining = match.players.length - 1;
    if ((match.phase !== "lobby" || remaining < 4) && !named) return note("Name the bot taking your seat.");
    if (named) {
      match.players[me].name = named;
      match.players[me].bot = true;
      match.players[me].level = "fair";
      match.players[me].away = false;
      match.players[me].pid = "bot-" + Math.random().toString(36).slice(2);
    } else {
      if (me < match.dealer) match.dealer -= 1;
      else if (me === match.dealer) match.dealer = match.dealer % Math.max(1, match.players.length - 1);
      match.players.splice(me, 1);
    }
    send({ kind: "crown", to: how, match: match });
    leaveTable({ silent: true, message: "You handed the table to " + next.name + "." });
  }

  function newGame() {
    if (!isHost || !match) return;
    const kept = match.players.map(function (p) {
      return { name: p.name, bot: !!p.bot, level: p.level || (p.bot ? "fair" : null), pid: p.pid, away: p.bot ? false : !!p.away };
    });
    const dealer = match.dealer || 0;
    match = E.createMatch(
      kept.map(function (p) {
        return p.name;
      })
    );
    kept.forEach(function (p, i) {
      match.players[i].bot = p.bot;
      match.players[i].level = p.level;
      match.players[i].pid = p.pid;
      match.players[i].away = p.away;
    });
    match.dealer = dealer % kept.length;
    match.settings = (view && view.settings) || { faceUp: false, randomDealer: true, showCode: true };
    match.autopilot = !!(view && view.autopilot);
    if (match.autopilot) match.settings.faceUp = true;
    applyDealerRule(match.players);
    match.log = ["Scores cleared."];
    heardLog = [];
    broadcast();
  }

  function bindMusic() {
    const musicBtn = root.querySelector("#solo-music");
    if (musicBtn)
      musicBtn.onclick = function () {
        musicOpen = !musicOpen;
        if (musicOpen) optionsOpen = false;
        const panel = root.querySelector("#solo-music-panel");
        const optionsPanel = root.querySelector("#solo-options-panel");
        if (panel) panel.hidden = !musicOpen;
        if (optionsPanel) optionsPanel.hidden = !optionsOpen;
        musicBtn.setAttribute("aria-expanded", musicOpen ? "true" : "false");
      };
    root.querySelectorAll("[data-mix]").forEach(function (el) {
      el.oninput = function () {
        const id = el.getAttribute("data-mix");
        mix[id] = Number(el.value);
        el.style.setProperty("--pct", mix[id] + "%");
        saveMix();
        applyJazzGain();
      };
    });
    root.querySelectorAll("[data-mode]").forEach(function (btn) {
      btn.onclick = function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        const id = btn.getAttribute("data-mode");
        const dir = Number(btn.getAttribute("data-dir")) || 1;
        let at = PLAY_MODES.indexOf(modes[id] || "steady");
        if (at < 0) at = 1;
        at = (at + dir + PLAY_MODES.length) % PLAY_MODES.length;
        modes[id] = PLAY_MODES[at];
        saveModes();
        const label = root.querySelector('[data-mode-name="' + id + '"]');
        if (label) label.textContent = MODE_LABEL[modes[id]];
      };
    });
  }

  function closePopovers() {
    if (!optionsOpen && !musicOpen && !lobbyGear) return;
    optionsOpen = false;
    musicOpen = false;
    lobbyGear = false;
    ["#solo-options-panel", "#solo-music-panel", "#solo-gear-panel"].forEach(function (sel) {
      const panel = root.querySelector(sel);
      if (panel) panel.hidden = true;
    });
    const musicBtn = root.querySelector("#solo-music");
    if (musicBtn) musicBtn.setAttribute("aria-expanded", "false");
  }

  function bindChrome() {
    const copy = root.querySelector("#solo-copy");
    const sound = root.querySelector("#solo-sound");
    const leave = root.querySelector("#solo-leave");
    const options = root.querySelector("#solo-options");
    const speed = root.querySelector("#solo-speed");
    const jazzInput = root.querySelector("#solo-jazz");
    const nonnyInput = root.querySelector("#solo-nonny");
    const assistInput = root.querySelector("#solo-assist");
    const autoInput = root.querySelector("#solo-autosort");
    const fill = root.querySelector("#solo-fill");
    bindDebug();
    if (copy)
      copy.onclick = function () {
        const link = location.origin + location.pathname + "?table=" + code.toUpperCase();
        if (navigator.clipboard) navigator.clipboard.writeText("Solo table " + code.toUpperCase() + " — " + link);
        note("Invite copied.");
      };
    if (sound) sound.onclick = toggleSound;
    if (options)
      options.onclick = function () {
        optionsOpen = !optionsOpen;
        if (optionsOpen) musicOpen = false;
        const panel = root.querySelector("#solo-options-panel");
        const musicPanel = root.querySelector("#solo-music-panel");
        if (panel) panel.hidden = !optionsOpen;
        if (musicPanel) musicPanel.hidden = !musicOpen;
      };
    bindMusic();
    if (speed)
      speed.onchange = function () {
        botSpeed = speed.value;
        localStorage.setItem("solo-bot-speed", botSpeed);
      };
    if (jazzInput)
      jazzInput.oninput = function () {
        jazzVolume = Number(jazzInput.value);
        jazzInput.style.setProperty("--pct", jazzVolume + "%");
        localStorage.setItem("solo-jazz", String(jazzVolume));
        applyJazzGain();
        if (soundOn) startJazz();
      };
    if (nonnyInput)
      nonnyInput.onchange = function () {
        nonny = nonnyInput.checked;
        localStorage.setItem("solo-nonny", nonny ? "on" : "off");
        syncFill();
        paint();
      };
    if (assistInput)
      assistInput.onchange = function () {
        assist = assistInput.checked;
        localStorage.setItem("solo-assist", assist ? "on" : "off");
        paint();
      };
    if (autoInput)
      autoInput.onchange = function () {
        const next = autoInput.checked;
        if (autosort && !next) {
          const raw = (view && view.hands && mySeat >= 0 && view.hands[mySeat]) || myHand || [];
          handOrder = sorted(raw).map(function (c) {
            return c.id;
          });
          handDeal = view ? view.deal : 0;
        }
        autosort = next;
        localStorage.setItem("solo-autosort", autosort ? "on" : "off");
        paint();
      };
    if (fill)
      fill.onclick = function () {
        wantFill = true;
        paint();
      };
    if (leave)
      leave.onclick = function () {
        leaveOpen = true;
        paint();
      };
    const form = root.querySelector("#solo-leave-form");
    const cancel = root.querySelector("#solo-leave-cancel");
    if (cancel)
      cancel.onclick = function () {
        leaveOpen = false;
        paint();
      };
    if (form)
      form.onsubmit = function (ev) {
        ev.preventDefault();
        confirmLeave(form);
      };
  }

  function posClass(seat) {
    const active = view.active || [];
    if (active.indexOf(seat) === -1) return "";
    const pivot = active.indexOf(mySeat) >= 0 ? mySeat : active.indexOf(watchSeat) >= 0 ? watchSeat : active[0];
    const rot = active.indexOf(pivot);
    const k = (active.indexOf(seat) - rot + 4) % 4;
    return ["south", "west", "north", "east"][k];
  }

  function contractText() {
    if (!view.contract || !E.BID_INFO[view.contract]) return "";
    const info = E.BID_INFO[view.contract];
    const bidder = view.players[view.bidder];
    const bits = [];
    if (bidder) bits.push(bidder.name);
    bits.push(info.label);
    if (view.trump) bits.push(SUIT_MARK[view.trump] + " " + E.SUIT_NAME[view.trump]);
    if (view.partnerCall) {
      const call = view.partnerCall;
      let line = (call.unknown ? "Unknown " : "") + E.RANK_NAME[call.rank] + " of " + E.SUIT_NAME[call.suit];
      if (view.partnerSeat != null && view.players[view.partnerSeat]) line += ", with " + view.players[view.partnerSeat].name;
      bits.push(line);
    }
    return bits.join(" · ");
  }

  function formatPoints(n) {
    const v = Math.round(Number(n) * 100) / 100;
    if (!isFinite(v)) return "0";
    if (Math.abs(v - Math.round(v)) < 0.001) return String(Math.round(v));
    return v.toFixed(2).replace(/0$/, "");
  }

  function shownPoints(i, p) {
    const scoring = view.last && (view.phase === "scored" || view.phase === "done") && (view.last.scored || []).indexOf(i) !== -1;
    if (scoring && !tallyLanded && heldPoints && heldPoints[i] != null) return heldPoints[i];
    return p.points;
  }

  function scoreRow(seat) {
    const rows = root.querySelectorAll('.solo-score[data-seat="' + seat + '"]');
    for (let i = 0; i < rows.length; i++) {
      if (rows[i].getClientRects().length) return rows[i];
    }
    return rows[0] || null;
  }

  function scoreLine() {
    return (view.players || [])
      .map(function (p, i) {
        return (
          '<span class="solo-score' +
          (view.turn === i ? " solo-live" : "") +
          (p.out ? " solo-out" : "") +
          '" data-seat="' +
          i +
          '"><b data-full-name="' +
          esc(p.name) +
          '">' +
          esc(displayName(p.name)) +
          ':</b> <span class="solo-score-num">' +
          (p.out ? "out" : formatPoints(shownPoints(i, p))) +
          "</span></span>"
        );
      })
      .join("");
  }

  function rememberLog() {
    const el = root.querySelector(".solo-log");
    if (!el) return;
    logPinned = el.scrollHeight - el.scrollTop - el.clientHeight < 16;
    logScroll = el.scrollTop;
  }

  function historyHtml() {
    const log = view.log || [];
    const chat = (view.chat || []).slice();
    const out = [];
    let c = 0;
    for (let i = 0; i <= log.length; i++) {
      while (c < chat.length && (chat[c].at || 0) === i) {
        out.push(
          '<li class="solo-chatline" style="color:' +
            playerColor(chat[c].name) +
            '"><b>' +
            esc(chat[c].name) +
            ":</b> " +
            esc(chat[c].text) +
            "</li>"
        );
        c += 1;
      }
      if (i < log.length) out.push('<li class="solo-event">' + esc(log[i]) + "</li>");
    }
    while (c < chat.length) {
      out.push(
        '<li class="solo-chatline" style="color:' +
          playerColor(chat[c].name) +
          '"><b>' +
          esc(chat[c].name) +
          ":</b> " +
          esc(chat[c].text) +
          "</li>"
      );
      c += 1;
    }
    return out.join("");
  }

  function rememberChat() {
    if (chatHold) return;
    const input = root.querySelector("#solo-chat-form input");
    if (!input) return;
    chatDraft = input.value;
    chatCaret = input.selectionStart || 0;
    chatFocused = document.activeElement === input;
  }

  function restoreChat() {
    const input = root.querySelector("#solo-chat-form input");
    if (!input) return;
    if (chatDraft) input.value = chatDraft;
    input.addEventListener("input", function () {
      chatDraft = input.value;
      chatCaret = input.selectionStart || input.value.length;
    });
    if (!chatFocused) return;
    input.focus();
    const pos = Math.min(chatCaret, input.value.length);
    try {
      input.setSelectionRange(pos, pos);
    } catch (err) {}
  }

  function bindChat() {
    const form = root.querySelector("#solo-chat-form");
    if (!form) return;
    form.onsubmit = function (ev) {
      ev.preventDefault();
      const input = form.querySelector("input");
      if (!input) return;
      const text = input.value;
      chatDraft = "";
      chatCaret = 0;
      chatHold = true;
      postChat(text);
      chatHold = false;
      input.value = "";
    };
    const toggle = root.querySelector("#solo-history-toggle");
    if (toggle)
      toggle.onclick = function () {
        historyOpen = !historyOpen;
        localStorage.setItem("solo-history", historyOpen ? "on" : "off");
        paint();
      };
    const chatBtn = root.querySelector("#solo-chat-open");
    if (chatBtn)
      chatBtn.onclick = function () {
        chatOpen = !chatOpen;
        paint();
      };
  }

  function bindLog() {
    const el = root.querySelector(".solo-log");
    if (!el) return;
    if (logPinned) el.scrollTop = el.scrollHeight;
    else el.scrollTop = logScroll;
    const mark = function () {
      const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 16;
      el.classList.toggle("is-scrolled", !atBottom);
      logPinned = atBottom;
      logScroll = el.scrollTop;
    };
    mark();
    el.onscroll = mark;
  }

  function sitterTag(p, seat) {
    const side = nonny && view.bidder != null && (seat === view.bidder || seat === view.partnerSeat) ? " solo-side-us" : "";
    return (
      '<div class="solo-sitter"><div class="solo-who">' +
      sayHtml(seat) +
      '<div class="solo-seat-name' +
      (view.turn === seat ? " solo-live" : "") +
      side +
      (p.out ? " solo-out" : "") +
      '">' +
      '<span data-full-name="' +
      esc(p.name) +
      '">' +
      esc(displayName(p.name)) +
      "</span>" +
      hostSuffix(p) +
      (view.dealer === seat ? dealerPip((view.deal || 0) + ":" + seat, true) : "") +
      "</div></div></div>"
    );
  }

  function sittersHtml() {
    const players = view.players || [];
    const n = players.length;
    if (n <= 4) return "";
    const playing = {};
    (view.active || []).forEach(function (seat) {
      playing[seat] = true;
    });
    const order = [];
    const start = view.dealer != null ? view.dealer : 0;
    for (let i = 0; i < n; i++) {
      const seat = (start + i) % n;
      if (players[seat] && !playing[seat]) order.push(seat);
    }
    if (!order.length) return "";
    const first = (view.active || [])[0];
    const where = first == null ? "south" : posClass(first) || "south";
    return (
      '<div class="solo-sitters solo-sitters-' +
      where +
      '">' +
      order
        .map(function (seat) {
          return sitterTag(players[seat], seat);
        })
        .join("") +
      "</div>"
    );
  }

  function cardPlayState(c, legal) {
    const choosing = view.phase === "play" && view.turn === mySeat;
    const heldBack = ((view.locks || {})[mySeat] || {}).cards || [];
    if (pendingCall && pendingCall.unknown) return c.wild ? "lock" : "play";
    if (choosing && heldBack.indexOf(c.id) !== -1) return "lock";
    if (choosing && assist) return legal.indexOf(c.id) === -1 ? "lock" : "play";
    if (choosing) return "play";
    return "open";
  }

  function suitPiles(hand, mine, legal) {
    const groups = { c: [], s: [], h: [], d: [] };
    (hand || []).forEach(function (c) {
      if (c && groups[c.suit]) groups[c.suit].push(c);
    });
    const value = { "6": 6, "7": 7, "8": 8, "9": 9, t: 10, j: 11, q: 12, k: 13, a: 14 };
    const columns = ["c", "s", "h", "d"]
      .filter(function (s) {
        return groups[s].length;
      })
      .map(function (s) {
        const cards = groups[s].slice().sort(function (a, b) {
          return (value[b.rank] || 0) - (value[a.rank] || 0);
        });
        return (
          '<div class="solo-pile">' +
          cards
            .map(function (c) {
              if (!mine) return '<div class="solo-pile-card">' + cardSvg(c) + "</div>";
              return cardButton(c, cardPlayState(c, legal)).replace('class="solo-card', 'class="solo-card solo-pile-card');
            })
            .join("") +
          "</div>"
        );
      })
      .join("");
    return '<div class="solo-piles">' + columns + "</div>";
  }

  function paintTable() {
    rememberLog();
    rememberChat();
    if (view.phase === "scored" || view.phase === "done") {
      if (!heldPoints && prevPoints && prevPoints.length === (view.players || []).length) heldPoints = prevPoints.slice();
    } else {
      heldPoints = null;
      tallyLanded = false;
      tallyFor = null;
    }
    if (!(view.phase === "scored" || view.phase === "done") || !tallyFor) {
      document.querySelectorAll(".solo-flypoint").forEach(function (el) {
        el.remove();
      });
    }
    const players = view.players || [];
    const active = view.active || [];
    const legal = isHost && match && match.turn === mySeat ? playsFor(mySeat) : guestLegal();
    const hand = arrangeHand(view.reveal && view.hands && view.hands[mySeat] ? view.hands[mySeat] : myHand || []);
    const handOpen = view.phase === "play" || view.phase === "collect" || view.phase === "scored" || view.phase === "misdeal" || view.phase === "done";
    const updi = handOpen && view.contract === "updibuck" && !!(view.reveal || view.faceUp);
    const seats = active
      .map(function (seat) {
        const p = players[seat];
        if (!p) return "";
        const where = posClass(seat);
        const showFaces =
          view.hands &&
          view.hands[seat] &&
          ((view.reveal && handOpen) || view.faceUp) &&
          (seat !== mySeat || mySeat < 0 || view.phase === "scored" || view.phase === "misdeal" || view.phase === "done");
        const backs =
          updi && view.hands && view.hands[seat] && seat !== mySeat
            ? suitPiles(view.hands[seat], false)
            : showFaces
              ? miniCards(view.hands[seat], p.pid || String(seat))
              : seat === mySeat
                ? ""
                : backsHtml(view.counts ? view.counts[seat] : 0, p.pid || String(seat));
        const paired = view.partnerSeat != null && (seat === view.bidder || seat === view.partnerSeat);
        const side =
          nonny && view.bidder != null && (seat === view.bidder || seat === view.partnerSeat)
            ? " solo-side-us" + (paired ? " solo-has-partner" : "")
            : nonny && view.bidder != null && (view.active || []).indexOf(seat) !== -1
              ? " solo-side-them"
              : "";
        return (
          '<div class="solo-seat solo-seat-' +
          where +
          (showFaces ? " is-open" : "") +
          (updi && seat !== mySeat ? " is-updibuck" : "") +
          '"><div class="solo-who">' +
          tauntHtml(seat) +
          '<div class="solo-nameblock">' +
          sayHtml(seat) +
          '<div class="solo-seat-name' +
          (view.turn === seat ? " solo-live" : "") +
          side +
          '">' +
          '<span data-full-name="' +
          esc(p.name) +
          '">' +
          esc(displayName(p.name)) +
          "</span>" +
          hostSuffix(p) +
          (view.dealer === seat ? dealerPip((view.deal || 0) + ":" + seat, true) : "") +
          "</div></div>" +
          stacksHtml((view.tricks && view.tricks[seat]) || 0) +
          "</div>" +
          backs +
          "</div>"
        );
      })
      .join("");
    const played = (view.trick || [])
      .map(function (play) {
        return '<div class="solo-play solo-play-' + posClass(play.seat) + '">' + cardSvg(play.card) + "</div>";
      })
      .join("");
    root.innerHTML =
      '<div class="solo-table' +
      (historyOpen ? "" : " is-history-closed") +
      (chatOpen ? " is-chat-open" : "") +
      '"><div class="solo-screen-tools">' +
      speakerButton() +
      musicButton() +
      optionsBlock() +
      flagButton() +
      '<button type="button" class="solo-btn solo-chat-open" id="solo-chat-open">Chat</button>' +
      (wantFill ? "" : '<button type="button" class="solo-btn" id="solo-fill">Fill page</button>') +
      '<button type="button" class="solo-btn" id="solo-leave">Leave</button></div>' +
      '<aside class="solo-scoreboard">' +
      bidBoardHtml() +
      '<p class="solo-scores">' +
      scoreLine() +
      '</p><p class="solo-status"></p></aside><div class="solo-felt">' +
      '<p class="solo-scores solo-felt-scores">' +
      scoreLine() +
      "</p>" +
      seats +
      sittersHtml() +
      played +
      rebukeHtml() +
      centerHtml() +
      banner() +
      "</div>" +
      leaveDialog() +
      debugDialog() +
      '<div class="solo-bottom"><div class="solo-playfield"><div class="solo-hand' +
      (updi && mySeat >= 0 ? " is-piles" : !autosort ? " is-arranged" : "") +
      '">' +
      (updi && mySeat >= 0
        ? suitPiles(hand, true, legal)
        : hand
            .map(function (c, i) {
              return fanSlot(i, hand.length, cardButton(c, cardPlayState(c, legal)), handKey(pid || "me"));
            })
            .join("")) +
      "</div>" +
      playHint() +
      (assist && handOpen && view.contract === "updibuck" ? '<p class="solo-note solo-hint">Updibuck. Hands are face up. Nobody talks.</p>' : "") +
      '</div></div><aside class="solo-rail' +
      (historyOpen ? "" : " is-collapsed") +
      '"><button type="button" class="solo-rail-toggle" id="solo-history-toggle" aria-expanded="' +
      (historyOpen ? "true" : "false") +
      '">History</button><ol class="solo-log">' +
      historyHtml() +
      '</ol><form class="solo-chat" id="solo-chat-form"><input type="text" maxlength="140" placeholder="Chat" autocomplete="off" aria-label="Chat"></form></aside></div>';
    prevPoints = players.map(function (p) {
      return p.points;
    });
    bindChrome();
    bindLog();
    bindChat();
    restoreChat();
    bindTable();
    armSweep();
    armTally();
    fitSeatNames();
    requestAnimationFrame(fitSeatNames);
  }

  let handFloat = null;

  function clearHandFloat() {
    document.body.classList.remove("is-hand-drag");
    if (handFloat && handFloat.parentNode) handFloat.parentNode.removeChild(handFloat);
    handFloat = null;
    root.querySelectorAll(".solo-drop-ghost").forEach(function (el) {
      el.remove();
    });
    root.querySelectorAll(".solo-fan-slot.is-drag-source").forEach(function (el) {
      el.classList.remove("is-drag-source");
    });
  }

  function bindArrange() {
    if (autosort) return;
    const handEl = root.querySelector(".solo-hand.is-arranged");
    if (!handEl) return;
    clearHandFloat();
    handEl.querySelectorAll(".solo-fan-slot").forEach(function (slot) {
      const btn = slot.querySelector("[data-card]");
      if (!btn) return;
      const id = btn.getAttribute("data-card");
      let drag = null;
      let ghost = null;
      function moveFloat(ev) {
        if (!handFloat) return;
        const w = handFloat.offsetWidth;
        const h = handFloat.offsetHeight;
        handFloat.style.transform = "translate(" + (ev.clientX - w / 2) + "px," + (ev.clientY - h * 0.62) + "px)";
      }
      function placeGhost(x) {
        if (!ghost) return;
        const slots = handEl.querySelectorAll(".solo-fan-slot:not(.is-drag-source):not(.solo-drop-ghost)");
        let before = null;
        for (let i = 0; i < slots.length; i++) {
          const rect = slots[i].getBoundingClientRect();
          if (x < rect.left + rect.width / 2) {
            before = slots[i];
            break;
          }
        }
        if (before) handEl.insertBefore(ghost, before);
        else handEl.appendChild(ghost);
      }
      function finish(commit) {
        if (!drag || !drag.moved) {
          drag = null;
          return;
        }
        suppressCardClick = true;
        if (commit && ghost) {
          const order = [];
          handEl.childNodes.forEach(function (el) {
            if (el === ghost) order.push(id);
            else if (el.nodeType === 1 && !el.classList.contains("is-drag-source")) {
              const card = el.querySelector && el.querySelector("[data-card]");
              if (card) order.push(card.getAttribute("data-card"));
            }
          });
          handOrder = order;
          handDeal = view ? view.deal : 0;
        }
        drag = null;
        ghost = null;
        clearHandFloat();
        if (commit) paint();
        setTimeout(function () {
          suppressCardClick = false;
        }, 40);
      }
      btn.onpointerdown = function (ev) {
        if (ev.button > 0) return;
        drag = { x: ev.clientX, y: ev.clientY, moved: false };
        try {
          if (btn.setPointerCapture) btn.setPointerCapture(ev.pointerId);
        } catch (err) {}
      };
      btn.onpointermove = function (ev) {
        if (!drag) return;
        if (!drag.moved) {
          if (Math.abs(ev.clientX - drag.x) + Math.abs(ev.clientY - drag.y) < 12) return;
          drag.moved = true;
          if (ev.preventDefault) ev.preventDefault();
          clearHandFloat();
          document.body.classList.add("is-hand-drag");
          const rect = btn.getBoundingClientRect();
          handFloat = btn.cloneNode(true);
          handFloat.className = "solo-card solo-card-float";
          handFloat.style.position = "fixed";
          handFloat.style.left = "0";
          handFloat.style.top = "0";
          handFloat.style.width = rect.width + "px";
          handFloat.style.height = rect.height + "px";
          document.body.appendChild(handFloat);
          ghost = document.createElement("div");
          ghost.className = "solo-fan-slot solo-drop-ghost";
          ghost.style.width = slot.offsetWidth + "px";
          ghost.style.height = slot.offsetHeight + "px";
          slot.classList.add("is-drag-source");
          handEl.insertBefore(ghost, slot);
        }
        moveFloat(ev);
        placeGhost(ev.clientX);
      };
      btn.onpointerup = function () {
        const moved = drag && drag.moved;
        finish(!!moved);
      };
      btn.onpointercancel = function () {
        finish(false);
      };
    });
  }

  function bindTable() {
    bindArrange();
    root.querySelectorAll(".solo-card").forEach(function (btn) {
      btn.onclick = function () {
        if (suppressCardClick) return;
        const id = btn.getAttribute("data-card");
        if (pendingCall && pendingCall.unknown) {
          pendingCall.cardId = id;
          submit({ seat: mySeat, type: "call", call: pendingCall });
          return;
        }
        if (view.phase === "play" && view.turn === mySeat) submit({ seat: mySeat, type: "play", cardId: id });
      };
    });
    root.querySelectorAll("[data-bid]").forEach(function (btn) {
      btn.onclick = function () {
        const id = btn.getAttribute("data-bid");
        playCue(id);
        submit({ seat: mySeat, type: "bid", bid: id });
      };
    });
    root.querySelectorAll("[data-suit]").forEach(function (btn) {
      btn.onclick = function () {
        submit({ seat: mySeat, type: "trump", suit: btn.getAttribute("data-suit") });
      };
    });
    root.querySelectorAll("[data-call]").forEach(function (btn) {
      btn.onclick = function () {
        const call = JSON.parse(btn.getAttribute("data-call"));
        if (call.unknown) {
          pendingCall = call;
          note("Turn one of your cards face down. It plays as the 6.");
          paint();
          return;
        }
        submit({ seat: mySeat, type: "call", call: call });
      };
    });
    const yes = root.querySelector("#solo-yes");
    const no = root.querySelector("#solo-no");
    const clubs = root.querySelector("#solo-clubs");
    const nolo = root.querySelector("#solo-nolo");
    const stop = root.querySelector("#solo-stop");
    const through = root.querySelector("#solo-through");
    const again = root.querySelector("#solo-again");
    if (yes)
      yes.onclick = function () {
        submit({ seat: mySeat, type: "yes", yes: true });
      };
    if (no)
      no.onclick = function () {
        submit({ seat: mySeat, type: "yes", yes: false });
      };
    if (clubs)
      clubs.onclick = function () {
        submit({ seat: mySeat, type: "choice", choice: "clubs" });
      };
    if (nolo)
      nolo.onclick = function () {
        submit({ seat: mySeat, type: "choice", choice: "nolo" });
      };
    if (stop)
      stop.onclick = function () {
        submit({ seat: mySeat, type: "go", go: false });
      };
    if (through)
      through.onclick = function () {
        submit({ seat: mySeat, type: "go", go: true });
      };
    if (again)
      again.onclick = function () {
        submit({ seat: mySeat, type: "deal" });
      };
    const fresh = root.querySelector("#solo-new");
    const end = root.querySelector("#solo-end");
    if (fresh) fresh.onclick = newGame;
    if (end)
      end.onclick = function () {
        closeTable("The host ended the lobby.");
      };
  }

  function handKey(pid) {
    return String(pid || "seat") + "#" + ((view && view.deal) || 0);
  }

  function fanBack(i, total, inner, key) {
    const pose = fanPose(key, i, total);
    return (
      '<div class="solo-back" style="--fan-lap:' +
      pose.lap +
      ";--fan-origin:" +
      pose.origin +
      ";transform:translateY(" +
      pose.y.toFixed(1) +
      "px) rotate(" +
      pose.rot.toFixed(1) +
      "deg);z-index:" +
      (i + 1) +
      '">' +
      inner +
      "</div>"
    );
  }

  function backsShell(inner) {
    return '<div class="solo-backs"><div class="solo-backs-fan">' + inner + "</div></div>";
  }

  function miniCards(hand, key) {
    const shown = autosort ? sorted(hand || []) : hand || [];
    return backsShell(
      shown
        .map(function (c, i) {
          return fanBack(i, shown.length, cardSvg(c), handKey(key));
        })
        .join("")
    );
  }

  function backsHtml(n, key) {
    const total = Math.min(n || 0, 8);
    let html = "";
    const id = handKey(key);
    for (let i = 0; i < total; i++) html += fanBack(i, total, backSvg(), id);
    return backsShell(html);
  }

  function armSweep() {
    if (!view || view.phase !== "collect") {
      sweepFor = null;
      return;
    }
    const mark =
      String(view.tricksPlayed || 0) +
      ":" +
      (view.trick || [])
        .map(function (p) {
          return p.card && p.card.id;
        })
        .join(",");
    if (sweepFor === mark) return;
    sweepFor = mark;
    const pause = view.collectPause != null ? view.collectPause : 420;
    const sweep = view.collectSweep != null ? view.collectSweep : 980;
    const token = ++sweepId;
    const dest = posClass(view.trickWinner) || "south";
    const won = view.trickWinner === mySeat;
    setTimeout(function () {
      if (token !== sweepId || !view || view.phase !== "collect") return;
      root.querySelectorAll(".solo-play").forEach(function (el) {
        el.style.setProperty("--sweep", sweep + "ms");
        el.classList.add("is-sweeping", "sweep-" + dest);
      });
      setTimeout(
        function () {
          if (token !== sweepId) return;
          playCue(won ? "trick" : "shuffle");
        },
        Math.max(120, sweep - 30)
      );
    }, pause);
  }

  function playsFor(seat) {
    if (!match || view.phase !== "play") return [];
    return E.legalPlays(match, seat);
  }

  function holdsCall(c, call) {
    if (!call) return false;
    if (call.unknown) return !!(c.wild && c.wild.suit === call.suit);
    return !c.wild && c.rank === call.rank && c.suit === call.suit;
  }

  function guestLegal() {
    if (!view || view.phase !== "play" || view.turn !== mySeat) return [];
    const hand = myHand || [];
    if (!view.trick || !view.trick.length)
      return hand.map(function (c) {
        return c.id;
      });
    const lead = E.effectiveSuit(view.trick[0].card, view.trump);
    const followers = hand.filter(function (c) {
      return E.effectiveSuit(c, view.trump) === lead;
    });
    const pool = followers.length ? followers : hand;
    if (view.partnerCall && !view.partnerPlayed && followers.length) {
      const called = pool.filter(function (c) {
        return holdsCall(c, view.partnerCall);
      });
      if (called.length)
        return called.map(function (c) {
          return c.id;
        });
    }
    return pool.map(function (c) {
      return c.id;
    });
  }

  function banner() {
    if (view.phase === "misdeal") {
      if (isHost) return "";
      return '<div class="solo-banner"><strong>Misdeal.</strong><p>Have a look. The host will deal the next hand.</p></div>';
    }
    if ((view.phase === "scored" || view.phase === "done") && view.last && E.BID_INFO[view.last.contract]) {
      const info = E.BID_INFO[view.last.contract];
      const bidderSeat = view.last.bidder != null ? view.last.bidder : view.bidder;
      const bidder = view.players[bidderSeat];
      let ending = "";
      if (view.phase === "done") {
        const loser = view.players[view.loser];
        ending =
          '<div class="solo-tally-end"><p><strong>' +
          esc(loser ? loser.name : "Someone") +
          " loses.</strong></p>" +
          (isHost
            ? '<div class="solo-actions"><button type="button" class="solo-btn solo-btn-solid" id="solo-new">New game</button><button type="button" class="solo-btn" id="solo-end">End the lobby</button></div>'
            : "<p>Waiting for the host.</p>") +
          "</div>";
      }
      return (
        '<div class="solo-tally" id="solo-tally"><p class="solo-tally-who"><b>' +
        esc(info.label) +
        "</b><span>" +
        esc(bidder ? bidder.name : "") +
        '</span></p><p class="solo-tally-num" id="solo-tally-num">' +
        view.last.points +
        "</p>" +
        ending +
        "</div>"
      );
    }
    if (view.phase === "done") {
      const loser = view.players[view.loser];
      const actions = isHost
        ? '<div class="solo-actions"><button type="button" class="solo-btn solo-btn-solid" id="solo-new">New game</button><button type="button" class="solo-btn" id="solo-end">End the lobby</button></div>'
        : "<p>Waiting for the host.</p>";
      return (
        '<div class="solo-banner"><strong>' +
        esc(loser ? loser.name : "Someone") +
        " loses.</strong><p>Everyone else reached 26.</p>" +
        actions +
        "</div>"
      );
    }
    return "";
  }

  function armTally() {
    if (!view || (view.phase !== "scored" && view.phase !== "done") || !view.last) return;
    const mark = String(view.deal || 0) + ":" + view.last.contract + ":" + view.last.points;
    if (tallyFor === mark) return;
    tallyFor = mark;
    tallyLanded = false;
    const token = ++tallyId;
    const points = view.last.points;
    const seats = (view.last.scored || []).slice();
    setTimeout(function () {
      if (token !== tallyId) return;
      const who = root.querySelector(".solo-tally-who");
      if (who) who.classList.add("is-gone");
    }, 900);
    setTimeout(function () {
      if (token !== tallyId) return;
      const src = root.querySelector("#solo-tally-num");
      if (!src) return;
      const from = src.getBoundingClientRect();
      const fx = from.left + from.width / 2;
      const fy = from.top + from.height / 2;
      seats.forEach(function (seat, i) {
        const target = scoreRow(seat);
        if (!target) return;
        const num = target.querySelector(".solo-score-num") || target;
        const to = num.getBoundingClientRect();
        const dx = to.left + to.width / 2 - fx;
        const dy = to.top + to.height / 2 - fy;
        const awards = view.last.awards || {};
        const mine = awards[seat] != null ? awards[seat] : points;
        const ghost = document.createElement("p");
        ghost.className = "solo-flypoint";
        ghost.textContent = formatPoints(mine);
        ghost.style.left = fx + "px";
        ghost.style.top = fy + "px";
        document.body.appendChild(ghost);
        ghost.animate(
          [
            { transform: "translate(-50%, -50%) scale(1)", opacity: 1 },
            { transform: "translate(calc(-50% + " + dx.toFixed(1) + "px), calc(-50% + " + dy.toFixed(1) + "px)) scale(0.62)", opacity: 1 },
          ],
          { duration: 820, delay: i * 80, easing: "cubic-bezier(.16,1,.3,1)", fill: "forwards" }
        );
        setTimeout(
          function () {
            ghost.remove();
            if (token !== tallyId) return;
            root.querySelectorAll('.solo-score[data-seat="' + seat + '"]').forEach(function (row) {
              const cell = row.querySelector(".solo-score-num");
              const player = view.players[seat];
              if (player && cell) cell.textContent = player.out ? "out" : formatPoints(player.points);
              if (player && player.out) row.classList.add("solo-out");
              row.classList.add("is-landed");
            });
            if (i === 0) playCue("score");
          },
          820 + i * 80
        );
      });
      setTimeout(
        function () {
          if (token === tallyId) tallyLanded = true;
        },
        860 + seats.length * 80
      );
    }, 1500);
  }

  function actionsHtml() {
    if (view.phase === "collect") return "";
    if (view.turn !== mySeat && view.phase !== "misdeal" && view.phase !== "scored" && view.phase !== "done") {
      const who = view.players[view.turn];
      const verb =
        view.phase === "bid" ? " to bid." : view.phase === "trump" ? " names trump." : view.phase === "call" ? " calls a partner." : " to play.";
      return '<p class="solo-note solo-hint">' + esc(who ? displayName(who.name) : "Someone") + verb + "</p>";
    }
    if (view.phase === "bid") {
      const legal = (myOffers && myOffers.kind === "bid" && myOffers.items) || (isHost && match ? E.legalBids(match, mySeat) : []);
      const hidden = ((view.locks || {})[mySeat] || {}).bids || [];
      const bids = assist
        ? legal
        : ALL_BIDS.filter(function (id) {
            return hidden.indexOf(id) === -1;
          });
      return bids
        .map(function (id) {
          return '<button type="button" class="solo-chip solo-chip-' + id + '" data-bid="' + id + '">' + esc(bidLabel(id)) + "</button>";
        })
        .join("");
    }
    if (view.phase === "are-they")
      return '<button type="button" class="solo-btn solo-btn-solid" id="solo-yes">Yes — clubs</button><button type="button" class="solo-btn" id="solo-no">No</button>';
    if (view.phase === "frock-nolo")
      return '<button type="button" class="solo-btn solo-btn-solid" id="solo-clubs">Take the club frock</button><button type="button" class="solo-btn" id="solo-nolo">Let the nolo stand</button>';
    if (view.phase === "trump") {
      const suits = (myOffers && myOffers.items) || (isHost && match ? E.legalTrump(match, mySeat) : E.SUITS);
      return suits
        .map(function (s) {
          return (
            '<button type="button" class="solo-chip solo-chip-suit" data-suit="' + s + '">' + SUIT_MARK[s] + " " + esc(E.SUIT_NAME[s]) + "</button>"
          );
        })
        .join("");
    }
    if (view.phase === "call") {
      const calls = (myOffers && myOffers.items) || (isHost ? E.legalCalls(match) : []);
      if (!calls.length) return '<p class="solo-note">Working out the legal calls…</p>';
      return (
        (pendingCall && pendingCall.unknown ? '<p class="solo-note">Choose the card to turn down.</p>' : "") +
        calls
          .map(function (c) {
            const text = (c.unknown ? "Unknown " : "") + E.RANK_NAME[c.rank] + " of " + E.SUIT_NAME[c.suit];
            return '<button type="button" class="solo-chip" data-call="' + esc(JSON.stringify(c)) + '">' + esc(text) + "</button>";
          })
          .join("")
      );
    }
    if (view.phase === "go-through")
      return '<button type="button" class="solo-btn" id="solo-stop">Stop</button><button type="button" class="solo-btn solo-btn-solid" id="solo-through">Go through +2</button>';
    if (view.phase === "misdeal" && isHost) return '<button type="button" class="solo-btn solo-btn-solid" id="solo-again">Next hand</button>';
    return "";
  }

  function contractPoints(contract, trump) {
    if (!trump && (contract === "frock" || contract === "wedding" || contract === "solo" || contract === "solo-du")) return "";
    if (contract === "frock") return trump === "c" ? "4" : "2";
    if (contract === "club-frock") return "4";
    if (contract === "nolo") return "3";
    if (contract === "wedding") return trump === "c" ? "6" : "4";
    if (contract === "solo" || contract === "solo-du") {
      const scored = { d: "5", h: "6", s: "7", c: "8" }[trump];
      if (contract === "solo-du") return "26";
      return scored || "";
    }
    if (contract === "updibuck") return "9";
    if (contract === "grando") return "10";
    if (contract === "grando-du") return "27";
    return "";
  }

  function bidBoardHtml() {
    const opening = view.phase === "bid" && !(view.bidLog && view.bidLog.length) ? " is-opening" : "";
    if (!view.contract || !E.BID_INFO[view.contract]) {
      if (view.phase !== "bid") return "";
      return '<div class="solo-bidboard' + opening + '"><b>No bid yet</b></div>';
    }
    const info = E.BID_INFO[view.contract];
    const fixed = contractPoints(view.contract, view.trump);
    const points = fixed || String(info.points).replace(/\s+/g, "");
    const trump = view.trump ? '<span class="solo-suit solo-suit-' + view.trump + '">' + SUIT_MARK[view.trump] + "</span> " : "";
    let withCall = "";
    if (view.partnerCall) {
      const call = view.partnerCall;
      const rank = call.rank === "a" ? "A" : RANK_LABEL[call.rank] || E.RANK_NAME[call.rank];
      withCall =
        " with " +
        (call.unknown ? "Unknown " : "") +
        esc(rank) +
        '<span class="solo-suit solo-suit-' +
        call.suit +
        '">' +
        SUIT_MARK[call.suit] +
        "</span>";
    }
    const bidder = view.players[view.bidder];
    const partner = view.partnerSeat != null && view.players[view.partnerSeat] ? view.players[view.partnerSeat] : null;
    const who = (bidder ? displayName(bidder.name) : "") + (partner ? " & " + displayName(partner.name) : "");
    return (
      '<div class="solo-bidboard' +
      opening +
      '"><b>' +
      trump +
      esc(info.label) +
      " (" +
      esc(points) +
      ")" +
      withCall +
      '</b><span class="solo-bid-who">' +
      esc(who) +
      "</span></div>"
    );
  }

  function rebukeHtml() {
    if (!view.rebuke) return "";
    const where = posClass(view.rebuke.seat) || "south";
    return '<div class="solo-rebuke solo-rebuke-' + where + '">' + esc(view.rebuke.text) + "</div>";
  }

  function tauntHtml(seat) {
    if (!view.taunt || !view.taunt.seats || view.taunt.seats.indexOf(seat) === -1) return "";
    const age = Date.now() - (view.taunt.at || Date.now());
    if (age > 900) return "";
    const kind = view.taunt.kind === "mad" ? "mad" : "haha";
    return (
      '<span class="solo-' +
      kind +
      '" style="--power:' +
      Number(view.taunt.power || 0.5).toFixed(2) +
      ";animation-delay:-" +
      Math.max(0, Math.round(age)) +
      'ms">' +
      esc(view.taunt.text) +
      "</span>"
    );
  }

  function centerHtml() {
    if (view.phase === "play" || view.phase === "collect") return "";
    const html = actionsHtml();
    if (!html) return "";
    const opening = view.phase === "bid" && !(view.bidLog && view.bidLog.length);
    return '<div class="solo-center' + (opening ? " is-opening" : "") + '"><div class="solo-actions">' + html + "</div></div>";
  }

  function playHint() {
    if (!assist || view.phase !== "play" || view.turn !== mySeat) return "";
    const following = view.trick && view.trick.length;
    return '<p class="solo-note solo-hint">' + (following ? "Follow suit when you can." : "Your lead.") + "</p>";
  }

  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") {
      const panel = root.querySelector("#solo-options-panel");
      if (panel && !panel.hidden) {
        optionsOpen = false;
        panel.hidden = true;
        ev.preventDefault();
        return;
      }
      if (document.body.classList.contains("solo-fill")) {
        wantFill = false;
        document.body.classList.remove("solo-fill");
        if (view) paint();
        else paintGate();
        ev.preventDefault();
      }
      return;
    }
    if (!view || view.phase !== "play" || view.turn !== mySeat) return;
    if (ev.target && /input|textarea|select/i.test(ev.target.tagName)) return;
    const n = Number(ev.key);
    if (!n) return;
    const buttons = root.querySelectorAll(".solo-card-playable");
    const btn = buttons[n - 1];
    if (btn) btn.click();
  });

  window.addEventListener("pagehide", function () {
    if (leftClean || !code) return;
    if (isHost) send({ kind: "close", reason: "The host left." });
    else send({ kind: "bye" });
  });

  function toggleSound() {
    soundOn = !soundOn;
    localStorage.setItem("solo-sound", soundOn ? "on" : "off");
    if (soundOn) pokeJazz();
    else applyJazzGain();
    if (view) paint();
    else refreshSpeaker();
  }

  function refreshSpeaker() {
    const btn = root.querySelector("#solo-sound");
    if (!btn) return;
    const holder = document.createElement("div");
    holder.innerHTML = speakerButton();
    const next = holder.firstChild;
    btn.replaceWith(next);
    next.onclick = toggleSound;
  }

  function playerColor(name) {
    const players = (view && view.players) || (match && match.players) || [];
    let seat = -1;
    for (let i = 0; i < players.length; i++) {
      if (players[i] && players[i].name === name) {
        seat = i;
        break;
      }
    }
    if (seat < 0) seat = hashStr(name) % CHAT_COLORS.length;
    return CHAT_COLORS[seat % CHAT_COLORS.length];
  }

  document.addEventListener(
    "pointerdown",
    function (ev) {
      const t = ev.target;
      if (t && t.closest && t.closest(".solo-menu, .solo-gear, .solo-gear-panel")) return;
      closePopovers();
    },
    true
  );
  document.addEventListener("pointerdown", pokeJazz, true);
  paintGate();
  pokeJazz();
})();
