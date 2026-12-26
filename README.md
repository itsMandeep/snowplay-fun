# Snowplay

A calm snow playground for the browser. Sweep up snow, throw snowballs, build snowmen and send them off for a ride. No scores, no timers.

**Play it: https://snowplayfun.pages.dev/**

![Santa flies over the snow-capped word Snowplay, above five glowing snowmen](public/social-card.jpg)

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

## Build with an AI assistant

The project setup for coding assistants is included. Fork and clone it, open the folder in your assistant, and say:

> Take the context and let's start.

It reads [AGENTS.md](AGENTS.md), installs what is missing and asks what you want to build.

## Songs

Every `.mp3`, `.wav`, `.m4a` or `.ogg` file in `public/assets/songs/` joins the music button by itself.

- A song plays for up to 15 seconds. `openers` in `src/audio/jukebox.ts` sets which songs come first; the others follow by file name.
- A tempo in the name, such as `sleigh-ride-120bpm.mp3`, sets the beat of the dance.
- A song with `santa` in its name plays to the end, and Santa flies over with gifts.

Add only music that you have the right to share, and credit it below.

## Build and publish

`pnpm build` writes a static site to `dist/`. On Cloudflare Pages it finds its own address. Elsewhere, give it the public address so that link previews and search engines get full links:

```sh
SITE_URL=https://your-domain.example pnpm build
```

GitHub checks every pull request. Cloudflare Pages publishes `main` after each merge.

`public/robots.txt` only works at the root of a domain.

## Contribute

See [CONTRIBUTING](CONTRIBUTING.md) and [ARCHITECTURE](docs/ARCHITECTURE.md). Built with [PixiJS](https://pixijs.com) and [Vite](https://vite.dev).

## Music credits

Thank you to the makers of these recordings. We shortened them, faded the end and adjusted the volume.

| File                            | Song                                                                                                                  | Maker                                                      | Licence                                                   |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | --------------------------------------------------------- |
| `christmas_music_0.mp3`         | [Jingle Bells (Calm)](https://commons.wikimedia.org/wiki/File:Jingle_Bells_%28Calm%29_%28ISRC_USUAN1100188%29.mp3)    | Kevin MacLeod ([incompetech.com](https://incompetech.com)) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| `nice_song.mp3`                 | [We Wish You a Merry Christmas](https://commons.wikimedia.org/wiki/File:Audionautix-com-ccby-wewishyouamerryxmas.mp3) | Jason Shaw ([audionautix.com](https://audionautix.com))    | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| `christmas_music_1.mp3`         | [Up on a Housetop](https://commons.wikimedia.org/wiki/File:Up_on_a_Housetop_%28ISRC_USUAN1100365%29.mp3)              | Kevin MacLeod ([incompetech.com](https://incompetech.com)) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| `jingle-bells-santa-120bpm.mp3` | [Jingle Bells](https://commons.wikimedia.org/wiki/File:Jingle_Bells_%28ISRC_USUAN1100187%29.mp3)                      | Kevin MacLeod ([incompetech.com](https://incompetech.com)) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |

## Licence

The code is under the [MIT](LICENSE) licence. The songs are not: they keep the licences listed above.
