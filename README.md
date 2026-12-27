# Sunvale

Sunvale is an open-ended, single-player voxel game. Explore the valley, grow a garden by the windmill, or dig into the hills for star crystals.

## Play

Play online at [play-sunvale.netlify.app](https://play-sunvale.netlify.app/).

To play offline, download [dist/index.html](dist/index.html) and open it in a browser with WebGL 2. The whole game runs from that one file.

- **Survival** — Gather materials, craft tools, and watch for creatures after dark.
- **Creative** — Fly, build with unlimited blocks, and hold the sun at your favorite time of day.

Move with **WASD**, jump with **Space**, left-click to mine, and right-click to place or use items. Press **E** for crafting, **M** for the map, or **H** for the full controls.

Worlds autosave in your browser. Use **Pause → Export save** to back up a world and **Worlds → Import save** to move it to another browser or device.

## Build and deploy

With Node.js 24 installed, run `npm ci` and `npm run build` to rebuild `dist/index.html`. Run `npm test` with Chrome installed to test gameplay and saves.

Netlify uses [netlify.toml](netlify.toml) to build the game and publish `dist/`.
