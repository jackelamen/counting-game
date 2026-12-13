# Dash's Number Quest 🦖

A colorful adventure game that teaches little kids (ages 3 to 5) to **count from 1 to 100 in English**.

Kids walk Dash the dinosaur explorer around 10 big worlds, finding glowing number bubbles **in order**.
Every number is shown big, written as a word ("twenty-three"), and **spoken out loud**.
Made for tablets first, and it also works on phones and computers.

**Play it:** https://jackelamen.github.io/counting-game/

## A new idea in every world

Each island teaches the next ten numbers and adds one new way to play, so the game keeps growing.

| Island | Numbers | World | New idea |
| --- | --- | --- | --- |
| 1 | 1 to 10 | Sunny Meadow | Walk to the numbers in order |
| 2 | 11 to 20 | Sandy Beach | Some numbers float on balloons: jump to grab them |
| 3 | 21 to 30 | Jungle Jumble | Numbers hide in bushes: walk in to find them |
| 4 | 31 to 40 | Snowy Peaks | Slippery ice that makes Dash slide |
| 5 | 41 to 50 | Candy Land | Bouncy jelly pads launch Dash up to cloud numbers |
| 6 | 51 to 60 | Desert Dunes | Numbers ride rolling tumbleweeds |
| 7 | 61 to 70 | Under the Sea | Floaty swimming and drifting numbers |
| 8 | 71 to 80 | Volcano Valley | Numbers stuck in crystals: jump next to one to smash it |
| 9 | 81 to 90 | Outer Space | Low gravity and numbers orbiting planets |
| 10 | 91 to 100 | Rainbow Castle | Everything together, plus surprise gift boxes |

## Bonus games between islands

After each island a bonus game pops up, taking turns so a replayed island brings a different game.
Each one still practices counting, and they get a little faster and busier on later islands:

| Game | How to play | What it teaches |
| --- | --- | --- |
| **Dino Dash** | Dash runs on his own. Tap to jump, tap again for a spinning double jump, bounce on mushrooms | Grab number coins in order, using the numbers from the island just finished |
| **Fruit Catch** | Drag Dash left and right to catch fruit falling from the trees in his basket | Counting real things from 1 to 10 |
| **Blast Off!** | Tap to count down from 10 to 1, then steer the rocket through space and orbit a smiling planet | Counting backwards, then collecting number stars in order |
| **Hungry Monster** | Tap treats to feed a furry monster exactly the number it asks for (three rounds) | Matching a number to an amount |

Each game you have played shows up on the **Bonus Games** screen (yellow game controller button on the map),
so it can be played again any time.

## Rewards that build up

- **Hats:** finishing an island for the first time wins Dash a new hat (flower crown, star sunglasses,
  explorer hat, beanie, party hat, cowboy hat, pirate hat, fire helmet, space antennas, golden crown).
  Change hats any time with the pink hat button on the map.
- **Friends parade:** the critter from each finished world joins Dash and follows him through every
  later level, hopping with joy each time he finds a number.
- **Balloon party:** after each world, pop the 10 number balloons in order to practice counting again.
- **Map journey:** Dash walks along the path to the next island and the lock bursts open.
- Finish all 10 worlds to become a **Counting Champion** 🏆 and count to 100 by tens.

## Helpful by design

- The number to find **glows**, Dash's eyes look toward it, and an arrow at the screen edge points the way.
- Touching the wrong number gives a gentle *boing* and the voice says which number it was and which to find.
- If a kid gets stuck, or bumps two wrong numbers in a row, a sparkly star trail appears.
  Near a tricky number the voice gives a tip and the jump button pulses.
- In the bonus games the voice gently explains what to do if nothing has happened for a while.
- Dash steers around trees and rocks by himself, so little fingers never get stuck.
- The **Number Chart** (orange grid button on the map) shows 1 to 100. Tap any number to hear it,
  or use "1, 2, 3..." and "10, 20, 30..." to count along.
- Progress is saved in the browser.

## Controls

| | |
| --- | --- |
| Touch / mouse | Touch or hold anywhere and Dash walks there |
| Jump button | Big orange button in the bottom right corner |
| Pause button | Blue button in the top left corner. From the pause menu, keep playing, go back to the map, or exit |
| Exit button | Red door button in the bottom left corner of the title screen (also in the pause menu) |
| Keyboard | Arrow keys or WASD to walk, Space to jump, R to hear the number again, Esc or P to pause and resume, M (while paused) for the map, Esc on the title screen to exit |
| Gamepad | Left stick or D-pad to walk, A to jump, Start to pause |
| Speaker in the top bubble | Hear the number to find again |

## Tablet tips for grown-ups

- Add it to the home screen for a full-screen app that also works offline:
  on iPad, tap Share and then **Add to Home Screen**; on Android, use the browser menu and **Install app**.
- Turn the volume up and make sure the iPad is not muted so you can hear the voice.
- The screen stays awake while the game is open (on browsers that support it), and phones that
  can vibrate give a tiny buzz when a number is found.
- To skip ahead, press and hold a locked island on the map for 3 seconds.
- The game pauses by itself when the tablet goes to sleep or you switch apps.
- **Exit** says goodbye, turns the sound off, leaves full screen and lets the tablet go to sleep.
  Browsers don't let a web page close itself everywhere (an iPad home-screen app can't be closed
  from inside), so after the goodbye screen you can swipe the app away or close the tab.
- To start over, tap the small circle-arrow button in the bottom right corner of the title screen
  and answer the addition question. Wrong answers just bring up a new question, so a curious
  little one can't wipe the progress by accident.

## Tech

Plain HTML5 canvas and JavaScript, no build step. Dash, his friends, the title scene and the
ground of every world are painted illustrations in `art/` (made with AI image generation on kie.ai,
then cut out and color-matched for the game). Everything else is drawn in code, and the code also
has a hand-drawn version of every painted piece, used until the pictures load. The music (a different
feel for every world) and sound effects are synthesized with the Web Audio API, and the voice uses the
browser's built-in speech (Web Speech API).
A small service worker and web app manifest make it installable and playable offline.

Run locally by opening `index.html` in a browser.
