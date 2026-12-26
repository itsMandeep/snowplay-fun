# Snowplay

A calm snow playground for the browser. Sweep up snow, throw snowballs, build snowmen and send them off for a ride. No scores, no timers.

**Play it: https://itsmandeep.github.io/snowplay-fun/**

![Snowmen on a snowy panel in Snowplay](public/social-card.jpg)

## What you can do

- Dig, roll and throw snow, and stack balls into snowmen.
- Open the **+** menu to bring a car, bus, reindeer or Christmas tree. Drive with the arrow keys or the on-screen arrows.
- Type or dictate a New Year wish and send it.
- Press the music button to make the snowmen dance.

Dictation uses your browser's own speech recognition, which may send audio to the browser's maker.

## Run it

You need Node 24.16 or newer in the 24 line, and [pnpm](https://pnpm.io) 12.31.0.

```sh
git clone https://github.com/itsMandeep/snowplay-fun.git
cd snowplay-fun
pnpm install
pnpm dev
```

## Add songs

No music is included. Without it, the snowmen dance in silence. To add your own, create `public/assets/songs/` and put `.mp3`, `.wav`, `.m4a` or `.ogg` files in it.

- Songs play in file name order, for up to 15 seconds each.
- A tempo in the name, such as `sleigh-ride-120bpm.mp3`, sets the beat of the dance.
- A song with `santa` in its name plays to the end, and Santa flies over with gifts.

Git ignores this folder. Publish only music that you have the right to share.

## Build and publish

`pnpm build` writes a static site to `dist/`. Give it the public address so that link previews and search engines get full links:

```sh
SITE_URL=https://your-domain.example pnpm build
```

Every merge to `main` is checked, built and published to GitHub Pages by `.github/workflows/pages.yml`. In a fork, change `SITE_URL` there to your own address.

`public/robots.txt` only works at the root of a domain.

## Contribute

See [CONTRIBUTING](CONTRIBUTING.md) and [ARCHITECTURE](docs/ARCHITECTURE.md). Built with [PixiJS](https://pixijs.com) and [Vite](https://vite.dev).

## Licence

[MIT](LICENSE)
