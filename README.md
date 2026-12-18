# RPS Arena - Rock Paper Scissors

A neon sci-fi Rock Paper Scissors game built with only **HTML5, CSS3 and vanilla JavaScript**. No frameworks, no libraries, no build step.

## Features

- Play Rock, Paper or Scissors against the Core AI
- 3-2-1 countdown with shaking hands, then an animated reveal
- Live scores for You and Core AI, plus a streak counter
- Best score saved in `localStorage` (kept after reset)
- Recent rounds history (last 5 results)
- Sound effects (generated with the Web Audio API) with an on/off toggle that is remembered
- Reset button (also cancels a round in progress)
- Clicks are locked while a round is animating
- Keyboard controls
- Responsive, mobile-first layout with glassmorphism cards and a dark gradient theme
- Accessible: semantic HTML, ARIA labels, live result messages, reduced-motion support

## Project structure

```
rock-paper-scissors/
├── index.html   # page structure
├── style.css    # theme, layout, animations
├── script.js    # game logic
└── README.md
```

## How to run

1. Download or clone the folder.
2. Open `index.html` in any modern browser.

That's it. No installation needed.

## How to play

Pick a move with the buttons or the keyboard. The result appears after the countdown.

| Key | Move     |
| --- | -------- |
| R   | Rock     |
| P   | Paper    |
| S   | Scissors |

### Rules

- Rock beats Scissors
- Scissors beats Paper
- Paper beats Rock
- Same choice on both sides is a draw (scores and streak stay the same)

## Deploy to GitHub Pages

1. Push the folder to a GitHub repository.
2. Go to **Settings > Pages**.
3. Under **Source**, choose the `main` branch and the root folder, then save.
4. Your game will be live at `https://<your-username>.github.io/<repo-name>/`.

## Tech

- HTML5
- CSS3 (custom properties, grid, flexbox, backdrop-filter, keyframe animations)
- Vanilla JavaScript (ES6+)

## Customize

- Colors: edit the CSS variables at the top of `style.css` (`--violet`, `--cyan`, `--blue`, and others).
- Countdown speed: change `COUNTDOWN_STEP_MS` in `script.js`.
- History length: change `HISTORY_LIMIT` in `script.js`.

