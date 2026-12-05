# Communist Poker

No-Limit Texas Hold'em with one rule change: **the chip leader is taxed.** Whenever the player with the most chips wins a pot, 20% of their winnings is taken into a **NEXT POT** stack, and whoever wins the next hand collects it. The leader wears a top hat 🎩 so everyone knows who to chase. Play against bots or with friends on one screen.

**Play:** https://communist-poker.vercel.app

**Status:** Playable and tested (December 2026). Installs as an app and plays offline. Desktop browser is the target; phones work but aren't polished.

![The table: Dex wears the top hat, 59 chips sit in the NEXT POT](docs/table.png)

![The tax landing: stamp, flying chips, NEXT POT](docs/tax.gif)

## How to play

1. Pick 2 to 6 seats (you plus bots, or friends passing one screen) and hit Deal me in.
2. Play No-Limit Hold'em as usual: fold, check/call, raise (keys F, C, R; on a phone just tap).
3. Look for the 🎩. Whoever has the most chips wears it, and if they win a hand 20% of their winnings goes to the NEXT POT.
4. The NEXT POT is extra money in the middle of the next hand. Win that hand and it's yours.
5. The last player holding chips wins. Short stacks: the NEXT POT is your comeback. Leader: win big pots, but expect to be taxed.

## The rule

- The player with the most chips at the **start of a hand** wears the hat for that hand. Tied for most chips? Everyone tied wears one.
- **House rules:** the setup screen lets you pick the tax: a fixed 10%, 20% (classic, the default), 30% or 50%, or the **Wealth tax**, which climbs with the hat's lead over the runner-up (under 1.25x: 10%, under 2x: 20%, under 3x: 35%, beyond: 50%). A top-bar pill and the tax stamp show the rate in force. Everything below says 20%; read it as your chosen rate.
- When the hat wins a pot, 20% of what they win from it is taxed (rounded down to whole chips; the leader keeps the remainder).
- Splits are taxed on the hat's share only. Side pots are taxed only if the hat wins them. If the hat loses or folds, nothing is taxed. If everyone folds to the hat, the tax still applies.
- Taxed chips become the **NEXT POT**: dead money added to the next hand's pot, winnable by anyone. If the hat wins that pot, the carried chips count too and get taxed again.
- Chips are never created or destroyed; the engine checks it after every hand.

When the tax lands, a stamp slams down on the leader, the taxed chips fly to the NEXT POT stack in the middle of the table, and the log says who paid.

## Features

- **Phone friendly:** a tall table, compact seats and big touch buttons that fit a 375px screen.
- **How-to-play overlay** the first time you start a game (reopen with the **?** button) and a **Stats** tab: session totals per player (wins, chips won, hat hands, tax paid), tiles for total tax and biggest pot, and a hand-by-hand history that survives a reload.
- **Sound and juice:** a stamp thud and a sour little sting when the tax lands, the hat dropping onto the new leader, a red flash across the felt (all respect your sound setting and reduced-motion).
- **Bots that know about the tax:** the hat needs better hands because it only keeps 80% of a pot; short stacks and the NEXT POT make bots looser; stronger postflop reads, varied bet sizes, slow-plays and a few random defends so they are harder to bluff or read.

Everything else is from the shared Foundry poker starter: full No-Limit Hold'em (blinds, side pots, uncalled-bet refunds, split pots), 2 to 6 seats, bots at four levels with six play styles, hot-seat pass screens, optional rising blinds, winning-hand highlights, hand log and Rules tab, installable offline PWA, keyboard controls (F fold, C/Space check/call, R/Enter raise, A all-in, N next hand).

## Run it locally

```powershell
npm ci
npm run dev        # http://127.0.0.1:5390
npm test
npm run build
```

Stack: TypeScript, React, Vite, Vitest. No server, no accounts, play chips only. The variant lives in `src/variant/communist.ts` (the payout hook), with the tax animation in `src/ui/Table.tsx`.

