(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SoloBots = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const SUITS = ["c", "s", "h", "d"];
  const SUIT_ORDER = ["a", "k", "q", "j", "t", "9", "8", "7"];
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

  function isSigrist(level) {
    return level === "sigrist" || level === "sharp";
  }

  function noiseChance(level) {
    if (level === "easy") return 0.4;
    if (level === "fair") return 0.2;
    return 0;
  }

  function jitter(value, level, rng) {
    const roll = rng || Math.random;
    if (roll() >= noiseChance(level)) return value;
    return Math.max(0, value + (roll() < 0.5 ? -1 : 1));
  }

  function trumpOrder(trump) {
    const order = ["qc", "7" + trump];
    if (trump !== "s") order.push("qs");
    SUIT_ORDER.forEach(function (rank) {
      if (rank === "7") return;
      if (rank === "q" && (trump === "c" || trump === "s")) return;
      order.push(rank + trump);
    });
    return order;
  }

  function heldMap(hand) {
    const held = {};
    (hand || []).forEach(function (c) {
      if (c && c.id) held[c.id] = true;
    });
    return held;
  }

  function lowestUnspent(order, held, spent) {
    for (let i = order.length - 1; i >= 0; i--) {
      if (held[order[i]] && !spent[order[i]]) return order[i];
    }
    return null;
  }

  // Count sure tricks in one ordered line (trump, or a plain suit).
  // Cards from the top count one each. If the top card is missing, the second
  // card counts only when another card of the line can be spent, and the lowest
  // spare card is removed. After that, a gap of one missing rank still lets the
  // next held card count. A gap of two counts only when an extra card is spent.
  // A wider gap stops the count.
  function countLine(order, held) {
    const spent = {};
    let tricks = 0;
    let i = 0;
    while (i < order.length && held[order[i]]) {
      tricks += 1;
      spent[order[i]] = true;
      i += 1;
    }
    if (tricks === 0 && order.length > 1 && held[order[1]]) {
      const spare = lowestUnspent(order, held, spent);
      if (spare && spare !== order[1]) {
        tricks += 1;
        spent[order[1]] = true;
        spent[spare] = true;
        i = 2;
      }
    }
    while (i < order.length) {
      let j = i;
      while (j < order.length && (!held[order[j]] || spent[order[j]])) j += 1;
      if (j >= order.length) break;
      const gap = j - i;
      if (gap >= 3) break;
      if (gap === 2) {
        const spare = lowestUnspent(order, held, spent);
        if (!spare || spare === order[j]) break;
        spent[spare] = true;
      }
      if (order.length === 8 && gap > 0 && order[j][0] !== "a" && order[j][0] !== "k") break;
      tricks += 1;
      spent[order[j]] = true;
      i = j + 1;
    }
    return tricks;
  }

  function suitCards(hand, suit, trump) {
    return (hand || []).filter(function (c) {
      if (!c || c.wild) return false;
      if (trump && c.rank === "q" && (c.suit === "c" || c.suit === "s")) return trump === suit;
      return c.suit === suit && !(trump && suit === trump);
    });
  }

  function plainSuitOrder(suit) {
    return SUIT_ORDER.map(function (rank) {
      return rank + suit;
    });
  }

  function plainHeld(hand, trump) {
    const held = {};
    (hand || []).forEach(function (c) {
      if (!c || c.wild) return;
      if (trump && c.rank === "q" && (c.suit === "c" || c.suit === "s")) return;
      if (trump && c.suit === trump) return;
      held[c.id] = true;
    });
    return held;
  }

  function estimateWithTrump(hand, trump) {
    const held = heldMap(hand);
    const side = plainHeld(hand, trump);
    const trumpTricks = countLine(trumpOrder(trump), held);
    let suitTricks = 0;
    const suits = {};
    SUITS.forEach(function (suit) {
      if (suit === trump) {
        suits[suit] = 0;
        return;
      }
      const n = countLine(plainSuitOrder(suit), side);
      suits[suit] = n;
      suitTricks += n;
    });
    return { trump: trump, trumpTricks: trumpTricks, suitTricks: suitTricks, total: trumpTricks + suitTricks, suits: suits };
  }

  function bestTrumpEstimate(hand, allowed) {
    const suits = allowed && allowed.length ? allowed : SUITS;
    let best = null;
    suits.forEach(function (suit) {
      const est = estimateWithTrump(hand, suit);
      if (!best || est.total > best.total || (est.total === best.total && est.trumpTricks > best.trumpTricks)) best = est;
    });
    return best;
  }

  function noTrumpEstimate(hand) {
    const held = heldMap(hand);
    let suitTricks = 0;
    const suits = {};
    SUITS.forEach(function (suit) {
      const n = countLine(plainSuitOrder(suit), held);
      suits[suit] = n;
      suitTricks += n;
    });
    return { trump: null, trumpTricks: 0, suitTricks: suitTricks, total: suitTricks, suits: suits };
  }

  function suitGroups(hand) {
    const groups = { c: [], s: [], h: [], d: [] };
    (hand || []).forEach(function (c) {
      if (c && groups[c.suit]) groups[c.suit].push(c);
    });
    SUITS.forEach(function (suit) {
      groups[suit].sort(function (a, b) {
        return RANK_VALUE[b.rank] - RANK_VALUE[a.rank];
      });
    });
    return groups;
  }

  // Nolo and updibuck count tricks the hand is likely to be forced to take.
  // A suit whose lowest card is jack or higher cannot duck, so it counts as a
  // trick. A singleton jack or higher is treated as a forced trick. A long suit
  // that does not hold the 7 is likely to be forced later, because someone else
  // holds the 7 and the high cards come due after the low cards are gone.
  // Voids help: a void is a chance to throw a dangerous card away, so each void
  // cancels part of one likely trick. Updibuck weighs the long-suit trap more
  // heavily, because every hand is face up and the other players can lead into it.
  function misereEstimate(hand, updi) {
    const groups = suitGroups(hand);
    let tricks = 0;
    let voids = 0;
    let forcedSuit = false;
    let highFloor = false;
    const notes = [];
    SUITS.forEach(function (suit) {
      const cards = groups[suit];
      if (!cards.length) {
        voids += 1;
        return;
      }
      const low = cards[cards.length - 1];
      const lowVal = RANK_VALUE[low.rank];
      if (lowVal >= 10) highFloor = true;
      if (cards.length === 1 && lowVal >= 11) {
        tricks += 1;
        forcedSuit = true;
        notes.push(suit + " singleton");
        return;
      }
      if (lowVal >= 11) {
        tricks += 1;
        forcedSuit = true;
        notes.push(suit + " cannot duck");
        if (cards.length >= 3) tricks += updi ? 1 : 0.5;
        return;
      }
      const hasSeven = cards.some(function (c) {
        return c.rank === "7";
      });
      if (!hasSeven && cards.length >= 4) {
        tricks += updi ? 1.25 : 0.75;
        notes.push(suit + " long without the 7");
      } else if (!hasSeven && cards.length === 3 && RANK_VALUE[cards[0].rank] >= 12) {
        tricks += updi ? 0.8 : 0.4;
      }
      if (cards.some(function (c) { return c.rank === "a"; })) tricks += 0.9;
      else if (cards.some(function (c) { return c.rank === "k"; }) && lowVal >= 9) tricks += 0.55;
    });
    tricks = Math.max(0, tricks - voids * (updi ? 0.45 : 0.3));
    return {
      tricks: tricks,
      voids: voids,
      forcedSuit: forcedSuit,
      highFloor: highFloor,
      notes: notes,
    };
  }

  function bothQueens(hand) {
    const held = heldMap(hand);
    return !!(held.qc && held.qs);
  }

  function chooseBid(hand, bids, level, rng) {
    if (!bids || !bids.length) return "pass";
    const legal = {};
    bids.forEach(function (b) {
      legal[b] = true;
    });
    const trumpEst = bestTrumpEstimate(hand);
    const plain = noTrumpEstimate(hand);
    const nolo = misereEstimate(hand, false);
    const updi = misereEstimate(hand, true);
    const total = jitter(trumpEst.total, level, rng);
    const suits = jitter(plain.suitTricks, level, rng);
    const noloTricks = jitter(nolo.tricks, level, rng);
    const updiTricks = jitter(updi.tricks, level, rng);
    const queens = bothQueens(hand);

    function take(id) {
      return legal[id] ? id : null;
    }

    if (suits >= 8 && take("grando-du")) return "grando-du";
    if (total >= 8 && take("solo-du")) return "solo-du";
    if (suits >= 5 && take("grando")) return "grando";
    const holdsAce = (hand || []).some(function (card) {
      return card && card.rank === "a";
    });
    if (updiTricks <= 1 && !updi.forcedSuit && !updi.highFloor && !holdsAce && take("updibuck")) return "updibuck";
    if (total >= 5 && take("solo")) return "solo";
    if (queens && total < 5 && take("wedding")) return "wedding";
    if (total >= 3 && total <= 4) {
      if (trumpEst.trump === "c" && take("club-frock")) return "club-frock";
      if (take("frock")) return "frock";
      if (take("club-frock") && trumpEst.trump === "c") return "club-frock";
    }
    if (noloTricks <= 2 && !nolo.forcedSuit && take("nolo")) return "nolo";
    if (legal.pass) return "pass";
    if (queens && take("wedding")) return "wedding";
    return bids[0];
  }

  function seenIds(match, seat) {
    const seen = {};
    (match.hands[seat] || []).forEach(function (c) {
      seen[c.id] = true;
    });
    (match.trick || []).forEach(function (play) {
      seen[play.card.id] = true;
    });
    (match.playedIds || []).forEach(function (id) {
      seen[id] = true;
    });
    return seen;
  }

  function allCards() {
    const cards = [];
    SUITS.forEach(function (suit) {
      SUIT_ORDER.forEach(function (rank) {
        cards.push({ id: rank + suit, rank: rank, suit: suit });
      });
    });
    return cards;
  }

  function unseenCards(match, seat) {
    const seen = seenIds(match, seat);
    const others = (match.hands || []).filter(function (hand, i) {
      return i !== seat && hand && hand.length;
    });
    if (others.length) {
      const cards = [];
      others.forEach(function (hand) {
        hand.forEach(function (c) {
          cards.push(c);
        });
      });
      return cards;
    }
    return allCards().filter(function (c) {
      return !seen[c.id];
    });
  }

  function beats(card, other, trump, lead, call, strength) {
    return strength(card, trump, lead, call) > strength(other, trump, lead, call);
  }

  function currentBest(match, strength) {
    let best = null;
    (match.trick || []).forEach(function (play) {
      if (!best || strength(play.card, match.trump, match.leadSuit, match.partnerCall) > strength(best.card, match.trump, match.leadSuit, match.partnerCall))
        best = play;
    });
    return best;
  }

  function canEverBeat(card, match, seat, strength) {
    const lead = match.trick.length ? match.leadSuit : effectiveLead(card, match.trump);
    const mine = strength(card, match.trump, lead, match.partnerCall);
    return unseenCards(match, seat).some(function (other) {
      return strength(other, match.trump, lead, match.partnerCall) > mine;
    });
  }

  function effectiveLead(card, trump) {
    if (card.wild) return card.wild.suit;
    if (trump && card.rank === "q" && (card.suit === "c" || card.suit === "s")) return trump;
    return card.suit;
  }

  // Chance this card wins the trick if played now. An off-suit card that is not
  // trump cannot win, so its chance is 0. A card is 100% only when no unseen
  // card can beat it.
  function trickChance(card, match, seat, strength) {
    const lead = match.trick.length ? match.leadSuit : effectiveLead(card, match.trump);
    const mine = strength(card, match.trump, lead, match.partnerCall);
    if (match.trick.length && mine <= 0) return 0;
    const best = currentBest(match, strength);
    if (best && mine <= strength(best.card, match.trump, lead, match.partnerCall)) return 0;
    if (!canEverBeat(card, match, seat, strength)) return 1;
    const threats = unseenCards(match, seat).filter(function (other) {
      return strength(other, match.trump, lead, match.partnerCall) > mine;
    }).length;
    const left = 4 - (match.trick.length + 1);
    if (left <= 0) return 1;
    return Math.max(0.05, 1 - threats / (threats + 6));
  }

  // Chance this card is still useful later: high cards, and cards that have
  // become the top of their suit, score high. The 7 scores low.
  function keepChance(card, match, seat, strength) {
    const trump = match.trump;
    const lead = effectiveLead(card, trump);
    const mine = strength(card, trump, lead, match.partnerCall);
    const higher = unseenCards(match, seat).filter(function (other) {
      const suit = other.wild ? other.wild.suit : trump && other.rank === "q" && (other.suit === "c" || other.suit === "s") ? trump : other.suit;
      if (suit !== lead && !(trump && suit === trump && lead === trump)) return false;
      return strength(other, trump, lead, match.partnerCall) > mine;
    }).length;
    if (higher === 0) return 0.92;
    const rank = RANK_VALUE[card.rank] || 7;
    return Math.max(0.04, Math.min(0.85, (rank - 6) / 10 - higher * 0.08));
  }

  function cardById(hand, id) {
    for (let i = 0; i < hand.length; i++) if (hand[i].id === id) return hand[i];
    return null;
  }

  function weakest(cards, strength, match, lead) {
    return cards.slice().sort(function (a, b) {
      return strength(a, match.trump, lead, match.partnerCall) - strength(b, match.trump, lead, match.partnerCall);
    })[0];
  }

  function choosePlay(match, seat, legal, level, strength, rng) {
    const roll = rng || Math.random;
    const hand = match.hands[seat] || [];
    const cards = legal
      .map(function (id) {
        return cardById(hand, id);
      })
      .filter(Boolean);
    if (!cards.length) return legal[0];
    const zero = match.contract === "nolo" || match.contract === "updibuck";
    if (zero) return chooseMisere(match, seat, cards, level, strength, roll);

    const lead = match.trick.length ? match.leadSuit : null;
    const teamLead = seat === match.bidder || (match.partnerSeat != null && seat === match.partnerSeat);
    if (!match.trick.length && teamLead && match.trump) {
      const pull = cards.filter(function (card) {
        return effectiveLead(card, match.trump) === match.trump && trickChance(card, match, seat, strength) >= 0.85;
      });
      if (pull.length) {
        pull.sort(function (a, b) {
          return strength(b, match.trump, match.trump, match.partnerCall) - strength(a, match.trump, match.trump, match.partnerCall);
        });
        return pull[0].id;
      }
    }
    const scored = cards.map(function (card) {
      return {
        card: card,
        win: trickChance(card, match, seat, strength),
        keep: keepChance(card, match, seat, strength),
      };
    });
    const sure = scored.filter(function (row) {
      return row.win >= 1;
    });
    if (sure.length) {
      sure.sort(function (a, b) {
        return strength(a.card, match.trump, lead || effectiveLead(a.card, match.trump), match.partnerCall) -
          strength(b.card, match.trump, lead || effectiveLead(b.card, match.trump), match.partnerCall);
      });
      if (!isSigrist(level) && sure.length > 1 && roll() < (level === "easy" ? 0.28 : 0.12)) return sure[sure.length - 1].card.id;
      return sure[0].card.id;
    }

    const winners = scored.filter(function (row) {
      return row.win > 0;
    });
    const team = seat === match.bidder || (match.partnerSeat != null && seat === match.partnerSeat);
    const best = currentBest(match, strength);
    const partnerWinning = best && (best.seat === match.bidder || best.seat === match.partnerSeat);
    const lastToPlay = match.trick.length === 3;
    if (partnerWinning && (lastToPlay || (best && trickChance(best.card, match, best.seat, strength) >= 1))) {
      return discardId(scored, hand, level, strength, match, roll);
    }
    if (winners.length && (team || !partnerWinning)) {
      winners.sort(function (a, b) {
        return b.win - a.win || strength(a.card, match.trump, lead, match.partnerCall) - strength(b.card, match.trump, lead, match.partnerCall);
      });
      const pick = winners[0];
      const cheaper = winners.filter(function (row) {
        return row.win >= pick.win - 0.05;
      });
      cheaper.sort(function (a, b) {
        return strength(a.card, match.trump, lead, match.partnerCall) - strength(b.card, match.trump, lead, match.partnerCall);
      });
      if (!isSigrist(level) && cheaper.length > 1 && roll() < 0.15) return cheaper[cheaper.length - 1].card.id;
      return cheaper[0].card.id;
    }
    return discardId(scored, hand, level, strength, match, roll);
  }

  function discardId(scored, hand, level, strength, match, roll) {
    const call = match.partnerCall;
    const ranked = scored
      .filter(function (row) {
        if (!call || match.partnerPlayed) return true;
        const card = row.card;
        const called = call.unknown ? card.wild && card.wild.suit === call.suit : !card.wild && card.rank === call.rank && card.suit === call.suit;
        return !called;
      })
      .sort(function (a, b) {
        return a.keep - b.keep;
      });
    if (!ranked.length) ranked.push.apply(ranked, scored);
    ranked.sort(function (a, b) {
      return a.keep - b.keep;
    });
    let pick = ranked[0];
    if (!isSigrist(level) && ranked.length > 1 && roll() < (level === "easy" ? 0.22 : 0.1)) {
      const alt = ranked.find(function (row, i) {
        return i > 0 && row.keep <= 0.5 && row.card.id !== bestCardId(hand, match, strength);
      });
      if (alt) pick = alt;
    }
    return pick.card.id;
  }

  function bestCardId(hand, match, strength) {
    let best = hand[0];
    hand.forEach(function (card) {
      const lead = effectiveLead(card, match.trump);
      if (strength(card, match.trump, lead, match.partnerCall) > strength(best, match.trump, lead, match.partnerCall)) best = card;
    });
    return best ? best.id : null;
  }

  function chooseMisere(match, seat, cards, level, strength, roll) {
    const lead = match.trick.length ? match.leadSuit : null;
    const bidder = match.bidder;
    const defending = seat !== bidder;
    function cardStrength(card) {
      return strength(card, match.trump, lead || effectiveLead(card, match.trump), match.partnerCall);
    }
    function byStrength(list, highFirst) {
      return list.slice().sort(function (a, b) {
        return highFirst ? cardStrength(b) - cardStrength(a) : cardStrength(a) - cardStrength(b);
      });
    }
    let pool;
    if (!match.trick.length) {
      // A low lead is how a nolo stays lost. A high lead wins the trick unless
      // someone can beat it, which is how the flagged king of hearts lost.
      pool = byStrength(cards, false);
    } else {
      const best = currentBest(match, strength);
      const winning = best ? strength(best.card, match.trump, lead, match.partnerCall) : -1;
      const bidderWinning = !!(best && best.seat === bidder);
      if (defending && bidderWinning) {
        const beaters = cards.filter(function (card) {
          return cardStrength(card) > winning;
        });
        pool = beaters.length ? byStrength(beaters, false) : byStrength(cards, false);
      } else if (defending) {
        pool = byStrength(cards, false);
      } else {
        const losers = cards.filter(function (card) {
          return cardStrength(card) < winning;
        });
        pool = losers.length ? byStrength(losers, true) : byStrength(cards, false);
      }
    }
    if (!isSigrist(level) && pool.length > 1 && roll() < (level === "easy" ? 0.25 : 0.1)) return pool[1].id;
    return pool[0].id;
  }

  function cloneMatch(match) {
    return JSON.parse(JSON.stringify(match));
  }

  function bidderTricks(match) {
    return (match.tricks && match.tricks[match.bidder]) || 0;
  }

  const updiCache = {};

  function updiKey(match) {
    const hands = (match.hands || [])
      .map(function (hand) {
        return (hand || [])
          .map(function (card) {
            return card.id;
          })
          .sort()
          .join(",");
      })
      .join("|");
    const trick = (match.trick || [])
      .map(function (play) {
        return play.seat + ":" + play.card.id;
      })
      .join(",");
    return [match.deal || 0, match.bidder, match.turn, match.tricksPlayed || 0, hands, trick].join("/");
  }

  function sortUpdiRank(ranked, seat, bidder) {
    ranked.sort(function (a, b) {
      if (seat === bidder) return a.tricks - b.tricks || b.wins - a.wins;
      return b.tricks - a.tricks || a.wins - b.wins;
    });
    return ranked;
  }

  // Updibuck search. Hands are face up, so the reply is exact. The bidder tries
  // to finish with 0 tricks. Everyone else tries to make the bidder take tricks.
  // A move is scored by the tricks the bidder is forced to take if everyone
  // answers as well as they can. Ties go to the move with more winning replies
  // still open. Finished positions are cached, so the next bot can reuse that
  // search instead of starting over. Branches that cannot beat the best reply
  // already found are pruned. The search can yield so the table stays usable.
  function* searchUpdibuckSteps(engine, match, seat, budgetMs, sliceMs) {
    const started = Date.now();
    const bidder = match.bidder;
    const legal = engine.legalPlays(match, seat);
    const cached = updiCache[updiKey(match)];
    if (cached) return cached;
    if (legal.length <= 1) {
      const only = { id: legal[0], ranked: legal.map(function (id) { return { id: id, tricks: 0, wins: 1 }; }) };
      updiCache[updiKey(match)] = only;
      return only;
    }

    function terminal(state) {
      if (state.phase === "scored" || state.phase === "done" || state.phase === "misdeal") return bidderTricks(state);
      if ((state.tricksPlayed || 0) >= 8) return bidderTricks(state);
      return null;
    }

    function step(state, cardId) {
      const next = cloneMatch(state);
      const err = engine.act(next, { seat: next.turn, type: "play", cardId: cardId });
      if (err) return null;
      if (next.phase === "collect") engine.act(next, { seat: 0, type: "collect" });
      return next;
    }

    let sliceStart = Date.now();
    function* breathe() {
      if (!sliceMs) return;
      if (Date.now() - sliceStart < sliceMs) return;
      yield;
      sliceStart = Date.now();
    }

    function* search(state, depthLeft, alpha, beta) {
      const done = terminal(state);
      if (done != null) return { tricks: done, wins: done === 0 ? 1 : 0 };
      const hit = updiCache[updiKey(state)];
      if (hit && hit.ranked && hit.ranked.length && (hit.final || hit.depth >= depthLeft)) {
        return { tricks: hit.ranked[0].tricks, wins: hit.ranked[0].wins };
      }
      if (depthLeft <= 0 || Date.now() - started > budgetMs) {
        const taken = bidderTricks(state);
        return { tricks: taken, wins: taken === 0 ? 1 : 0, partial: true };
      }
      const actor = state.turn;
      const plays = engine.legalPlays(state, actor);
      const maximizingLoss = actor !== bidder;
      let best = null;
      let complete = true;
      const ranked = [];
      for (let i = 0; i < plays.length; i++) {
        yield* breathe();
        const next = step(state, plays[i]);
        if (!next) continue;
        const got = yield* search(next, depthLeft - 1, alpha, beta);
        if (got.partial) complete = false;
        ranked.push({ id: plays[i], tricks: got.tricks, wins: got.wins });
        if (!best) best = got;
        else if (maximizingLoss) {
          if (got.tricks > best.tricks || (got.tricks === best.tricks && got.wins < best.wins)) best = got;
        } else if (got.tricks < best.tricks || (got.tricks === best.tricks && got.wins > best.wins)) best = got;
        if (maximizingLoss) {
          if (best.tricks > beta.tricks) break;
          if (best.tricks > alpha.tricks) alpha = best;
        } else {
          if (best.tricks < alpha.tricks) break;
          if (best.tricks < beta.tricks) beta = best;
        }
        if (Date.now() - started > budgetMs) {
          complete = false;
          break;
        }
      }
      if (complete && ranked.length === plays.length && ranked.length) {
        sortUpdiRank(ranked, actor, bidder);
        updiCache[updiKey(state)] = { id: ranked[0].id, ranked: ranked, depth: depthLeft };
      }
      return best || { tricks: bidderTricks(state), wins: 0 };
    }

    let ranked = legal.map(function (id) {
      return { id: id, tricks: 8, wins: 0 };
    });
    const open = { tricks: -1, wins: 0 };
    const closed = { tricks: 9, wins: 0 };
    for (let depth = 2; depth <= 16; depth++) {
      const nextRank = [];
      for (let i = 0; i < legal.length; i++) {
        yield* breathe();
        const next = step(match, legal[i]);
        if (!next) continue;
        const got = yield* search(next, depth, open, closed);
        nextRank.push({ id: legal[i], tricks: got.tricks, wins: got.wins });
        if (Date.now() - started > budgetMs) break;
      }
      if (nextRank.length === legal.length) ranked = nextRank;
      if (Date.now() - started > budgetMs) break;
    }
    sortUpdiRank(ranked, seat, bidder);
    const found = { id: ranked[0].id, ranked: ranked, depth: 16, final: true };
    updiCache[updiKey(match)] = found;
    return found;
  }

  function searchUpdibuck(engine, match, seat, budgetMs) {
    const steps = searchUpdibuckSteps(engine, match, seat, budgetMs, 0);
    let step = steps.next();
    while (!step.done) step = steps.next();
    return step.value;
  }

  function searchUpdibuckAsync(engine, match, seat, budgetMs, done, alive) {
    const cached = updiCache[updiKey(match)];
    if (cached && cached.ranked && cached.ranked.length) {
      done(cached);
      return;
    }
    const steps = searchUpdibuckSteps(engine, match, seat, budgetMs, 12);
    function pump() {
      if (alive && !alive()) return;
      const slice = Date.now();
      let step = steps.next();
      while (!step.done && Date.now() - slice < 12) step = steps.next();
      if (alive && !alive()) return;
      if (step.done) done(step.value);
      else setTimeout(pump, 0);
    }
    pump();
  }

  function pickRanked(ranked, level, strength, match, rng) {
    const roll = rng || Math.random;
    if (!ranked.length) return null;
    const weights = isSigrist(level) ? [0.8, 0.18, 0.02] : level === "fair" ? [0.5, 0.45, 0.05] : [0.3, 0.55, 0.1, 0.05];
    let slot = roll();
    let index = weights.length - 1;
    for (let i = 0; i < weights.length; i++) {
      if (slot < weights[i]) {
        index = i;
        break;
      }
      slot -= weights[i];
    }
    if (index >= ranked.length) index = ranked.length - 1;
    const choice = ranked[index];
    const winning = ranked.filter(function (row) {
      return row.tricks === 0;
    });
    if (choice.tricks > 0 && winning.length && index < 2 && isSigrist(level)) return winning[0].id;
    if (choice.tricks > 0 && index >= (isSigrist(level) ? 2 : 2)) {
      const hand = match.hands[match.turn] || [];
      const card = cardById(hand, choice.id);
      if (card && choice.tricks > 0) {
        const weakestLegal = ranked
          .map(function (row) {
            return cardById(hand, row.id);
          })
          .filter(Boolean)
          .sort(function (a, b) {
            return strength(a, null, match.leadSuit, null) - strength(b, null, match.leadSuit, null);
          })[0];
        if (weakestLegal && !winning.length) return weakestLegal.id;
      }
    }
    return choice.id;
  }

  function bidderCannotWinTrick(engine, match) {
    if (!match.trick.length || match.bidder == null) return false;
    const best = currentBest(match, engine.strength);
    if (!best) return false;
    const bidderPlayed = match.trick.some(function (play) {
      return play.seat === match.bidder;
    });
    if (bidderPlayed) return best.seat !== match.bidder;
    const lead = match.leadSuit;
    const winning = engine.strength(best.card, match.trump, lead, match.partnerCall);
    const hand = match.hands[match.bidder] || [];
    const followers = hand.filter(function (card) {
      return engine.effectiveSuit ? engine.effectiveSuit(card, match.trump) === lead : card.suit === lead;
    });
    const pool = followers.length ? followers : hand;
    return !pool.some(function (card) {
      return engine.strength(card, match.trump, lead, match.partnerCall) > winning;
    });
  }

  function dumpUpdibuck(engine, match, seat, legal) {
    if (seat === match.bidder || !bidderCannotWinTrick(engine, match)) return null;
    const hand = match.hands[seat] || [];
    const lead = match.leadSuit;
    const best = currentBest(match, engine.strength);
    const winning = best ? engine.strength(best.card, match.trump, lead, match.partnerCall) : -1;
    const cards = (legal || [])
      .map(function (id) {
        return cardById(hand, id);
      })
      .filter(Boolean)
      .sort(function (a, b) {
        return engine.strength(b, match.trump, lead, match.partnerCall) - engine.strength(a, match.trump, lead, match.partnerCall);
      });
    const losers = cards.filter(function (card) {
      return engine.strength(card, match.trump, lead, match.partnerCall) < winning;
    });
    const pick = losers[0] || cards[0];
    return pick ? pick.id : null;
  }

  function chooseUpdibuck(engine, match, seat, level, rng, budgetMs) {
    const found = searchUpdibuck(engine, match, seat, budgetMs == null ? 8000 : budgetMs);
    const picked = pickRanked(found.ranked, level, engine.strength, match, rng) || found.id;
    return dumpUpdibuck(engine, match, seat, engine.legalPlays(match, seat)) || picked;
  }

  function chooseUpdibuckAsync(engine, match, seat, level, rng, budgetMs, done, alive) {
    searchUpdibuckAsync(
      engine,
      match,
      seat,
      budgetMs == null ? 8000 : budgetMs,
      function (found) {
        const picked = pickRanked(found.ranked, level, engine.strength, match, rng) || found.id;
        done(dumpUpdibuck(engine, match, seat, engine.legalPlays(match, seat)) || picked);
      },
      alive
    );
  }

  function cachedUpdibuck(match) {
    const hit = updiCache[updiKey(match)];
    return hit && hit.ranked && hit.ranked.length ? hit : null;
  }

  function clearUpdibuckCache() {
    Object.keys(updiCache).forEach(function (key) {
      delete updiCache[key];
    });
  }

  function chooseTrump(hand, allowed) {
    const best = bestTrumpEstimate(hand, allowed);
    return best ? best.trump : allowed && allowed[0];
  }

  function chooseCall(calls, hand) {
    if (!calls || !calls.length) return null;
    const groups = suitGroups(hand);
    let best = calls[0];
    let bestLen = -1;
    calls.forEach(function (call) {
      const len = call.unknown ? 0 : (groups[call.suit] || []).length;
      if (len > bestLen) {
        bestLen = len;
        best = call;
      }
    });
    return best;
  }

  return {
    countLine: countLine,
    trumpOrder: trumpOrder,
    estimateWithTrump: estimateWithTrump,
    bestTrumpEstimate: bestTrumpEstimate,
    noTrumpEstimate: noTrumpEstimate,
    misereEstimate: misereEstimate,
    chooseBid: chooseBid,
    choosePlay: choosePlay,
    chooseUpdibuck: chooseUpdibuck,
    chooseUpdibuckAsync: chooseUpdibuckAsync,
    cachedUpdibuck: cachedUpdibuck,
    clearUpdibuckCache: clearUpdibuckCache,
    chooseTrump: chooseTrump,
    chooseCall: chooseCall,
    trickChance: trickChance,
    keepChance: keepChance,
    jitter: jitter,
    isSigrist: isSigrist,
  };
});
