(() => {
  "use strict";
  const SLIDES = window.LECTURE_SLIDES;
  const TITLES = window.LECTURE_TITLES;
  if (!SLIDES || !SLIDES.length) return;

  const N = SLIDES.length;
  const BEHIND = 2;
  const AHEAD = 5;
  const base = new URL(document.body.dataset.videoBase || "./", window.location.href);
  const mediaUrl = (rel) => new URL(rel, base).href;

  const stage = document.getElementById("stage");
  const note = document.getElementById("note");
  const bar = document.getElementById("bar");
  const vids = new Map();
  let cur = -1;
  let token = 0;
  let menuOpen = false;
  const PRES = /[?&]presenter/.test(location.search);
  if (PRES) document.body.classList.add("pres");
  let peer = PRES ? window.opener : null;
  function send(m) {
    try {
      if (peer) {
        m.lecture = 1;
        peer.postMessage(m, "*");
      }
    } catch (e) {}
  }

  function warn(msg) {
    note.textContent = msg;
    note.style.display = "block";
  }

  function make(i) {
    if (i < 0 || i >= N || vids.has(i)) return;
    const v = document.createElement("video");
    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.disablePictureInPicture = true;
    v.controls = false;
    v.setAttribute("disableRemotePlayback", "");
    v.addEventListener("error", () => warn("could not load " + SLIDES[i].f));
    v.src = mediaUrl(SLIDES[i].f);
    v.dataset.i = i;
    stage.appendChild(v);
    vids.set(i, v);
  }
  function drop(i) {
    const v = vids.get(i);
    if (!v) return;
    v.pause();
    v.removeAttribute("src");
    v.load();
    v.remove();
    vids.delete(i);
  }
  function arrange(c) {
    const want = [];
    for (let d = 0; d <= Math.max(AHEAD, BEHIND); d++) {
      if (d <= AHEAD) want.push(c + d);
      if (d > 0 && d <= BEHIND) want.push(c - d);
    }
    want.forEach(make);
    Array.from(vids.keys()).forEach((i) => {
      if (i < c - BEHIND || i > c + AHEAD) drop(i);
    });
  }

  function afterFrame(v, cb) {
    let done = false;
    const once = () => {
      if (!done) {
        done = true;
        cb();
      }
    };
    if ("requestVideoFrameCallback" in v) v.requestVideoFrameCallback(once);
    setTimeout(once, 300);
  }

  function go(i, remote) {
    i = Math.max(0, Math.min(N - 1, i));
    if (i === cur) return;
    const mine = ++token;
    cur = i;
    if (!remote) send({ t: "go", i });
    arrange(i);
    updatePresenter();
    const v = vids.get(i);
    vids.forEach((o) => {
      if (o !== v) {
        if (o.classList.contains("top")) {
          o.classList.remove("top");
          o.classList.add("vis");
        }
        o.pause();
      }
    });
    let started = false;
    const start = () => {
      if (started || mine !== token) return;
      started = true;
      v.classList.add("top");
      const p = v.play();
      if (p && p.catch) p.catch(() => {});
      afterFrame(v, () => {
        if (mine === token)
          vids.forEach((o) => {
            if (o !== v) o.classList.remove("vis", "top");
          });
      });
    };
    const ready = () => v.readyState >= 2 && !v.seeking;
    if (v.currentTime !== 0) {
      try {
        v.currentTime = 0;
      } catch (e) {}
    }
    if (ready()) start();
    else {
      ["seeked", "loadeddata", "canplay"].forEach((ev) =>
        v.addEventListener(ev, () => {
          if (ready()) start();
        })
      );
      setTimeout(start, 4000);
    }
    history.replaceState(null, "", "#" + (i + 1));
    bar.style.width = (100 * (i + 1)) / N + "%";
  }

  const next = () => go(cur + 1);
  const prev = () => go(cur - 1);
  function setPaused(p) {
    const v = vids.get(cur);
    if (!v) return;
    if (p) v.pause();
    else v.play().catch(() => {});
  }
  function toggle() {
    const v = vids.get(cur);
    if (!v) return;
    const p = !v.paused;
    setPaused(p);
    send({ t: "pause", p });
  }
  let blackOn = false;
  function toggleBlack() {
    if (PRES) {
      send({ t: "black" });
      blackOn = !blackOn;
      document.getElementById("bblack").style.borderColor = blackOn ? "#ffb347" : "";
    } else document.getElementById("black").classList.toggle("on");
  }

  const pv = PRES ? document.querySelector("#pnext video") : null;
  let pvSrc = "";
  function beatIndexOf(i) {
    let b = null;
    beats.forEach((x) => {
      if (x.i <= i) b = x;
    });
    return b;
  }
  function updatePresenter() {
    if (!PRES) return;
    const b = beatIndexOf(cur);
    const nb = beats.find((x) => x.i > cur);
    document.getElementById("pbeat").textContent = b ? "Beat " + b.n + ": " + (TITLES[b.n] || "") : "";
    document.getElementById("pcount").textContent = "slide " + (cur + 1) + " of " + N;
    document.getElementById("pnextbeat").textContent = nb ? "next beat: " + nb.n + " – " + (TITLES[nb.n] || "") : "last beat";
    const nxt = cur + 1 < N ? SLIDES[cur + 1].f : "";
    if (nxt !== pvSrc) {
      pvSrc = nxt;
      if (nxt) {
        pv.style.visibility = "visible";
        pv.src = mediaUrl(nxt);
        pv.addEventListener(
          "loadedmetadata",
          () => {
            pv.currentTime = Math.max(0, pv.duration - 0.05);
          },
          { once: true }
        );
      } else {
        pv.style.visibility = "hidden";
        pv.removeAttribute("src");
        pv.load();
      }
    }
  }
  if (PRES) {
    const t0 = { v: Date.now() };
    const fmt = (s) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
    setInterval(() => {
      document.getElementById("ptimer").textContent = fmt((Date.now() - t0.v) / 1000);
      document.getElementById("pclock").textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    }, 500);
    document.getElementById("ptimer").onclick = () => {
      t0.v = Date.now();
    };
  }

  const beats = SLIDES.map((s, i) => ({ n: s.beat, i })).filter((b) => b.n !== null);
  let menu = null;
  let input = null;
  const buttons = [];
  function currentBeat() {
    let best = null;
    beats.forEach((b) => {
      if (b.i <= cur) best = b.n;
    });
    return best;
  }
  function closeMenu() {
    if (menu) menu.classList.remove("open");
    menuOpen = false;
  }
  function jumpBeat(n) {
    const b = beats.find((x) => x.n === n);
    if (!b) return false;
    closeMenu();
    go(b.i);
    return true;
  }
  function build() {
    menu = document.createElement("div");
    menu.id = "beat-menu";
    const panel = document.createElement("div");
    panel.className = "panel";
    panel.innerHTML = "<h2>Jump to a beat</h2>";
    input = document.createElement("input");
    input.placeholder = "type a beat number and press Enter   (s123 = slide number)";
    const grid = document.createElement("div");
    grid.className = "grid";
    beats.forEach((b) => {
      const el = document.createElement("button");
      el.dataset.n = b.n;
      el.innerHTML = "<b>" + b.n + "</b> " + (TITLES[b.n] || "");
      el.onclick = () => jumpBeat(b.n);
      grid.appendChild(el);
      buttons.push(el);
    });
    panel.appendChild(input);
    panel.appendChild(grid);
    const hint = document.createElement("div");
    hint.className = "hint";
    hint.textContent = "Enter: go   |   Esc: close   |   the orange outline is where you are now";
    panel.appendChild(hint);
    menu.appendChild(panel);
    menu.addEventListener("mousedown", (e) => {
      if (e.target === menu) closeMenu();
    });
    input.addEventListener("input", () => {
      const v = input.value.trim();
      buttons.forEach((b) => b.classList.toggle("hit", v !== "" && b.dataset.n === v));
    });
    input.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Escape") {
        closeMenu();
        return;
      }
      if (e.key !== "Enter") return;
      const v = input.value
        .trim()
        .toLowerCase()
        .replace(/^beat\s*/, "");
      if (/^s\d+$/.test(v)) {
        closeMenu();
        go(parseInt(v.slice(1), 10) - 1);
        return;
      }
      if (/^\d+$/.test(v)) jumpBeat(parseInt(v, 10));
    });
    document.body.appendChild(menu);
  }
  function openMenu() {
    if (!menu) build();
    const cb = currentBeat();
    buttons.forEach((b) => {
      b.classList.toggle("here", cb !== null && b.dataset.n === String(cb));
      b.classList.remove("hit");
    });
    input.value = "";
    menu.classList.add("open");
    menuOpen = true;
    setTimeout(() => input.focus(), 30);
  }

  document.addEventListener("keydown", (e) => {
    if (menuOpen || e.ctrlKey || e.metaKey || e.altKey) return;
    switch (e.key) {
      case "ArrowRight":
      case "ArrowDown":
      case "PageDown":
      case "Enter":
      case "n":
      case "N":
        e.preventDefault();
        next();
        break;
      case "ArrowLeft":
      case "ArrowUp":
      case "PageUp":
      case "Backspace":
        e.preventDefault();
        prev();
        break;
      case "p":
      case "P":
        if (!PRES) openPresenter();
        break;
      case " ":
        e.preventDefault();
        toggle();
        break;
      case "Home":
        e.preventDefault();
        go(0);
        break;
      case "End":
        e.preventDefault();
        go(N - 1);
        break;
      case "g":
      case "G":
        e.preventDefault();
        openMenu();
        break;
      case "f":
      case "F":
        if (PRES) break;
        if (document.fullscreenElement) document.exitFullscreen();
        else document.documentElement.requestFullscreen().catch(() => {});
        break;
      case "b":
      case "B":
      case ".":
        toggleBlack();
        break;
      case "s":
      case "S":
        document.body.classList.toggle("showbar");
        break;
      case "Escape":
        if (document.fullscreenElement) document.exitFullscreen();
        break;
    }
  });
  function openPresenter() {
    if (peer && !peer.closed) {
      peer.focus();
      return;
    }
    peer = window.open(location.pathname + "?presenter=1#" + (cur + 1), "lecture_presenter", "popup=yes,width=1280,height=800");
    if (!peer) warn("the browser blocked the presenter window: allow pop-ups for this page and press P again");
  }
  window.addEventListener("message", (e) => {
    const m = e.data;
    if (!m || m.lecture !== 1) return;
    if (e.source) peer = e.source;
    if (m.t === "go") go(m.i, true);
    else if (m.t === "pause") setPaused(m.p);
    else if (m.t === "black") {
      if (!PRES) document.getElementById("black").classList.toggle("on");
    } else if (m.t === "hello" && !PRES) send({ t: "go", i: cur });
  });
  if (PRES) {
    document.getElementById("bprev").onclick = prev;
    document.getElementById("bnext").onclick = next;
    document.getElementById("bmenu").onclick = openMenu;
    document.getElementById("bblack").onclick = toggleBlack;
    send({ t: "hello" });
  }
  let idleT = null;
  document.addEventListener("mousemove", () => {
    document.body.classList.remove("idle");
    clearTimeout(idleT);
    idleT = setTimeout(() => document.body.classList.add("idle"), 1800);
  });
  idleT = setTimeout(() => document.body.classList.add("idle"), 1800);

  const h = parseInt((location.hash || "").slice(1), 10);
  go(Number.isFinite(h) ? h - 1 : 0);
  window.lecture = { go, next, prev, N };
})();