## Verification

- **111 automated tests** (`npm test`): the 89 starter tests plus `tests/communist.test.ts`: tax math and flooring, tied leaders, leader wins whole / loses / folds-to-leader, split pots (including an odd chip), a side pot only, carry rolling across several hands (including carried chips being taxed), chip conservation, the hat badge and the log line the animation reads; and `tests/communist-bots.test.ts` (the tax-aware bot calls less than a plain one, and the variant bot only plays legal moves with chips conserved).
- **Bot strength:** in a 30-game, 4-seat simulation (2 new-logic bots vs 2 old ones, same style and level) the new bots finished about 97 chips per game ahead. That sample is small and noisy, so treat it as "not worse and probably better".
- **Levels:** four bot levels (Easy, Medium, Hard, Expert). In 12-game, 4-seat simulations Hard finished about 47 chips per game ahead of Medium; Expert came out level with Hard (-14, within noise), so Expert is 'Hard with more thinking and sharper reads', not a proven step up.
- **Browser play-tests:** a second Sonnet pass (desktop 50 hands, phone 25 hands, hot-seat, resume) found no tax or chip errors; it found a reload mid-hand re-dealing a fresh hand, a phone action bar taller than the screen, small tap targets and a clipped tax stamp. All fixed, and a host test now checks that a reload resumes the same hand.
- **Final play-test** (Sonnet agent on a production build, 75 hands incl. Expert bots, heads-up and a phone pass): chips conserved after every hand; 26 taxed hands all exactly floor(20%) including 6 where carried chips were taxed again; the Stats tiles, table and history matched an independent tally at ~20 checkpoints; 7 mid-hand reloads each resumed the identical hand; no console errors. Open nits: the tax stamp can overlap a top seat's "+N" label on desktop; all-in and multi-pot hands were only lightly exercised.
- **Phone check:** layout checked at 375 to 390px in headless Chromium with touch emulation; not tried on a real phone.
- **Browser play-test:** a Sonnet agent drove the live site in headless Chromium (2026-12-03): 141 hands over 12 games (2 to 6 seats), table total checked after every hand (always conserved); 59 taxed hands, every one exactly floor(20%) of the hat's gross win, including 22 where the carried NEXT POT was itself taxed; tied hats, a taxed split pot, the carry paid to the next winner, the hat moving, and the stamp, flying chips and log line on every tax. It found the NEXT POT stack covering the board and logo (fixed by moving it beside the pot); the stale status line behind the game-over screen was fixed in the polish pass; the unexplained final carry remains.
- **Not tested:** real phones and tablets, iOS install, screen readers, real people playing hot-seat.

## Known limitations

- No online multiplayer. Hot-seat only.
- Bots are heuristic (equity against random hands, discounted for betting), not solver-based.
- When the game ends with a NEXT POT pending, the winner just receives it with no explanation on the results screen.
- The leader is set at hand start, so a player who takes the lead mid-hand isn't taxed until the next one.
- Desktop first: the layout is cramped on a phone.

## Story

Zach builds small games under Foundry. This one is a poker variant from a short video: "Communist poker", where the rich leader can't run away because 20% of their wins is redistributed through the next pot. It is copied from Foundry's poker starter.

## AI assistance and Zach's role

Built with heavy AI assistance: Claude (Anthropic) wrote the code, tests and docs in Claude Code sessions, and AI agents play-tested it in a browser. Zach chose the variant and its rules and set the requirements (publication standard, hat and tax animation, tests).

## Attribution

- Rules from a short "Communist poker" video by Bink Poker Games.
- Fonts: [Inter](https://rsms.me/inter/) and [Unbounded](https://github.com/googlefonts/unbounded), SIL Open Font License 1.1, bundled via Fontsource.
- Card faces, chips, icon and sounds are drawn or synthesized in code; no third-party art or audio.

## License

No license. All rights reserved; source is public to read.
