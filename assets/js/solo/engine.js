(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SoloEngine = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const SUITS = ["c", "s", "h", "d"];
  const RANKS = ["7", "8", "9", "t", "j", "q", "k", "a"];
  const RANK_VALUE = { 6: 6, 7: 7, 8: 8, 9: 9, t: 10, j: 11, q: 12, k: 13, a: 14 };
  const BID_RANK = {
    pass: 0,
    frock: 2,
    nolo: 3,
    "club-frock": 4,
    wedding: 5,
    solo: 6,
    updibuck: 7,
    grando: 8,
    "solo-du": 9,
    "grando-du": 10,
  };
  const BID_INFO = {
    pass: { label: "Pass", points: "0", blurb: "Stay out. If everyone passes, the hands are shown and the deal is thrown in." },
    frock: { label: "Frock", points: "2 / 4", blurb: "Name trump and call a partner. Win 5 tricks together. Clubs is worth 4." },
    "club-frock": { label: "Club frock", points: "4", blurb: "A frock with clubs as trump. Beats a nolo, and can be claimed over a plain frock." },
    nolo: { label: "Nolo", points: "3", blurb: "No trump. Win by taking no tricks." },
    wedding: { label: "Wedding", points: "4 / 6", blurb: "Only with both black queens. Call an ace; that partner names trump. Win 5 together." },
    solo: { label: "Solo", points: "5–8", blurb: "Name trump and win 5 tricks alone. Diamonds 5, hearts 6, spades 7, clubs 8." },
    updibuck: { label: "Updibuck", points: "9", blurb: "No trump, every hand face up, no table talk. Take no tricks." },
    grando: { label: "Grando", points: "10", blurb: "No trump. Win 5 tricks alone." },
    "solo-du": { label: "Solo-du", points: "26", blurb: "Name trump and win every trick. You are out immediately if you make it." },
    "grando-du": { label: "Grando-du", points: "27", blurb: "No trump, win every trick." },
  };
  const SUIT_NAME = { c: "clubs", s: "spades", h: "hearts", d: "diamonds" };
  const RANK_NAME = { 6: "6", 7: "7", 8: "8", 9: "9", t: "10", j: "Jack", q: "Queen", k: "King", a: "Ace" };
  const FILE_RANK = { 7: "7", 8: "8", 9: "9", t: "10", j: "jack", q: "queen", k: "king", a: "ace" };

  function card(id) {
    return { id: id, rank: id[0], suit: id[1] };
  }

  function freshDeck() {
    const cards = [];
    SUITS.forEach(function (suit) {
      RANKS.forEach(function (rank) {
        cards.push(card(rank + suit));
      });
    });
    return cards;
  }

  function shuffle(list, rng) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const swap = a[i];
      a[i] = a[j];
      a[j] = swap;
    }
    return a;
  }

  function createMatch(names) {
    return {
      players: names.map(function (name) {
        return { name: name, points: 0, bot: false };
      }),
      dealer: 0,
      phase: "lobby",
      active: [],
      hands: [],
      contract: null,
      trump: null,
      clubsLocked: false,
      bidder: null,
      partnerSeat: null,
      partnerCall: null,
      partnerPlayed: false,
      frockSeat: null,
      noloSeat: null,
      challenger: null,
      bidOrder: [],
      bidIndex: 0,
      bidLog: [],
      turn: null,
      trick: [],
      leadSuit: null,
      tricks: [],
      trickWinner: null,
      tricksPlayed: 0,
      deal: 0,
      through: false,
      forcedThrough: false,
      pendingLead: null,
      reveal: false,
      last: null,
      log: [],
      chat: [],
    };
  }

  function say(match, text) {
    match.log.push(text);
    if (match.log.length > 80) match.log.shift();
  }

  function inCount(match) {
    return match.players.filter(function (p) {
      return p.points < 26;
    }).length;
  }

  function activeSeats(players, dealer) {
    const n = players.length;
    const still = players.filter(function (p) {
      return p.points < 26;
    }).length;
    if (n <= 4 || still <= 4) {
      const seats = [];
      for (let i = 0; i < n && seats.length < 4; i++) {
        const seat = (dealer + i) % n;
        if (still >= 4 && players[seat].points >= 26) continue;
        seats.push(seat);
      }
      return seats;
    }
    const skipOut = still >= 4;
    for (let block = n - 4; block >= 0; block--) {
      const seats = [];
      for (let i = block; i < block + n && seats.length < 4; i++) {
        const seat = (dealer + i) % n;
        if (((seat - dealer + n) % n) < block) continue;
        if (skipOut && players[seat].points >= 26) continue;
        seats.push(seat);
      }
      if (seats.length === 4) return seats;
    }
    return [];
  }

  function leftOfDealer(match) {
    const n = match.players.length;
    for (let i = 1; i <= n; i++) {
      const seat = (match.dealer + i) % n;
      if (match.active.indexOf(seat) !== -1) return seat;
    }
    return match.active[0];
  }

  function nextActive(match, seat) {
    const n = match.players.length;
    for (let i = 1; i <= n; i++) {
      const s = (seat + i) % n;
      if (match.active.indexOf(s) !== -1) return s;
    }
    return seat;
  }

  function handHas(hand, rank, suit) {
    return hand.some(function (c) {
      return !c.wild && c.rank === rank && c.suit === suit;
    });
  }

  function handHasSuit(hand, suit) {
    return hand.some(function (c) {
      return !c.wild && c.suit === suit;
    });
  }

  function bothQueens(hand) {
    return handHas(hand, "q", "c") && handHas(hand, "q", "s");
  }

  function effectiveSuit(c, trump) {
    if (c.wild) return c.wild.suit;
    if (trump && c.rank === "q" && (c.suit === "c" || c.suit === "s")) return trump;
    return c.suit;
  }

  function effectiveRank(c) {
    return c.wild ? "6" : c.rank;
  }

  function strength(c, trump, lead, call) {
    const suit = effectiveSuit(c, trump);
    const rank = effectiveRank(c);
    const rv = RANK_VALUE[rank];
    if (!trump) {
      if (call && !c.wild && suit === call.suit && rank === call.rank) return 50;
      return suit === lead ? rv : 0;
    }
    if (!c.wild && c.rank === "q" && c.suit === "c") return 1000;
    if (!c.wild && c.rank === "7" && c.suit === trump) return 999;
    if (!c.wild && c.rank === "q" && c.suit === "s") return 998;
    if (suit === trump) return 100 + rv;
    if (call && !c.wild && suit === call.suit && rank === call.rank) return 50;
    if (suit === lead) return rv;
    return 0;
  }

  function findHolder(match, rank, suit) {
    for (let i = 0; i < match.hands.length; i++) {
      const hand = match.hands[i];
      if (!hand) continue;
      if (handHas(hand, rank, suit)) return i;
    }
    return -1;
  }

  function forbiddenPartners(match, bidder) {
    const inn = [];
    match.players.forEach(function (p, i) {
      if (p.points < 26) inn.push(i);
    });
    if (inn.length !== 2) return [];
    const bidderIn = match.players[bidder].points < 26;
    return match.players
      .map(function (p, i) {
        return i !== bidder && p.points < 26 === bidderIn ? i : -1;
      })
      .filter(function (i) {
        return i >= 0;
      });
  }

  function canCallUnknown(hand, trump) {
    const held = SUITS.filter(function (s) {
      return s !== trump && handHasSuit(hand, s);
    });
    if (
      !held.length ||
      !held.every(function (s) {
        return handHas(hand, "a", s);
      })
    )
      return false;
    const aces = SUITS.filter(function (s) {
      return s !== trump && handHas(hand, "a", s);
    }).length;
    return (
      aces <
      SUITS.filter(function (s) {
        return s !== trump;
      }).length
    );
  }

  function legalCalls(match) {
    const hand = match.hands[match.bidder] || [];
    const trump = match.trump;
    const banned = forbiddenPartners(match, match.bidder);
    const ranks = ["a", "k", "q", "j"];
    for (let r = 0; r < ranks.length; r++) {
      const rank = ranks[r];
      const options = [];
      SUITS.forEach(function (suit) {
        if (trump && suit === trump) return;
        if (rank === "q" && (suit === "c" || suit === "s")) return;
        if (handHas(hand, rank, suit)) return;
        const holder = findHolder(match, rank, suit);
        if (holder < 0 || holder === match.bidder || banned.indexOf(holder) !== -1) return;
        if (rank === "a") {
          if (handHasSuit(hand, suit)) options.push({ rank: rank, suit: suit, unknown: false });
        } else if (handHasSuit(hand, suit)) {
          options.push({ rank: rank, suit: suit, unknown: false });
        }
      });
      if (options.length) return options;
      if (rank === "a" && canCallUnknown(hand, trump)) {
        const unknown = [];
        SUITS.forEach(function (suit) {
          if (trump && suit === trump) return;
          if (handHasSuit(hand, suit)) return;
          const holder = findHolder(match, "a", suit);
          if (holder < 0 || holder === match.bidder || banned.indexOf(holder) !== -1) return;
          unknown.push({ rank: "a", suit: suit, unknown: true });
        });
        if (unknown.length) return unknown;
      }
    }
    return [];
  }

  function legalBids(match, seat) {
    const hand = match.hands[seat] || [];
    const queens = bothQueens(hand);
    const current = match.contract ? BID_RANK[match.contract] : 0;
    const bids = [];
    if (!queens) bids.push("pass");
    if (!queens && current < BID_RANK.frock) bids.push("frock");
    if (!queens && hasPrintedSuit(hand, "c") && (match.contract === "nolo" || match.contract === "frock")) bids.push("club-frock");
    if (!queens && current < BID_RANK.nolo) bids.push("nolo");
    if (queens && current < BID_RANK.wedding) bids.push("wedding");
    if (current < BID_RANK.solo) bids.push("solo");
    if (current < BID_RANK.updibuck) bids.push("updibuck");
    if (current < BID_RANK.grando) bids.push("grando");
    if (current < BID_RANK["solo-du"]) bids.push("solo-du");
    if (current < BID_RANK["grando-du"]) bids.push("grando-du");
    let result = queens
      ? bids.filter(function (b) {
          return b !== "pass" && b !== "frock" && b !== "nolo" && b !== "club-frock";
        })
      : bids;
    const player = match.players[seat];
    if (player && player.points >= 26) {
      result = result.filter(function (b) {
        return b === "club-frock" || b === "wedding";
      });
      if (!result.length || !queens) result.unshift("pass");
    }
    return result;
  }

  function isCalledCard(c, call) {
    if (!call) return false;
    if (call.unknown) return !!(c.wild && c.wild.suit === call.suit);
    return !c.wild && c.rank === call.rank && c.suit === call.suit;
  }

  function legalPlays(match, seat) {
    const hand = match.hands[seat] || [];
    if (!hand.length) return [];
    if (!match.trick.length)
      return hand.map(function (c) {
        return c.id;
      });
    const lead = match.leadSuit;
    const followers = hand.filter(function (c) {
      return effectiveSuit(c, match.trump) === lead;
    });
    const pool = followers.length ? followers : hand;
    if (match.partnerCall && !match.partnerPlayed && followers.length) {
      const called = followers.filter(function (c) {
        return isCalledCard(c, match.partnerCall);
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

  function needsPartner(contract) {
    return contract === "frock" || contract === "club-frock" || contract === "wedding";
  }

  function isFive(contract) {
    return contract === "frock" || contract === "club-frock" || contract === "wedding" || contract === "solo" || contract === "grando";
  }

  function isZero(contract) {
    return contract === "nolo" || contract === "updibuck";
  }

  function isDu(contract) {
    return contract === "solo-du" || contract === "grando-du";
  }

  function teamSeats(match) {
    if (match.partnerSeat == null) return [match.bidder];
    return [match.bidder, match.partnerSeat];
  }

  function teamTrickCount(match) {
    return teamSeats(match).reduce(function (n, s) {
      return n + (match.tricks[s] || 0);
    }, 0);
  }

  function basePoints(match) {
    const c = match.contract;
    const t = match.trump;
    if (c === "frock") return t === "c" ? 4 : 2;
    if (c === "club-frock") return 4;
    if (c === "nolo") return 3;
    if (c === "wedding") return t === "c" ? 6 : 4;
    if (c === "solo") return { d: 5, h: 6, s: 7, c: 8 }[t];
    if (c === "updibuck") return 9;
    if (c === "grando") return 10;
    if (c === "solo-du") return 26;
    if (c === "grando-du") return 27;
    return 0;
  }

  function sittingAwards(match, pts) {
    const sitting = [];
    match.players.forEach(function (p, i) {
      if (match.active.indexOf(i) !== -1 || p.points >= 26) return;
      sitting.push({ seat: i, points: p.points });
    });
    const awards = {};
    if (match.players.length === 7 && sitting.length === 3) {
      const groups = [];
      sitting.forEach(function (d) {
        let group = null;
        groups.forEach(function (g) {
          if (g.points === d.points) group = g;
        });
        if (!group) {
          group = { points: d.points, seats: [] };
          groups.push(group);
        }
        group.seats.push(d.seat);
      });
      groups.sort(function (a, b) {
        return a.points - b.points;
      });
      let shares = 2;
      groups.forEach(function (g) {
        if (shares <= 0) return;
        const take = Math.min(shares, g.seats.length);
        const each = Math.floor((take * pts) / g.seats.length);
        g.seats.forEach(function (seat) {
          awards[seat] = each;
        });
        shares -= take;
      });
    } else {
      sitting.forEach(function (d) {
        awards[d.seat] = pts;
      });
    }
    return awards;
  }

  function award(match, winnerSeats, pts) {
    const active = {};
    match.active.forEach(function (s) {
      active[s] = true;
    });
    const win = {};
    winnerSeats.forEach(function (s) {
      win[s] = true;
    });
    const dealers = sittingAwards(match, pts);
    const given = {};
    match.players.forEach(function (p, i) {
      if (p.points >= 26) return;
      const add = win[i] ? pts : !active[i] ? dealers[i] || 0 : 0;
      if (!add) return;
      if (win[i]) p.points += add;
      else p.points = Math.min(25, Math.floor(p.points + add + 1e-9));
      given[i] = add;
    });
    return given;
  }

  function loserIndex(match) {
    const left = [];
    match.players.forEach(function (p, i) {
      if (p.points < 26) left.push(i);
    });
    return left.length <= 1 ? left[0] : null;
  }

  function finishHand(match, success) {
    let pts = basePoints(match);
    if (match.through) pts += 2;
    const team = teamSeats(match);
    const winners = success
      ? team
      : match.active.filter(function (s) {
          return team.indexOf(s) === -1;
        });
    const win = {};
    winners.forEach(function (s) {
      win[s] = true;
    });
    const given = award(match, winners, pts);
    const scored = [];
    match.players.forEach(function (p, i) {
      if (given[i]) scored.push(i);
    });
    match.last = {
      success: success,
      points: pts,
      winners: winners,
      scored: scored,
      awards: given,
      contract: match.contract,
      bidder: match.bidder,
    };
    const names = winners.map(function (s) {
      return match.players[s].name;
    });
    say(
      match,
      (success ? "Made. " : "Set. ") +
        BID_INFO[match.contract].label +
        " for " +
        pts +
        ". " +
        (names.length ? names.join(" & ") + " score." : "No one at the table scores.")
    );
    match.reveal = true;
    const loser = loserIndex(match);
    if (loser != null) {
      match.phase = "done";
      match.loser = loser;
      say(match, match.players[loser].name + " is the loser.");
    } else {
      match.phase = "scored";
    }
    match.turn = null;
  }

  function startTrick(match, lead) {
    match.phase = "play";
    match.trick = [];
    match.leadSuit = null;
    match.turn = lead;
    match.pendingLead = null;
    match.trickWinner = null;
  }

  function afterTrick(match, winnerSeat) {
    match.tricks[winnerSeat] += 1;
    match.tricksPlayed += 1;
    match.pendingLead = winnerSeat;
    const left = 8 - match.tricksPlayed;
    const team = teamTrickCount(match);
    const opp = match.tricksPlayed - team;
    if (match.through && team < match.tricksPlayed) return finishHand(match, false);
    if (isZero(match.contract)) {
      if ((match.tricks[match.bidder] || 0) > 0) return finishHand(match, false);
      if (left === 0) return finishHand(match, true);
    } else if (isDu(match.contract)) {
      if ((match.tricks[match.bidder] || 0) < match.tricksPlayed) return finishHand(match, false);
      if (left === 0) return finishHand(match, true);
    } else if (isFive(match.contract)) {
      const partnerOut = needsPartner(match.contract) && match.partnerSeat != null && !match.partnerPlayed;
      if (team >= 5 && partnerOut && opp >= 1) return finishHand(match, false);
      if (!match.through && match.tricksPlayed === 5 && team === 5) {
        if (partnerOut) {
          match.through = true;
          match.forcedThrough = true;
          say(match, "The partner card is still out, so the hand must go through.");
          return startTrick(match, winnerSeat);
        }
        match.phase = "go-through";
        match.turn = winnerSeat;
        say(match, match.players[winnerSeat].name + " won the first five. Stop, or go through for 2 more?");
        return;
      }
      if (team >= 5 && !match.through) return finishHand(match, true);
      if (team < 5 - left) return finishHand(match, false);
      if (left === 0) return finishHand(match, team >= 5 && (!match.through || team === 8));
    }
    if (left === 0) return finishHand(match, false);
    startTrick(match, winnerSeat);
  }

  function clearContract(match) {
    match.contract = null;
    match.trump = null;
    match.clubsLocked = false;
    match.bidder = null;
    match.partnerSeat = null;
    match.partnerCall = null;
    match.partnerPlayed = false;
    match.frockSeat = null;
    match.noloSeat = null;
    match.challenger = null;
    match.through = false;
    match.forcedThrough = false;
    match.reveal = false;
    match.trick = [];
    match.leadSuit = null;
    match.bidLog = [];
    match.last = null;
  }

  function startHand(match, rng) {
    if (match.players.length < 4) return "Need at least 4 players.";
    if (loserIndex(match) != null && match.phase !== "lobby") return "The game is already over.";
    match.deal = (match.deal || 0) + 1;
    const deck = shuffle(freshDeck(), rng || Math.random);
    match.active = activeSeats(match.players, match.dealer);
    if (match.active.length < 4) return "Not enough players left to fill a table.";
    match.hands = match.players.map(function () {
      return [];
    });
    match.active.forEach(function (seat) {
      match.hands[seat] = deck.splice(0, 8);
    });
    match.tricks = match.players.map(function () {
      return 0;
    });
    match.tricksPlayed = 0;
    clearContract(match);
    match.bidOrder = [];
    const n = match.players.length;
    for (let i = 1; i <= n && match.bidOrder.length < 4; i++) {
      const seat = (match.dealer + i) % n;
      if (match.active.indexOf(seat) !== -1) match.bidOrder.push(seat);
    }
    match.bidIndex = 0;
    match.phase = "bid";
    match.turn = match.bidOrder[0];
    say(match, match.players[match.dealer].name + " deals. " + match.players[match.turn].name + " bids first.");
    return null;
  }

  function misdeal(match, reason) {
    match.phase = "misdeal";
    match.reveal = true;
    match.turn = null;
    say(match, reason || "Misdeal. Hands up — look, then deal again.");
    return null;
  }

  function beginContract(match) {
    const c = match.contract;
    if (c === "club-frock") {
      match.trump = "c";
      match.clubsLocked = true;
      match.phase = "call";
      match.turn = match.bidder;
      if (!legalCalls(match).length) return misdeal(match, "No legal partner. Misdeal.");
      say(match, match.players[match.bidder].name + " plays a club frock and calls a partner.");
      return;
    }
    if (c === "wedding") {
      match.phase = "call";
      match.turn = match.bidder;
      if (!legalCalls(match).length) return misdeal(match, "No legal partner. Misdeal.");
      say(match, match.players[match.bidder].name + " calls a partner for the wedding. Trump comes after.");
      return;
    }
    if (c === "frock" || c === "solo" || c === "solo-du") {
      match.phase = "trump";
      match.turn = match.bidder;
      say(match, match.players[match.bidder].name + " names trump.");
      return;
    }
    match.trump = null;
    match.reveal = c === "updibuck";
    say(match, BID_INFO[c].label + " is played. " + match.players[leftOfDealer(match)].name + " leads.");
    startTrick(match, leftOfDealer(match));
  }

  function closeBidding(match) {
    if (!match.contract) return misdeal(match);
    const rank = BID_RANK[match.contract];
    if (match.frockSeat != null && match.noloSeat != null && rank <= BID_RANK.nolo && !match.clubsLocked) {
      match.phase = "frock-nolo";
      match.turn = match.frockSeat;
      say(match, match.players[match.frockSeat].name + " may take clubs, or let the nolo stand.");
      return;
    }
    beginContract(match);
  }

  function resumeBids(match) {
    match.bidIndex += 1;
    if (match.bidIndex >= match.bidOrder.length) return closeBidding(match);
    match.phase = "bid";
    match.turn = match.bidOrder[match.bidIndex];
  }

  function takeBid(match, seat, bid) {
    match.contract = bid;
    match.bidder = seat;
    match.clubsLocked = bid === "club-frock";
    if (bid === "frock") match.frockSeat = seat;
    if (bid === "nolo") match.noloSeat = seat;
    if (bid === "club-frock") match.trump = "c";
    match.bidLog.push({ seat: seat, bid: bid });
    say(match, match.players[seat].name + " bids " + BID_INFO[bid].label + ".");
  }

  function hasPrintedSuit(hand, suit) {
    return hand.some(function (c) {
      return c.suit === suit;
    });
  }

  function legalTrump(match, seat) {
    const hand = match.hands[seat] || [];
    const called = match.partnerCall && match.partnerCall.suit;
    return SUITS.filter(function (s) {
      if (called && s === called) return false;
      return hasPrintedSuit(hand, s);
    });
  }

  function act(match, action) {
    if (!action || action.seat == null) return "Missing seat.";
    const seat = action.seat;
    if (action.type === "deal") {
      if (match.phase !== "lobby" && match.phase !== "scored" && match.phase !== "misdeal") return "Not ready to deal.";
      if (match.phase === "scored") {
        const n = match.players.length;
        let next = (match.dealer + 1) % n;
        for (let i = 0; i < n; i++) {
          if (match.players[next].points < 26) break;
          next = (next + 1) % n;
        }
        match.dealer = next;
      } else if (match.settings && match.settings.randomDealer) match.dealer = Math.floor(Math.random() * match.players.length);
      return startHand(match, action.rng);
    }
    if (match.phase === "bid") {
      if (seat !== match.turn) return "It isn't your bid.";
      const bid = action.bid;
      const legal = legalBids(match, seat);
      if (legal.indexOf(bid) === -1) return "That bid isn't available.";
      if (bid === "club-frock" && !hasPrintedSuit(match.hands[seat], "c")) return "You need a club to bid a club frock.";
      if (bid === "pass") {
        match.bidLog.push({ seat: seat, bid: "pass" });
        say(match, match.players[seat].name + " passes.");
        resumeBids(match);
        return null;
      }
      if (bid === "club-frock" && match.contract === "frock") {
        match.phase = "are-they";
        match.challenger = seat;
        match.turn = match.bidder;
        say(match, match.players[seat].name + " asks " + match.players[match.bidder].name + ": are you clubs?");
        return null;
      }
      takeBid(match, seat, bid);
      resumeBids(match);
      return null;
    }
    if (match.phase === "are-they") {
      if (seat !== match.turn) return "Waiting on the frock bidder.";
      if (action.yes) {
        takeBid(match, match.bidder, "club-frock");
        say(match, match.players[match.bidder].name + " is clubs.");
      } else {
        if (!hasPrintedSuit(match.hands[match.challenger], "c")) return "The challenger has no club.";
        takeBid(match, match.challenger, "club-frock");
        say(match, match.players[match.bidder].name + " declines. " + match.players[match.challenger].name + " takes the club frock.");
      }
      resumeBids(match);
      return null;
    }
    if (match.phase === "frock-nolo") {
      if (seat !== match.frockSeat) return "The frock bidder chooses.";
      if (action.choice === "clubs") {
        match.contract = "club-frock";
        match.bidder = match.frockSeat;
        match.clubsLocked = true;
        match.trump = "c";
        say(match, match.players[seat].name + " takes the club frock.");
      } else if (action.choice === "nolo") {
        match.contract = "nolo";
        match.bidder = match.noloSeat;
        match.clubsLocked = false;
        match.trump = null;
        say(match, "The nolo stands.");
      } else return "Choose clubs or nolo.";
      beginContract(match);
      return null;
    }
    if (match.phase === "trump") {
      if (seat !== match.turn) return "Waiting on trump.";
      const suit = action.suit;
      if (SUITS.indexOf(suit) === -1) return "Pick a suit.";
      const legal = legalTrump(match, seat);
      if (!legal.length) return misdeal(match, "No legal trump. Misdeal.");
      if (legal.indexOf(suit) === -1) {
        if (match.partnerCall && suit === match.partnerCall.suit) return "Trump can't match the called suit.";
        return "You don't have that suit.";
      }
      match.trump = suit;
      say(match, match.players[seat].name + " names " + SUIT_NAME[suit] + ".");
      if (match.contract === "frock") {
        match.phase = "call";
        match.turn = match.bidder;
        if (!legalCalls(match).length) return misdeal(match, "No legal partner. Misdeal.");
        return null;
      }
      startTrick(match, leftOfDealer(match));
      return null;
    }
    if (match.phase === "call") {
      if (seat !== match.bidder) return "The bidder calls the partner.";
      const call = action.call;
      if (!call) return "Name a card.";
      const legal = legalCalls(match);
      const ok = legal.some(function (c) {
        return c.rank === call.rank && c.suit === call.suit && !!c.unknown === !!call.unknown;
      });
      if (!ok) return "That call isn't legal.";
      if (call.unknown) {
        const held = (match.hands[seat] || []).find(function (c) {
          return c.id === call.cardId && !c.wild;
        });
        if (!held) return "Turn one of your cards as the unknown.";
        held.wild = { rank: "6", suit: call.suit };
      }
      match.partnerCall = { rank: call.rank, suit: call.suit, unknown: !!call.unknown };
      const holder = findHolder(match, call.rank, call.suit);
      match.partnerSeat = holder < 0 ? null : holder;
      match.partnerPlayed = false;
      const who = match.contract === "wedding" ? "" : " The partner stays quiet.";
      say(match, match.players[seat].name + " calls the " + RANK_NAME[call.rank] + " of " + SUIT_NAME[call.suit] + "." + who);
      if (match.contract === "wedding") {
        match.phase = "trump";
        match.turn = match.partnerSeat;
        if (!legalTrump(match, match.partnerSeat).length) return misdeal(match, "No legal trump. Misdeal.");
        say(match, match.players[match.partnerSeat].name + " has it, and names trump.");
        return null;
      }
      startTrick(match, leftOfDealer(match));
      return null;
    }
    if (match.phase === "go-through") {
      if (seat !== match.turn) return "The player who won the fifth trick decides.";
      if (action.go) {
        match.through = true;
        say(match, match.players[seat].name + " goes through.");
        startTrick(match, match.pendingLead);
      } else {
        say(match, match.players[seat].name + " stops.");
        finishHand(match, true);
      }
      return null;
    }
    if (match.phase === "play") {
      if (seat !== match.turn) return "It isn't your lead.";
      const legal = legalPlays(match, seat);
      if (legal.indexOf(action.cardId) === -1) return "You can't play that card.";
      const hand = match.hands[seat];
      const idx = hand.findIndex(function (c) {
        return c.id === action.cardId;
      });
      const played = hand.splice(idx, 1)[0];
      if (!match.trick.length) match.leadSuit = effectiveSuit(played, match.trump);
      match.trick.push({ seat: seat, card: played });
      if (isCalledCard(played, match.partnerCall)) {
        match.partnerPlayed = true;
        if (match.partnerSeat == null) match.partnerSeat = seat;
      }
      if (match.trick.length < 4) {
        match.turn = nextActive(match, seat);
        return null;
      }
      let winner = match.trick[0];
      let best = strength(winner.card, match.trump, match.leadSuit, match.partnerCall);
      match.trick.slice(1).forEach(function (play) {
        const s = strength(play.card, match.trump, match.leadSuit, match.partnerCall);
        if (s > best) {
          best = s;
          winner = play;
        }
      });
      match.trickWinner = winner.seat;
      match.phase = "collect";
      match.turn = null;
      say(match, match.players[winner.seat].name + " takes the trick.");
      return null;
    }
    if (action.type === "collect") {
      if (match.phase !== "collect") return "The trick is still being played.";
      const winner = match.trickWinner;
      match.trickWinner = null;
      afterTrick(match, winner);
      return null;
    }
    return "Nothing to do in this moment.";
  }

  function revealPartner(match) {
    if (match.partnerSeat == null || match.partnerSeat < 0) return false;
    if (match.partnerCall && match.partnerCall.unknown) return false;
    const wedding = match.contract === "wedding" && ["trump", "play", "collect", "go-through", "scored", "done"].indexOf(match.phase) !== -1;
    return wedding || !!match.partnerPlayed;
  }

  function label(c) {
    if (c.wild) return "Unknown 6 of " + SUIT_NAME[c.wild.suit];
    return RANK_NAME[c.rank] + " of " + SUIT_NAME[c.suit];
  }

  function fileName(c) {
    if (c.wild) return null;
    return FILE_RANK[c.rank] + "_of_" + SUIT_NAME[c.suit] + ".png";
  }

  function publicState(match) {
    return {
      phase: match.phase,
      dealer: match.dealer,
      players: match.players.map(function (p) {
        return {
          name: p.name,
          points: p.points,
          bot: !!p.bot,
          level: p.level || null,
          out: p.points >= 26,
          pid: p.pid || null,
          away: !!p.away,
        };
      }),
      active: match.active.slice(),
      turn: match.turn,
      contract: match.contract,
      trump: match.trump,
      bidder: match.bidder,
      partnerSeat: revealPartner(match) ? match.partnerSeat : null,
      partnerPlayed: !!match.partnerPlayed,
      partnerKnown: match.contract === "wedding" && match.phase !== "call" && match.phase !== "bid",
      partnerCall: match.partnerCall,
      bidLog: match.bidLog.slice(),
      trick: match.trick.map(function (p) {
        return { seat: p.seat, card: p.card };
      }),
      tricks: match.tricks.slice(),
      tricksPlayed: match.tricksPlayed,
      deal: match.deal || 0,
      trickWinner: match.trickWinner == null ? null : match.trickWinner,
      through: match.through,
      forcedThrough: match.forcedThrough,
      reveal: match.reveal,
      counts: (match.hands || []).map(function (h) {
        return h ? h.length : 0;
      }),
      hands: match.reveal ? match.hands : null,
      last: match.last,
      loser: match.loser == null ? null : match.loser,
      log: match.log.slice(),
      chat: (match.chat || []).slice(-40),
      challenger: match.challenger,
      frockSeat: match.frockSeat,
      noloSeat: match.noloSeat,
    };
  }

  return {
    SUITS: SUITS,
    RANKS: RANKS,
    BID_INFO: BID_INFO,
    SUIT_NAME: SUIT_NAME,
    RANK_NAME: RANK_NAME,
    createMatch: createMatch,
    startHand: startHand,
    act: act,
    legalBids: legalBids,
    legalPlays: legalPlays,
    legalCalls: legalCalls,
    legalTrump: legalTrump,
    strength: strength,
    effectiveSuit: effectiveSuit,
    publicState: publicState,
    label: label,
    fileName: fileName,
    card: card,
    activeSeats: activeSeats,
    basePoints: basePoints,
    loserIndex: loserIndex,
  };
});
