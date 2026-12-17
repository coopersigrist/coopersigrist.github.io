const assert = require("assert");
const E = require("./engine.js");

function rngOf(seed) {
  let s = seed >>> 0;
  return function () {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function playAllPass(match) {
  while (match.phase === "bid") {
    const err = E.act(match, { seat: match.turn, type: "bid", bid: "pass" });
    assert.strictEqual(err, null);
  }
}

function ids(n) {
  return n;
}

(function deal() {
  const match = E.createMatch(["A", "B", "C", "D"]);
  assert.strictEqual(E.startHand(match, rngOf(1)), null);
  const seen = {};
  match.active.forEach(function (seat) {
    assert.strictEqual(match.hands[seat].length, 8);
    match.hands[seat].forEach(function (c) {
      assert.ok(!seen[c.id]);
      seen[c.id] = true;
    });
  });
  assert.strictEqual(Object.keys(seen).length, 32);
  assert.strictEqual(match.turn, 1);
  assert.deepStrictEqual(match.bidOrder, [1, 2, 3, 0]);
})();

(function fivePlayerWindow() {
  const players = ["A", "B", "C", "D", "E"].map(function (name) {
    return { name: name, points: 0 };
  });
  assert.deepStrictEqual(E.activeSeats(players, 0), [1, 2, 3, 4]);
  assert.deepStrictEqual(E.activeSeats(players, 4), [0, 1, 2, 3]);
  players[4].points = 26;
  assert.deepStrictEqual(E.activeSeats(players, 4), [0, 1, 2, 3]);
  players[0].points = 26;
  players[1].points = 26;
  players[4].points = 0;
  assert.deepStrictEqual(E.activeSeats(players, 0), [0, 1, 2, 3]);
})();

(function dealersSitTogether() {
  const six = ["A", "B", "C", "D", "E", "F"].map(function (name) {
    return { name: name, points: 0 };
  });
  assert.deepStrictEqual(E.activeSeats(six, 0), [2, 3, 4, 5]);
  assert.deepStrictEqual(E.activeSeats(six, 5), [1, 2, 3, 4]);
  const seven = ["A", "B", "C", "D", "E", "F", "G"].map(function (name) {
    return { name: name, points: 0 };
  });
  assert.deepStrictEqual(E.activeSeats(seven, 0), [3, 4, 5, 6]);
  assert.deepStrictEqual(E.activeSeats(seven, 4), [0, 1, 2, 3]);
  six[2].points = 26;
  assert.deepStrictEqual(E.activeSeats(six, 0), [1, 3, 4, 5]);
})();

(function trumpOrder() {
  const qc = E.card("qc");
  const seven = E.card("7h");
  const qs = E.card("qs");
  const ah = E.card("ah");
  const qh = E.card("qh");
  const ac = E.card("ac");
  const eight = E.card("8h");
  assert.ok(E.strength(qc, "h", "c", null) > E.strength(seven, "h", "c", null));
  assert.ok(E.strength(seven, "h", "c", null) > E.strength(qs, "h", "c", null));
  assert.ok(E.strength(qs, "h", "c", null) > E.strength(ah, "h", "c", null));
  assert.ok(E.strength(ah, "h", "c", null) > E.strength(qh, "h", "c", null));
  assert.ok(E.strength(eight, "h", "c", null) > E.strength(ac, "h", "c", null));
  assert.strictEqual(E.effectiveSuit(qc, "h"), "h");
  assert.strictEqual(E.effectiveSuit(qc, null), "c");
  assert.ok(E.strength(E.card("ac"), null, "c", null) > E.strength(E.card("ah"), null, "c", null));
})();

(function queensForceWeddingOrHigher() {
  const match = E.createMatch(["A", "B", "C", "D"]);
  E.startHand(match, rngOf(3));
  match.hands[1] = ["qc", "qs", "7h", "8h", "9h", "th", "jh", "kh"].map(E.card);
  const bids = E.legalBids(match, 1);
  assert.ok(bids.indexOf("pass") === -1);
  assert.ok(bids.indexOf("frock") === -1);
  assert.ok(bids.indexOf("nolo") === -1);
  assert.ok(bids.indexOf("wedding") !== -1);
  assert.strictEqual(E.act(match, { seat: 1, type: "bid", bid: "pass" }), "That bid isn't available.");
  assert.strictEqual(E.act(match, { seat: 1, type: "bid", bid: "wedding" }), null);
})();

(function frockThenNoloAsks() {
  const match = E.createMatch(["A", "B", "C", "D"]);
  E.startHand(match, rngOf(4));
  match.hands = [
    ["7d", "8d", "9d", "td", "jd", "qd", "kd", "ad"],
    ["7c", "8h", "9s", "th", "jh", "qh", "kh", "9d"],
    ["ac", "8d", "9h", "ts", "js", "qs", "ks", "8s"],
    ["7h", "7s", "8c", "9c", "tc", "jc", "kc", "ad"],
  ].map(function (h) {
    return h.map(E.card);
  });
  assert.strictEqual(E.act(match, { seat: 1, type: "bid", bid: "frock" }), null);
  assert.strictEqual(E.act(match, { seat: 2, type: "bid", bid: "nolo" }), null);
  assert.strictEqual(E.act(match, { seat: 3, type: "bid", bid: "pass" }), null);
  assert.strictEqual(E.act(match, { seat: 0, type: "bid", bid: "pass" }), null);
  assert.strictEqual(match.phase, "frock-nolo");
  assert.strictEqual(E.act(match, { seat: 1, type: "choice", choice: "clubs" }), null);
  assert.strictEqual(match.contract, "club-frock");
  assert.strictEqual(match.trump, "c");
  assert.strictEqual(match.phase, "call");
})();

(function clubFrockAsksAreThey() {
  const match = E.createMatch(["A", "B", "C", "D"]);
  E.startHand(match, rngOf(5));
  match.hands = [[], [], [], []];
  match.hands[1] = ["7c", "8d", "9d", "td", "jd", "qd", "kd", "ad"].map(E.card);
  match.hands[2] = ["qc", "8h", "9h", "th", "jh", "qh", "kh", "ah"].map(E.card);
  match.turn = 1;
  match.bidOrder = [1, 2, 3, 0];
  match.bidIndex = 0;
  match.phase = "bid";
  assert.strictEqual(E.act(match, { seat: 1, type: "bid", bid: "frock" }), null);
  assert.strictEqual(E.act(match, { seat: 2, type: "bid", bid: "club-frock" }), null);
  assert.strictEqual(match.phase, "are-they");
  assert.strictEqual(E.act(match, { seat: 1, type: "yes", yes: false }), null);
  assert.strictEqual(match.contract, "club-frock");
  assert.strictEqual(match.bidder, 2);
})();

(function followSuitAndQueens() {
  const match = E.createMatch(["A", "B", "C", "D"]);
  match.dealer = 0;
  match.active = [0, 1, 2, 3];
  match.hands = [
    ["ah", "7c"],
    ["qc", "7d"],
    ["kh", "8d"],
    ["9h", "8c"],
  ].map(function (h) {
    return h.map(E.card);
  });
  match.phase = "play";
  match.contract = "solo";
  match.trump = "h";
  match.bidder = 0;
  match.tricks = [0, 0, 0, 0];
  match.trick = [];
  match.turn = 0;
  match.tricksPlayed = 0;
  match.log = [];
  match.players.forEach(function (p) {
    p.points = 0;
  });
  assert.strictEqual(E.act(match, { seat: 0, type: "play", cardId: "ah" }), null);
  assert.deepStrictEqual(E.legalPlays(match, 1), ["qc"]);
  assert.strictEqual(E.act(match, { seat: 1, type: "play", cardId: "7d" }), "You can't play that card.");
  assert.strictEqual(E.act(match, { seat: 1, type: "play", cardId: "qc" }), null);
})();

(function calledAceMustBePlayed() {
  const match = E.createMatch(["A", "B", "C", "D"]);
  match.active = [0, 1, 2, 3];
  match.hands = [["7h"], ["ah", "kh"], ["8c"], ["9c"]].map(function (h) {
    return h.map(E.card);
  });
  match.phase = "play";
  match.contract = "frock";
  match.trump = "c";
  match.bidder = 0;
  match.partnerSeat = 1;
  match.partnerCall = { rank: "a", suit: "h", unknown: false };
  match.partnerPlayed = false;
  match.tricks = [0, 0, 0, 0];
  match.trick = [{ seat: 0, card: E.card("7h") }];
  match.leadSuit = "h";
  match.turn = 1;
  match.tricksPlayed = 0;
  match.log = [];
  assert.deepStrictEqual(E.legalPlays(match, 1), ["ah"]);
  match.partnerSeat = null;
  assert.deepStrictEqual(E.legalPlays(match, 1), ["ah"]);
  assert.notStrictEqual(E.legalPlays(match, 1).indexOf("kh"), 0);
  assert.ok(E.legalPlays(match, 1).indexOf("kh") === -1);
})();

(function calledKingBeatsAce() {
  const call = { rank: "k", suit: "h", unknown: false };
  assert.ok(E.strength(E.card("kh"), null, "h", call) > E.strength(E.card("ah"), null, "h", call));
  assert.ok(E.strength(E.card("ac"), "c", "h", call) > E.strength(E.card("kh"), "c", "h", call));
})();

(function noloFailsOnATrick() {
  const match = E.createMatch(["A", "B", "C", "D"]);
  match.active = [0, 1, 2, 3];
  match.hands = [["tc"], ["7c"], ["8c"], ["9c"]].map(function (h) {
    return h.map(E.card);
  });
  match.phase = "play";
  match.contract = "nolo";
  match.trump = null;
  match.bidder = 0;
  match.partnerSeat = null;
  match.tricks = [0, 0, 0, 0];
  match.trick = [];
  match.turn = 0;
  match.tricksPlayed = 7;
  match.log = [];
  match.players.forEach(function (p, i) {
    p.points = i === 4 ? 0 : 0;
  });
  ["tc", "7c", "8c", "9c"].forEach(function (id, i) {
    assert.strictEqual(E.act(match, { seat: i, type: "play", cardId: id }), null);
  });
  assert.strictEqual(match.phase, "collect");
  assert.strictEqual(match.trick.length, 4);
  assert.strictEqual(E.act(match, { seat: 0, type: "collect" }), null);
  assert.strictEqual(match.phase, "scored");
  assert.strictEqual(match.last.success, false);
  assert.strictEqual(match.players[0].points, 0);
  assert.strictEqual(match.players[1].points, 3);
})();

(function sitterScoresButCannotGoOut() {
  const match = E.createMatch(["A", "B", "C", "D", "E"]);
  match.dealer = 0;
  match.active = [0, 1, 2, 3];
  match.hands = [["ac"], ["kc"], ["qc"], ["jc"]].concat([[]]);
  match.hands = [["ac"], ["kc"], ["qc"], ["jc"], []].map(function (h) {
    return h.map(E.card);
  });
  match.phase = "play";
  match.contract = "grando";
  match.trump = null;
  match.bidder = 0;
  match.partnerSeat = null;
  match.tricks = [4, 0, 0, 0, 0];
  match.tricksPlayed = 4;
  match.trick = [];
  match.turn = 0;
  match.log = [];
  match.players[4].points = 24;
  ["ac", "kc", "qc", "jc"].forEach(function (id, i) {
    assert.strictEqual(E.act(match, { seat: i, type: "play", cardId: id }), null);
  });
  assert.strictEqual(match.phase, "collect");
  assert.strictEqual(E.act(match, { seat: 0, type: "collect" }), null);
  assert.ok(match.phase === "go-through" || match.phase === "scored" || match.phase === "play");
  if (match.phase === "go-through") {
    assert.strictEqual(E.act(match, { seat: match.turn, type: "go", go: false }), null);
  }
  assert.strictEqual(match.players[0].points, 10);
  assert.strictEqual(match.players[4].points, 25);
  assert.notStrictEqual(match.phase, "done");
})();

(function goThroughBonus() {
  const match = E.createMatch(["A", "B", "C", "D"]);
  match.active = [0, 1, 2, 3];
  match.hands = [["ac"], ["9c"], ["8c"], ["7c"]].map(function (h) {
    return h.map(E.card);
  });
  match.phase = "play";
  match.contract = "solo";
  match.trump = "d";
  match.bidder = 0;
  match.tricks = [4, 0, 0, 0];
  match.tricksPlayed = 4;
  match.trick = [];
  match.turn = 0;
  match.log = [];
  ["ac", "9c", "8c", "7c"].forEach(function (id, i) {
    assert.strictEqual(E.act(match, { seat: i, type: "play", cardId: id }), null);
  });
  assert.strictEqual(match.phase, "collect");
  assert.strictEqual(E.act(match, { seat: 0, type: "collect" }), null);
  assert.strictEqual(match.phase, "go-through");
  assert.strictEqual(E.act(match, { seat: 0, type: "go", go: true }), null);
  assert.strictEqual(match.through, true);
  assert.strictEqual(match.phase, "play");
})();

(function allPassMisdeal() {
  const match = E.createMatch(["A", "B", "C", "D"]);
  E.startHand(match, rngOf(9));
  match.hands = match.hands.map(function (h) {
    return h.map(function (c) {
      return c.rank === "q" && (c.suit === "c" || c.suit === "s") ? E.card("7" + c.suit) : c;
    });
  });
  const seen = {};
  match.hands.forEach(function (h) {
    h.forEach(function (c) {
      if (seen[c.id]) c.id = "x" + Math.random();
    });
  });
  playAllPass(match);
  assert.strictEqual(match.phase, "misdeal");
  assert.strictEqual(match.reveal, true);
})();

(function twoInCannotPartner() {
  const match = E.createMatch(["A", "B", "C", "D"]);
  match.players[2].points = 26;
  match.players[3].points = 26;
  match.bidder = 0;
  match.trump = "d";
  match.hands = [["7h", "8c"], ["ah", "9c"], ["kh"], ["qc"]].map(function (h) {
    return h.map(E.card);
  });
  match.active = [0, 1, 2, 3];
  const calls = E.legalCalls(match);
  assert.ok(
    calls.every(function (c) {
      return !(c.rank === "a" && c.suit === "h");
    })
  );
})();

(function trumpCannotMatchCalledAce() {
  const match = E.createMatch(["A", "B", "C", "D"]);
  match.active = [0, 1, 2, 3];
  match.hands = [[], [], [], []].map(function () {
    return [];
  });
  match.hands[1] = ["ah", "7s", "8s", "9s", "ts", "js", "qs", "ks"].map(E.card);
  match.phase = "trump";
  match.contract = "wedding";
  match.turn = 1;
  match.bidder = 0;
  match.partnerCall = { rank: "a", suit: "h", unknown: false };
  match.partnerSeat = 1;
  match.log = [];
  match.tricks = [0, 0, 0, 0];
  assert.ok(E.legalTrump(match, 1).indexOf("h") === -1);
  assert.ok(E.legalTrump(match, 1).indexOf("s") !== -1);
  assert.strictEqual(E.act(match, { seat: 1, type: "trump", suit: "h" }), "Trump can't match the called suit.");
  assert.strictEqual(E.act(match, { seat: 1, type: "trump", suit: "s" }), null);
  assert.strictEqual(match.trump, "s");
  match.trump = "c";
  match.phase = "call";
  match.bidder = 0;
  match.hands[0] = ["7h", "8d", "9d", "td", "jd", "qd", "kd", "ad"].map(E.card);
  match.hands[1] = ["ah", "7s"].map(E.card);
  const calls = E.legalCalls(match);
  assert.ok(
    calls.every(function (c) {
      return c.suit !== "c";
    })
  );
})();

(function sevenDealersSplitTheTwoShares() {
  function playNolo(points) {
    const match = E.createMatch(["A", "B", "C", "D", "E", "F", "G"]);
    match.dealer = 0;
    match.active = [3, 4, 5, 6];
    match.hands = [[], [], [], ["tc"], ["7c"], ["8c"], ["9c"]].map(function (h) {
      return h.map(E.card);
    });
    match.phase = "play";
    match.contract = "nolo";
    match.trump = null;
    match.bidder = 3;
    match.partnerSeat = null;
    match.tricks = [0, 0, 0, 0, 0, 0, 0];
    match.trick = [];
    match.turn = 3;
    match.tricksPlayed = 7;
    match.log = [];
    match.players.forEach(function (p, i) {
      p.points = points[i] || 0;
    });
    ["tc", "7c", "8c", "9c"].forEach(function (id, k) {
      assert.strictEqual(E.act(match, { seat: 3 + k, type: "play", cardId: id }), null);
    });
    assert.strictEqual(E.act(match, { seat: 0, type: "collect" }), null);
    return match;
  }
  const tied = playNolo([4, 4, 4, 0, 0, 0, 0]);
  assert.strictEqual(tied.players[0].points, 6);
  assert.strictEqual(tied.players[1].points, 6);
  assert.strictEqual(tied.players[2].points, 6);
  assert.strictEqual(tied.players[3].points, 0);
  assert.strictEqual(tied.players[4].points, 3);
  const split = playNolo([1, 8, 8, 0, 0, 0, 0]);
  assert.strictEqual(split.players[0].points, 4);
  assert.strictEqual(split.players[1].points, 9);
  assert.strictEqual(split.players[2].points, 9);
  assert.ok(split.last.scored.indexOf(0) !== -1);
  assert.ok(split.last.awards[1] === 1);
})();

(function outPlayersBidClubFrockOrWedding() {
  const match = E.createMatch(["A", "B", "C", "D"]);
  match.players[1].points = 26;
  match.phase = "bid";
  match.turn = 1;
  match.hands[1] = ["ah", "kh", "qh", "jh", "th", "9h", "8h", "7h"].map(E.card);
  assert.deepStrictEqual(E.legalBids(match, 1), ["pass"]);
  match.contract = "frock";
  match.hands[1] = ["ac", "kh", "qh", "jh", "th", "9h", "8h", "7h"].map(E.card);
  const club = E.legalBids(match, 1);
  assert.ok(club.indexOf("pass") !== -1);
  assert.ok(club.indexOf("club-frock") !== -1);
  assert.ok(club.indexOf("solo") === -1);
  assert.ok(club.indexOf("grando") === -1);
  assert.ok(club.indexOf("frock") === -1);
  match.contract = null;
  match.hands[1] = ["qc", "qs", "ah", "kh", "qh", "jh", "th", "9h"].map(E.card);
  assert.deepStrictEqual(E.legalBids(match, 1), ["wedding"]);
  match.contract = "solo";
  const forced = E.legalBids(match, 1);
  assert.ok(forced.indexOf("grando") === -1);
  assert.ok(forced.indexOf("updibuck") === -1);
  assert.ok(forced.indexOf("solo-du") === -1);
  assert.deepStrictEqual(forced, ["pass"]);
})();

console.log("solo engine tests passed");
