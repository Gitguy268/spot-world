# Spot's World

One 3D home for the games of Spot, my black labrador. You walk him from room to room, and each room opens a game. What you win anywhere counts in the house.

Play it: https://gitguy268.github.io/spot-world/

![Spot in the living room, next to the old TV, the fireplace and the trophy shelf](public/screenshot.jpg)

## The rooms

| Room | What opens there |
|---|---|
| Living room | [Spot Screensaver](https://github.com/Gitguy268/spot-screensaver), [Cozy Christmas Lab](https://github.com/Gitguy268/cozy-christmas-lab), [Moodboard](https://github.com/Gitguy268/spot-moodboard) |
| Kitchen | [Biscuit Snake](https://github.com/Gitguy268/spot-snake) |
| Playroom | [Spot-light HD](https://github.com/Gitguy268/spot-light-hd) |
| Arcade | [Spot-light](https://github.com/Gitguy268/spot-light), [Spot apporteert](https://github.com/Gitguy268/spot-apporteren) (Dutch) |
| Garden | [Spot Fetch](https://github.com/Gitguy268/spot-fetch) (Dutch) |
| Study | [Spot Says](https://github.com/Gitguy268/spot-says) |

## Controls

| Do this | To |
|---|---|
| WASD or arrow keys | walk |
| Hold the mouse or a finger on the floor | walk there |
| Stand in a ring, then Enter or the red button | play |
| The Rooms button | open any game from a list, also without WebGL |

On a slow computer, add `?low` to the address for a lighter picture.

## Shared progress

There are 37 trophies, worth 10 biscuits each. Biscuits buy eight things: collars, toys, a bed, fairy lights and a Christmas tree.

The games all run on gitguy268.github.io, so the house can read the scores they keep in your browser. Scores from before the house existed count too. It never changes a game's own save, and a trophy stays yours if you reset a game.

Progress lives in one browser and does not sync between devices. It only adds up on the live site: opened from any other address, the games still start but their scores don't reach the house.

## Run it locally

You need Node 22 or newer, and internet, because the games come from the live site.

```sh
git clone https://github.com/Gitguy268/spot-world
cd spot-world
npm ci
npm run dev
```

Then open http://localhost:5195/spot-world/. On a Mac you can double-click `start.command` instead. Trophies work locally too, with saves separate from the live site.

<details>
<summary>How it works, and the tests</summary>

- `src/layout.js` holds the rooms, walls and rings as data, and the collisions.
- `src/progress.js` turns the saves of the games into trophies and biscuits.
- `src/house.js` builds the 3D house, `src/walk.js` moves Spot, `src/main.js` ties it together.
- To add a game, add a line to `GAMES` in `layout.js` and, if it keeps scores, trophies in `progress.js`.

`npm test` runs the unit tests and a browser test with stand-in games (first run `npx playwright install chromium`). `LIVE=1 npm run smoke` opens the nine real games instead. Add `GPU=1` on a Mac to use its graphics chip.

Pushing to `main` builds the site and puts it on GitHub Pages.

</details>

## Licence

MIT, see [LICENSE](LICENSE). Credits are in [NOTICE](NOTICE). Contributions are welcome, see [CONTRIBUTING.md](CONTRIBUTING.md).
