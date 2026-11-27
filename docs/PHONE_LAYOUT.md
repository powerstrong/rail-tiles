# Phone layout

The family plays on a Galaxy S24+, a Z Fold5 and a Z Fold6, folded and unfolded, mostly as the
installed app and sometimes in the browser. Two complaints started this: on some screens the
board was too small, and on others every stage needed a scroll down to reach a button. These
rules apply to every world, every 실험실 game and every new screen.

## Rules

1. **The play screen is one screen.** No scrolling for anything used during play: the board,
   the status line, the move controls (undo / reset / hint / mode or tool buttons, d-pad) and
   the way back. The clear card shows its stars, "다음 스테이지 →" and "스테이지 고르기" without
   scrolling.
2. **The board gets every pixel that is left.** Headings stay on one or two short lines. Rules,
   long stories, star guides and other rarely used text go behind a small button (규칙 보기,
   도움말) or below the controls, past the fold. They never push the board or controls down.
3. **Use the width of an unfolded Fold.** No narrow centred column. On a wide screen held
   sideways the board takes the left column at full height and the header, status and controls
   stand beside it.
4. **Touch targets at least 44px.** Board cells may go down to about 32px only when the board
   would not fit otherwise.
5. **Size with CSS and the shared fit code, not with guesses about the browser bar.** `dvh`,
   `clamp()`, `aspect-ratio`, container sizes, `BoardMap` / `useFitBoard`. A layout must work
   both in the installed app and in a browser tab about 90px shorter.
6. **The Flip cover screen (max-height 480px) keeps its own layout** in `src/coverScreen.css`
   and `src/ui/BoardFirst.tsx`. Leave that media rule alone; do not add another
   `(max-height: 480px)` rule (an e2e test counts it).

## Target viewports

Portrait CSS viewports as the installed app; the browser height is 90px less.

| Phone | App | Browser |
| --- | --- | --- |
| Galaxy S24+ | 384×832 | 384×742 |
| Z Fold5 folded (cover) | 344×882 | 344×792 |
| Z Fold5 unfolded | 690×829 | 690×739 |
| Z Fold5 unfolded, sideways | 829×690 | 829×600 |
| Z Fold6 folded (cover) | 369×905 | 369×815 |
| Z Fold6 unfolded | 707×823 | 707×733 |
| Z Fold6 unfolded, sideways | 823×707 | 823×617 |
| Z Flip cover (kept working) | 360×300…374×330 | |

The list lives in `e2e/phoneViewports.ts`.

## How the shared pieces do it

- **`BoardFirst` + `BoardMap`** (`src/ui/BoardFirst.tsx`) wrap every world's board. On the Flip
  cover screen they make a 100dvh play viewport. On taller phones and small tablets
  (`FIT_QUERY`: min-height 481px, max-width 1100px; desktop windows keep the plain page) a play
  screen whose `<main>` has the class **`play-fit`** gets a fitted map: `BoardMap` measures everything from the top of
  the page down to the last element marked **`play-keep`**, gives the board the height that is
  left, and scales the board drawing (`transform: scale`, so taps and SVG coordinates still
  work) to fit. Controls placed beside the map (wide screens) are not counted, and the board
  never refits while a finger is down on it (it catches up when the finger lifts).
- **`useFitBoard`** (`src/ui/useFitBoard.ts`) does the same for the board-and-dock worlds
  (`.game`: train, ice, depot, space, machine, clock, volcano) through `--reserve`; it skips
  children that stand beside the board.
- **`src/phoneLayout.css`** holds the tall-screen rules: the fitted map, compact headings per
  world, the inline clear card right under the tools (`.play-fit .stage-clear`, the class every
  `StageCompletion` card has; it is also `play-keep`, so the board shrinks to make room for it), the two-column layout for wide screens held sideways
  (`min-width: 760px`, `max-width: 1100px`, landscape), the route map with its place card beside
  the map on wide screens, and the stage list's sticky "▶ 다음 판" button.
- **`StageSelect`** opens scrolled to the next stage to play and keeps a sticky button that
  starts it, so a long world never needs a scroll to carry on.
- **실험실 (`src/lab2`)** has its own one-screen play layout (`LabLayout` in `src/lab2/kit.tsx`:
  status, board fitted by container size, tools; tools move beside the board on wide or short
  screens) and a clear card at the bottom, in the flow, so the board shrinks above it and stays
  in view. Its stage list (five stages, one chapter, per row on phones) does the same as `StageSelect`: it opens at
  the next stage and has a sticky "▶ 다음 판" button. Screenshots of every lab game and the cloud
  nonogram on every viewport: `PW_PORT=<port> SHOTS=<dir> npx playwright test -c
  e2e/tools/shots.config.ts labShots` (add `DARK=1` for the dark theme).

## Checklist for a new world or lab game

1. Wrap the board in `<BoardFirst status={…}><BoardMap>…</BoardMap></BoardFirst>`.
2. Put `play-fit` on the screen's `<main>` and `play-keep` on the move-control row(s) and any
   status line that must stay visible (and on a d-pad, a hint "apply" button, a colour palette).
3. In the JSX order, put the controls right after the board; star guides, legends, long notes
   and rules come after them.
4. Nothing that appears during play may change height above the controls (reserve its line,
   or keep it to one line), or the board would jump between taps.
5. Keep the header to one row (back · title · sound) and the heading to one or two lines. Give
   rules a 44px "규칙 보기" button; when opened they may cover the board (absolute/fixed sheet)
   or push it, but the board refits.
6. Remove any `max-width` on the board itself inside `.play-fit`: `BoardMap` fits it by height.
7. Use `StageCompletion` for the clear card and put it right after the tools in the JSX; inside
   `.play-fit` the board makes room for it, so stars, buttons and the finished board all show.
8. Buttons at least 44×44px; no fixed pixel heights that assume a browser bar.
9. Check it: add the world to `SAMPLE` in `e2e/phone-layout.e2e.ts` (and its board selector to
   `e2e/worldCourses.ts`), run `PW_PORT=<port> npm run test:browser`, and look at screenshots on
   every viewport:
   `PW_PORT=<port> SHOTS=<dir> SHOT_WORLDS=<world> npx playwright test -c e2e/tools/shots.config.ts`
   (it writes `<viewport>--<world>-play.png` / `-clear.png` and prints board sizes).
10. Things to look for in the screenshots: board too small (less than about 55% of the width on a
   portrait phone), controls or the clear card's buttons below the bottom edge, a narrow column
   with empty sides on the unfolded Fold, text cut off or overflowing sideways, and the Flip
   cover screen still working.
