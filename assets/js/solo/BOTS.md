# Solo bot logic

This is the decision logic the practice players use. Sigrist bots follow it directly. Fair bots use the same logic, but each trick estimate has a 20% chance to be one trick high or one trick low. Easy bots have that chance 40% of the time. Easy and fair bots also sometimes pick a slightly worse card, described under Play.

## Counting tricks

A line of cards is counted from the top.

Trump order is Queen of Clubs, the 7 of trump, Queen of Spades, then Ace, King, Queen, Jack, 10, 9, 8 of trump. The printed queen of clubs or spades is omitted when that queen is already one of the top trump cards. Queen of Clubs always counts as one trick when the hand holds it.

Plain suits run Ace, King, Queen, Jack, 10, 9, 8, 7.

The count works like this:

1. Every card held in an unbroken run from the top counts as one trick.
2. If the top card is missing, the second card counts only when the hand also holds another card of that line. The lowest spare card is then set aside and is not counted again.
3. After that, a gap of one missing rank still lets the next held card count.
4. A gap of two missing ranks counts only when another card of the line can be set aside. The example hand Queen of Clubs, 7 of trump, King of trump, and 8 of trump counts as 3 trump tricks: the Queen and the 7 are sure, and the 8 is set aside so the King can count across the Queen of Spades and the Ace.
5. A gap of three or more stops the count.
6. In a plain suit, a card below the King does not count just because a gap was skipped. Those cards only count when they sit in the run from the top.

With a trump suit, the trump line is counted first. The other three suits are counted as plain suits. Queen of Clubs, Queen of Spades, and the trump suit are not counted again as plain-suit tricks. The total is trump tricks plus suit tricks.

With no trump, all four suits are plain suits, and the total is the suit-trick count.

The bot tries clubs, spades, hearts, and diamonds and keeps the trump with the highest total. That same total is the estimate used for a frock, a wedding, a solo, and a solo-du. The no-trump total is the estimate used for a grando and a grando-du.

## Nolo and updibuck counts

These contracts count tricks the hand is likely to be forced to take, not tricks it hopes to win.

- A suit whose lowest card is a jack or higher cannot duck, so it counts as a trick. A singleton jack, queen, king, or ace is treated as a forced trick.
- An ace counts as most of a trick, because it usually wins when that suit is led. A king with no low card adds a smaller share.
- A suit of four or more cards that does not hold the 7 is likely to be forced later. Someone else has the 7, and the high cards come due after the low cards are gone. A run such as 8 through queen is the usual case. Updibuck weighs this more heavily, because every hand is face up and the other players can lead that suit on purpose.
- A void helps. Each missing suit is a chance to throw a dangerous card away, so each void cancels part of one likely trick. Fewer suits makes an updibuck safer.

A nolo is considered only when this count is 2 or less and no suit is a forced trick. An updibuck is considered only when the updibuck count is 1 or less, the hand holds no ace, no suit is a forced singleton, and no suit's lowest card is a 10 or higher.

## Bidding

The bot bids the strongest contract the estimate supports, and only if that bid is still legal:

- Grando-du when the no-trump suit tricks are 8.
- Solo-du when the best trump total is 8.
- Grando when the no-trump suit tricks are at least 5.
- Updibuck when the updibuck count is at most 1, the hand holds no ace, and the suit floors above are safe.
- Solo when the best trump total is at least 5.
- Wedding when the hand holds both black queens and the best trump total is under 5.
- Club frock when clubs is the best trump and the total is 3 or 4. Otherwise a frock in that same 3-to-4 range.
- Nolo when the nolo count is at most 2 and no suit is a forced trick.
- Otherwise pass.

A player who is already out may bid only a club frock or a wedding, and otherwise passes. Both black queens still force a wedding or a higher bid, because passing is illegal with both queens.

When the bid wins, the bot names the legal trump with the best total. It calls the partner card in the suit where it holds the most cards. If the first five tricks are already won, a Sigrist bot goes through only when the same estimate still shows at least 3 tricks.

## Play

Before a card is chosen, each legal card gets two scores, and both are recomputed from the cards still unseen.

- Trick chance is the chance this card wins the trick if it is played now. A card that is not the led suit and not trump cannot win, so an off-suit ace has trick chance 0. A card is 100% only when no unseen card can beat it.
- Keep chance is how useful the card still is later. An ace, or a card that has become the top of its suit, scores high. A 7 scores low.

On a normal contract:

- If the partner is already winning and the remaining players cannot beat that card, the bot throws off instead of overtaking.
- If a 100% card can win the trick, a Sigrist bot plays the weakest such card. Fair and easy bots usually do the same, and sometimes play a stronger sure winner.
- If the bot can win but not for certain, it plays the cheapest card among the best chances.
- If it cannot win, it throws the legal card with the lowest keep chance. That is the least useful card, not the ace. Fair and easy bots sometimes throw a slightly more useful card. They almost never throw a card above 50% keep chance, and never the best card in the hand.
- When the bidding side is on lead and holds a trump that is still likely to win, it leads the highest such trump to pull trump.

Nolo does not use the winning logic. On lead, the bidder plays the lowest legal card, so a high card is not left to win the trick. When following, the bidder plays the highest card that still loses the trick, so dangerous cards leave the hand. If every legal card wins, the bidder plays the lowest of them. The other players do the opposite: they lead low, and they beat the bidder when the bidder is winning the trick.

In updibuck, once the bidder can no longer win the trick, every other player throws the highest card that still loses the trick. If every legal card wins, that player throws the highest card. The partner card is required only when its suit is led. A player who cannot follow throws a low card and keeps the partner card.

## Updibuck

Updibuck hands are face up, so the bot searches the replies instead of guessing. The bidder tries to finish with no tricks. Every other player tries to make the bidder take tricks. A move is ranked first by how many tricks the bidder is forced to take if everyone answers well, and then by how many winning replies stay open.

The search deepens until its time budget. It runs in short slices, so the table stays usable while the bots think. Finished positions are cached, and a later bot reuses that search instead of starting the same search again. Branches that cannot beat the best reply already found are pruned. The search for a position happens once. The chosen move is:

- Sigrist: 80% the best move, 18% the second, 2% the third. If that third choice cannot still win, the bot plays the lowest card.
- Fair: 50% the best, 45% the second, 5% the third.
- Easy: 30% the best, 55% the second, 10% the third, 5% the fourth. A fourth choice may be a misplay.

## What stayed the same

Illegal bids and illegal cards are still rejected, and the easy bot can still try one of those illegal actions and be refused. The table still laughs or scolds after a refused action. Bot names, seating, and the rule that only four players take part in a hand are unchanged.
