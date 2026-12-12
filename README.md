# Dash's Number Quest 🦖

A colorful adventure game that teaches little kids (ages 3 to 5) to **count from 1 to 100 in English**.

Kids walk Dash the dinosaur around 10 big worlds, finding glowing number bubbles **in order**.
Every number is shown big, written as a word ("twenty-three"), and **spoken out loud**.

**Play it:** https://jackelamen.github.io/counting-game/

## The adventure

| Island | Numbers | World |
| --- | --- | --- |
| 1 | 1 to 10 | Sunny Meadow (butterflies) |
| 2 | 11 to 20 | Sandy Beach (crabs) |
| 3 | 21 to 30 | Jungle Jumble (parrots) |
| 4 | 31 to 40 | Snowy Peaks (penguins) |
| 5 | 41 to 50 | Candy Land (gummy friends) |
| 6 | 51 to 60 | Desert Dunes (lizards) |
| 7 | 61 to 70 | Under the Sea (fish) |
| 8 | 71 to 80 | Volcano Valley (ember buddies) |
| 9 | 81 to 90 | Outer Space (aliens) |
| 10 | 91 to 100 | Rainbow Castle (bunnies) |

- The number to find **glows**, and a big arrow at the edge of the screen points the way.
- Touching the wrong number gives a gentle *boing* and the voice says which number it was and which one to find.
- If a kid gets stuck, a sparkly star trail appears and the voice reminds them which number to find.
- After every world there is a party, and everyone **counts all 10 numbers together**.
- The **Number Chart** (orange grid button on the map) shows 1 to 100. Tap any number to hear it, or use
  "1, 2, 3..." and "10, 20, 30..." to count along.
- Finish all 10 worlds to become a **Counting Champion** 🏆.
- Progress is saved in the browser.

## Controls

| | |
| --- | --- |
| Touch / mouse | Tap or hold anywhere and Dash walks there |
| Keyboard | Arrow keys or WASD to walk, Space to jump, Esc for the map |
| Gamepad | Left stick or D-pad to walk, A to jump |
| Speaker in the top bubble | Hear the number to find again |

Grown-up tip: to skip ahead, press and hold a locked island on the map for 3 seconds.

## Tech

Plain HTML5 canvas and JavaScript. No build step, no image or sound files: all art is drawn in code,
the music and sound effects are synthesized with the Web Audio API, and the voice uses the browser's
built-in speech (Web Speech API). Turn the device volume up! Works best in Chrome, Edge, or Safari.

Run locally by opening `index.html` in a browser.
