(function () {
  "use strict";
  const E = window.SoloEngine;
  const root = document.getElementById("solo-root");
  if (!E || !root) return;

  const cardBase = root.dataset.cards || "/assets/img/solo/";
  const BOT_NAMES = ["Nell", "Otto", "Ives", "Marlow"];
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
  let myOffers = null;
  let pendingCall = null;
  let soundOn = localStorage.getItem("solo-sound") !== "off";
  let audioCtx = null;
  let lastLog = "";
  let lastTrick = 0;
  let prevPoints = [];
  let botTimer = null;
  let helloTimer = null;
  let bc = null;
  let mqttClient = null;
  let relayOn = false;
  const seen = new Set();

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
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

  function blip(freqs, dur) {
    if (!soundOn) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const now = audioCtx.currentTime;
    freqs.forEach(function (f, i) {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = "triangle";
      o.frequency.value = f;
      const t0 = now + i * 0.06;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.05, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g);
      g.connect(audioCtx.destination);
      o.start(t0);
      o.stop(t0 + dur);
    });
  }

  function topic() {
    return "coopersolo/v1/" + code;
  }

  function send(msg) {
    msg.id = msg.id || pid + "-" + Date.now() + "-" + Math.random().toString(36).slice(2);
    msg.from = pid;
    msg.code = code;
    if (bc) bc.postMessage(msg);
    if (mqttClient && relayOn) {
      try {
        mqttClient.publish(topic(), JSON.stringify(msg));
      } catch (err) {}
    }
  }

  function onPacket(msg) {
    if (!msg || msg.from === pid || msg.code !== code || seen.has(msg.id)) return;
    seen.add(msg.id);
    if (msg.kind === "hello") return onHello(msg);
    if (msg.kind === "act") return onAct(msg);
    if (msg.kind === "state") return onState(msg);
    if (msg.kind === "reject" && msg.to === pid) {
      clearInterval(helloTimer);
      paintGate(msg.error || "Couldn't join that table.");
    }
    if (msg.kind === "bye") return onBye(msg);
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
        clientId: "solo" + pid.slice(0, 10),
        clean: true,
        connectTimeout: 5000,
        reconnectPeriod: 2500,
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
    if (known >= 0) return broadcast();
    if (match.phase !== "lobby") return send({ kind: "reject", to: msg.pid, error: "That table has already dealt." });
    if (match.players.length >= 6) return send({ kind: "reject", to: msg.pid, error: "That table is full (6)." });
    const name =
      String(msg.name || "Guest")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 18) || "Guest";
    match.players.push({ name: name, points: 0, bot: false, pid: msg.pid, away: false });
    broadcast();
  }

  function onAct(msg) {
    if (!isHost || !match) return;
    const seat = match.players.findIndex(function (p) {
      return p.pid === msg.from;
    });
    if (seat < 0 || !msg.action || msg.action.seat !== seat) return;
    if (msg.action.type === "deal" && seat !== 0) return;
    const err = E.act(match, msg.action);
    if (err) send({ kind: "toast", to: msg.from, error: err });
    else broadcast();
  }

  function onBye(msg) {
    if (!isHost || !match) return;
    const seat = match.players.findIndex(function (p) {
      return p.pid === msg.from;
    });
    if (seat < 0) return;
    if (match.phase === "lobby") {
      match.players.splice(seat, 1);
    } else {
      match.players[seat].away = true;
    }
    broadcast();
  }

  function onState(msg) {
    if (isHost || !msg.snap) return;
    view = msg.snap.pub;
    mySeat = view.players.findIndex(function (p) {
      return p.pid === pid;
    });
    if (mySeat >= 0) clearInterval(helloTimer);
    const hands = msg.snap.hands || [];
    myHand = mySeat >= 0 && hands[mySeat] ? hands[mySeat] : [];
    myOffers = msg.snap.offers ? msg.snap.offers[mySeat] : null;
    sounds(view);
    paint();
  }

  function broadcast() {
    view = E.publicState(match);
    const offers = {};
    if (match.turn != null) {
      if (match.phase === "bid") offers[match.turn] = { kind: "bid", items: E.legalBids(match, match.turn) };
      if (match.phase === "call") offers[match.bidder] = { kind: "call", items: E.legalCalls(match) };
      if (match.phase === "trump") {
        offers[match.turn] = {
          kind: "suit",
          items: E.SUITS.filter(function (s) {
            return (match.hands[match.turn] || []).some(function (c) {
              return c.suit === s;
            });
          }),
        };
      }
    }
    myOffers = offers[0] || null;
    mySeat = 0;
    myHand = (match.hands && match.hands[0]) || [];
    send({ kind: "state", snap: { pub: view, hands: match.hands, offers: offers } });
    sounds(view);
    paint();
    scheduleBot();
  }

  function sounds(next) {
    const line = (next.log || []).slice(-1)[0] || "";
    if (line && line !== lastLog) {
      if (/takes the trick/.test(line)) blip([523, 659, 784], 0.18);
      else if (/bids|deals|names|calls|goes through|stops|Made|Set|loser/.test(line)) blip([440], 0.08);
      else blip([620], 0.05);
    }
    lastLog = line;
    lastTrick = (next.trick || []).length;
  }

  function scheduleBot() {
    clearTimeout(botTimer);
    if (!isHost || !match) return;
    const seat = match.turn;
    const auto = match.phase === "scored";
    const actor = seat != null ? match.players[seat] : null;
    const away = actor && (actor.bot || actor.away);
    if (!away && !auto) return;
    botTimer = setTimeout(runAutomatic, auto ? 2200 : 480);
  }

  function runAutomatic() {
    if (!isHost || !match) return;
    if (match.phase === "scored") {
      E.act(match, { seat: 0, type: "deal" });
      return broadcast();
    }
    const seat = match.turn;
    const actor = match.players[seat];
    if (!actor || (!actor.bot && !actor.away)) return;
    let action = null;
    if (match.phase === "bid") {
      const bids = E.legalBids(match, seat);
      const bid = bids.indexOf("pass") === -1 ? bids[0] : "pass";
      action = { seat: seat, type: "bid", bid: bid };
    } else if (match.phase === "are-they") action = { seat: seat, type: "yes", yes: true };
    else if (match.phase === "frock-nolo") action = { seat: seat, type: "choice", choice: "clubs" };
    else if (match.phase === "trump") {
      const suit = E.SUITS.find(function (s) {
        return (match.hands[seat] || []).some(function (c) {
          return c.suit === s;
        });
      });
      action = { seat: seat, type: "trump", suit: suit };
    } else if (match.phase === "call") {
      const call = (E.legalCalls(match) || [])[0];
      if (call && call.unknown) call.cardId = match.hands[seat][0].id;
      action = { seat: seat, type: "call", call: call };
    } else if (match.phase === "play") {
      const legal = E.legalPlays(match, seat);
      action = { seat: seat, type: "play", cardId: legal[legal.length - 1] };
    } else if (match.phase === "go-through") action = { seat: seat, type: "go", go: false };
    if (!action) return;
    const err = E.act(match, action);
    if (err) return note(err);
    broadcast();
  }

  function submit(action) {
    if (isHost) {
      const err = E.act(match, action);
      if (err) return note(err);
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

  function cardButton(c, playable, extra) {
    const file = E.fileName(c);
    const cls = "solo-card" + (playable ? " solo-card-playable" : "") + (c.wild ? " solo-card-wild" : "") + (extra || "");
    const style = file ? " style=\"background-image:url('" + cardBase + file + "')\"" : "";
    const label = E.label(c);
    return (
      '<button type="button" class="' +
      cls +
      '" data-card="' +
      esc(c.id) +
      '"' +
      style +
      (playable ? "" : " disabled") +
      ' aria-label="' +
      esc(label) +
      '">' +
      (c.wild ? esc(label) : "") +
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

  function paintGate(error) {
    const preset = normalizeCode(new URLSearchParams(location.search).get("table") || "").toUpperCase();
    root.innerHTML =
      '<div class="solo-gate">' +
      '<p class="solo-kicker">Trick-taking · one loser</p>' +
      '<p class="solo-lead">Host a table, share the code, and deal. Four play each hand. The last player under 26 loses.</p>' +
      (error ? '<p class="solo-status">' + esc(error) + "</p>" : '<p class="solo-status"></p>') +
      '<div class="solo-forms">' +
      '<form class="solo-panel" id="solo-host">' +
      "<h2>Host</h2>" +
      '<label for="solo-host-name">Your name</label><input id="solo-host-name" type="text" maxlength="18" required value="Cooper">' +
      '<label for="solo-host-code">Table code</label><input id="solo-host-code" type="text" maxlength="16" required value="' +
      esc(suggestCode()) +
      '">' +
      '<button class="solo-btn solo-btn-solid" type="submit">Open the table</button></form>' +
      '<form class="solo-panel" id="solo-join">' +
      "<h2>Join</h2>" +
      '<label for="solo-join-name">Your name</label><input id="solo-join-name" type="text" maxlength="18" required>' +
      '<label for="solo-join-code">Code</label><input id="solo-join-code" type="text" maxlength="16" required value="' +
      esc(preset) +
      '">' +
      '<button class="solo-btn solo-btn-solid" type="submit">Sit down</button></form></div>' +
      '<details class="solo-rules"><summary>How a hand works</summary><p>Bid once, clockwise from the dealer\'s left. Higher bids replace lower ones. Frock and wedding call a partner and need 5 tricks. Solo and grando need 5 alone. Nolo and updibuck take none. The du bids take all eight. Win the first five in a row and you may go through for two more points.</p></details></div>';
    root.querySelector("#solo-host").onsubmit = function (ev) {
      ev.preventDefault();
      const name = root.querySelector("#solo-host-name").value.trim();
      const next = normalizeCode(root.querySelector("#solo-host-code").value);
      if (!name || next.length < 3) return note("Use a name and a code of at least 3 letters.");
      openTable(name, next, true);
    };
    root.querySelector("#solo-join").onsubmit = function (ev) {
      ev.preventDefault();
      const name = root.querySelector("#solo-join-name").value.trim();
      const next = normalizeCode(root.querySelector("#solo-join-code").value);
      if (!name || next.length < 3) return note("Use a name and the table code.");
      openTable(name, next, false);
    };
  }

  function openTable(name, next, host) {
    myName = name.slice(0, 18);
    code = next;
    isHost = host;
    history.replaceState(null, "", location.pathname + "?table=" + code.toUpperCase());
    connectTransports();
    if (isHost) {
      match = E.createMatch([myName]);
      match.players[0].pid = pid;
      broadcast();
    } else {
      view = { phase: "lobby", players: [], log: ["Asking for a seat…"] };
      send({ kind: "hello", name: myName, pid: pid });
      clearInterval(helloTimer);
      helloTimer = setInterval(function () {
        if (mySeat >= 0) return clearInterval(helloTimer);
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
    if (view.phase === "lobby") return paintLobby();
    paintTable();
  }

  function paintLobby() {
    const players = view.players || [];
    const mine = players.findIndex(function (p) {
      return p.pid === pid;
    });
    root.innerHTML =
      '<div class="solo-lobby"><div class="solo-bar"><div><p class="solo-kicker">Table</p><div class="solo-code">' +
      esc(code.toUpperCase()) +
      '</div><p class="solo-status">' +
      esc(relayLabel()) +
      '</p></div><div><button type="button" class="solo-btn" id="solo-copy">Copy invite</button>' +
      '<button type="button" class="solo-btn" id="solo-sound">' +
      (soundOn ? "Sound on" : "Sound off") +
      '</button><button type="button" class="solo-btn" id="solo-leave">Leave</button></div></div>' +
      '<ul class="solo-roster">' +
      players
        .map(function (p, i) {
          return (
            "<li><span>" + esc(p.name) + (p.bot ? " · practice" : "") + (i === mine ? " · you" : "") + "</span><span>seat " + (i + 1) + "</span></li>"
          );
        })
        .join("") +
      "</ul>" +
      (isHost
        ? '<div class="solo-actions"><button type="button" class="solo-btn" id="solo-bots">Fill with practice players</button><button type="button" class="solo-btn solo-btn-solid" id="solo-start"' +
          (players.length >= 4 ? "" : " disabled") +
          ">Deal the first hand</button></div>"
        : '<p class="solo-note">Waiting for the host to deal. Need 4 to 6 at the table.</p>') +
      "</div>";
    bindChrome();
    const bots = root.querySelector("#solo-bots");
    const start = root.querySelector("#solo-start");
    if (bots) bots.onclick = fillBots;
    if (start)
      start.onclick = function () {
        const err = E.act(match, { seat: 0, type: "deal" });
        if (err) return note(err);
        blip([392, 523, 659], 0.16);
        broadcast();
      };
  }

  function fillBots() {
    let n = 0;
    while (match.players.length < 4 && n < BOT_NAMES.length) {
      match.players.push({ name: BOT_NAMES[n], points: 0, bot: true, pid: "bot-" + n, away: false });
      n += 1;
    }
    broadcast();
  }

  function bindChrome() {
    const copy = root.querySelector("#solo-copy");
    const sound = root.querySelector("#solo-sound");
    const leave = root.querySelector("#solo-leave");
    if (copy) {
      copy.onclick = function () {
        const link = location.origin + location.pathname + "?table=" + code.toUpperCase();
        const text = "Solo table " + code.toUpperCase() + " — " + link;
        if (navigator.clipboard) navigator.clipboard.writeText(text);
        note("Invite copied.");
      };
    }
    if (sound) {
      sound.onclick = function () {
        soundOn = !soundOn;
        localStorage.setItem("solo-sound", soundOn ? "on" : "off");
        paint();
      };
    }
    if (leave) {
      leave.onclick = function () {
        send({ kind: "bye" });
        clearTimeout(botTimer);
        clearInterval(helloTimer);
        if (bc) bc.close();
        if (mqttClient) mqttClient.end(true);
        bc = null;
        mqttClient = null;
        match = null;
        view = null;
        isHost = false;
        mySeat = -1;
        paintGate();
      };
    }
  }

  function posClass(seat) {
    const active = view.active || [];
    if (active.indexOf(seat) === -1) return "";
    const pivot = active.indexOf(mySeat) >= 0 ? mySeat : active[0];
    const rot = active.indexOf(pivot);
    const k = (active.indexOf(seat) - rot + 4) % 4;
    return ["solo-seat-south", "solo-seat-west", "solo-seat-north", "solo-seat-east"][k];
  }

  function paintTable() {
    const players = view.players || [];
    const active = view.active || [];
    const legal = isHost && match && match.turn === mySeat ? playsFor(mySeat) : guestLegal();
    const hand = sorted(view.reveal && view.hands && view.hands[mySeat] ? view.hands[mySeat] : myHand || []);
    const seats = active
      .map(function (seat) {
        const p = players[seat];
        if (!p) return "";
        const backs =
          view.reveal && view.hands && view.hands[seat] && seat !== mySeat
            ? miniCards(view.hands[seat])
            : seat === mySeat
              ? ""
              : backsHtml(view.counts ? view.counts[seat] : 0);
        return (
          '<div class="solo-seat ' +
          posClass(seat) +
          '"><div class="solo-seat-name">' +
          esc(p.name) +
          (view.dealer === seat ? " · dealer" : "") +
          "</div>" +
          backs +
          "<small>" +
          ((view.tricks && view.tricks[seat]) || 0) +
          " tricks</small></div>"
        );
      })
      .join("");
    const trick = (view.trick || [])
      .map(function (play, i) {
        const c = play.card;
        const file = E.fileName(c);
        const tilt = [-6, 3, -2, 5][i];
        const img = file
          ? '<div class="solo-trick-card" style="--tilt:' + tilt + "deg;background-image:url('" + cardBase + file + "')\"></div>"
          : '<div class="solo-trick-card solo-card-wild" style="--tilt:' + tilt + 'deg">' + esc(E.label(c)) + "</div>";
        return "<figure>" + img + "<figcaption>" + esc(players[play.seat] ? players[play.seat].name : "") + "</figcaption></figure>";
      })
      .join("");
    root.innerHTML =
      '<div class="solo-table"><div class="solo-bar"><div><p class="solo-kicker">Table ' +
      esc(code.toUpperCase()) +
      '</p><p class="solo-status"></p></div><div><button type="button" class="solo-btn" id="solo-sound">' +
      (soundOn ? "Sound on" : "Sound off") +
      '</button><button type="button" class="solo-btn" id="solo-leave">Leave</button></div></div>' +
      '<div class="solo-rail">' +
      players
        .map(function (p, i) {
          const pop = prevPoints[i] != null && prevPoints[i] !== p.points ? " solo-score-pop" : "";
          const turn = view.turn === i ? " solo-turn" : "";
          const sitting = active.indexOf(i) === -1 && view.phase !== "done";
          return (
            '<div class="solo-score' +
            pop +
            turn +
            '"><strong>' +
            esc(p.name) +
            (p.out ? " · out" : "") +
            "</strong><b>" +
            p.points +
            "</b><small>" +
            (sitting ? "sitting this hand" : view.bidder === i ? "declarer" : view.partnerSeat === i ? "partner" : "of 26") +
            '</small><div class="solo-meter"><span style="width:' +
            Math.min(100, (p.points / 26) * 100) +
            '%"></span></div></div>'
          );
        })
        .join("") +
      '</div><div class="solo-felt">' +
      seats +
      '<div class="solo-trick">' +
      (trick || "") +
      "</div>" +
      banner() +
      '</div><div class="solo-dock"><div class="solo-hand">' +
      hand
        .map(function (c) {
          const playable = !!pendingCall
            ? !c.wild && pendingCall.unknown
            : legal.indexOf(c.id) !== -1 && view.phase === "play" && view.turn === mySeat;
          return cardButton(c, playable || (!!pendingCall && pendingCall.unknown));
        })
        .join("") +
      "</div>" +
      '<div class="solo-actions">' +
      actionsHtml() +
      "</div>" +
      (view.contract === "updibuck" ? '<p class="solo-note">Updibuck — hands are face up, and nobody talks.</p>' : "") +
      '<ul class="solo-log">' +
      (view.log || [])
        .slice(-5)
        .map(function (line) {
          return "<li>" + esc(line) + "</li>";
        })
        .join("") +
      "</ul></div></div>";
    prevPoints = players.map(function (p) {
      return p.points;
    });
    bindChrome();
    root.querySelectorAll(".solo-card").forEach(function (btn) {
      btn.onclick = function () {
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
        submit({ seat: mySeat, type: "bid", bid: btn.getAttribute("data-bid") });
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
  }

  function miniCards(hand) {
    return (
      '<div class="solo-backs">' +
      hand
        .map(function (c) {
          const file = E.fileName(c);
          if (!file) return '<div class="solo-back"></div>';
          return '<div class="solo-back" style="background-image:url(\'' + cardBase + file + "');background-size:cover\"></div>";
        })
        .join("") +
      "</div>"
    );
  }

  function backsHtml(n) {
    let html = '<div class="solo-backs">';
    for (let i = 0; i < Math.min(n || 0, 8); i++) html += '<div class="solo-back"></div>';
    return html + "</div>";
  }

  function playsFor(seat) {
    if (!match || view.phase !== "play") return [];
    return E.legalPlays(match, seat);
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
    const call = view.partnerCall;
    if (call && followers.length) {
      const called = followers.filter(function (c) {
        return !c.wild && c.rank === call.rank && c.suit === call.suit;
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
    if (view.phase === "done") {
      const loser = view.players[view.loser];
      return '<div class="solo-banner"><strong>' + esc(loser ? loser.name : "Someone") + " loses.</strong><p>Everyone else reached 26.</p></div>";
    }
    if (view.phase === "misdeal") return '<div class="solo-banner"><strong>Misdeal.</strong><p>Have a look, then deal again.</p></div>';
    if (view.phase === "scored" && view.last) {
      return (
        '<div class="solo-banner"><strong>' +
        (view.last.success ? "Made." : "Set.") +
        "</strong><p>" +
        esc(E.BID_INFO[view.last.contract].label) +
        " for " +
        view.last.points +
        ".</p></div>"
      );
    }
    if (view.forcedThrough) return '<div class="solo-banner"><strong>Going through.</strong><p>The partner card was still out.</p></div>';
    return "";
  }

  function actionsHtml() {
    if (view.turn !== mySeat && view.phase !== "misdeal" && view.phase !== "scored" && view.phase !== "done") {
      const who = view.players[view.turn];
      return '<p class="solo-note">' + esc(who ? who.name : "Someone") + " to play.</p>";
    }
    if (view.phase === "bid") {
      const bids = (myOffers && myOffers.kind === "bid" && myOffers.items) || (isHost ? E.legalBids(match, mySeat) : []);
      return bids
        .map(function (id) {
          const info = E.BID_INFO[id];
          return '<button type="button" class="solo-chip" data-bid="' + id + '"><b>' + esc(info.points) + "</b>" + esc(info.label) + "</button>";
        })
        .join("");
    }
    if (view.phase === "are-they")
      return '<button type="button" class="solo-btn solo-btn-solid" id="solo-yes">Yes — clubs</button><button type="button" class="solo-btn" id="solo-no">No</button>';
    if (view.phase === "frock-nolo")
      return '<button type="button" class="solo-btn solo-btn-solid" id="solo-clubs">Take the club frock</button><button type="button" class="solo-btn" id="solo-nolo">Let the nolo stand</button>';
    if (view.phase === "trump") {
      const suits = (myOffers && myOffers.items) || E.SUITS;
      const mark = { c: "♣", s: "♠", h: "♥", d: "♦" };
      return suits
        .map(function (s) {
          return '<button type="button" class="solo-btn" data-suit="' + s + '">' + mark[s] + " " + esc(E.SUIT_NAME[s]) + "</button>";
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
    if (view.phase === "misdeal" && isHost) return '<button type="button" class="solo-btn solo-btn-solid" id="solo-again">Deal again</button>';
    if (view.phase === "scored" && isHost) return '<button type="button" class="solo-btn solo-btn-solid" id="solo-again">Next hand</button>';
    if (view.phase === "play" && view.turn === mySeat) {
      const following = view.trick && view.trick.length;
      return '<p class="solo-note">' + (following ? "Follow suit when you can." : "Your lead.") + "</p>";
    }
    if (view.phase === "done") return "";
    return "";
  }

  document.addEventListener("keydown", function (ev) {
    if (!view || view.phase !== "play" || view.turn !== mySeat) return;
    if (ev.target && /input|textarea/i.test(ev.target.tagName)) return;
    const n = Number(ev.key);
    if (!n) return;
    const buttons = root.querySelectorAll(".solo-card-playable");
    const btn = buttons[n - 1];
    if (btn) btn.click();
  });

  const params = new URLSearchParams(location.search);
  if (params.get("table")) paintGate();
  else paintGate();
})();
