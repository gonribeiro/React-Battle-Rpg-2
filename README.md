<h1 align="center">
    React Battle RPG 2
</h1>

<p align="center">
  <img src="https://img.shields.io/static/v1?label=license&message=MIT&color=orange&labelColor=121214" alt="License">

  <img src="https://img.shields.io/github/forks/gonribeiro/React-Battle-Rpg-2?label=forks&message=MIT&color=orange&labelColor=121214" alt="Forks">

  <img src="https://img.shields.io/github/stars/gonribeiro/React-Battle-Rpg-2?label=stars&message=MIT&color=orange&labelColor=121214" alt="Stars">
</p>

An exploration RPG with turn-based battles that runs in the browser, on desktop or mobile. The game is in Brazilian Portuguese.

**Play now:** https://rpg.shonenbrasil.com

Reporter **Adriana**, from the *Jornal da Noite* news show, is investigating the city's contaminated water. The trail leads to an abandoned factory, where a strange liquid drains straight into the river and aggressive creatures hide in the dark.

> **About the development**
>
> [React Battle RPG v1](https://github.com/gonribeiro/React-Battle-Rpg) was written entirely by hand. The only exception is the monsters, recently changed to remove references (names and artwork) to a famous game franchise.
>
> **React Battle RPG 2** was built with *vibe coding*, that is, AI-assisted programming.

## What's new compared to v1

- **Exploration**: pixel-art maps to walk around freely, talk to people, examine objects and find items.
- **Enhanced 16-bit look**: high-detail scenery with textures, colored lights, night mist and atmosphere for each place, plus battle backgrounds and story scenes drawn in the same style.
- **Random battles** in tall grass and dark places, on top of the story battles and the fights against other characters.
- **Original 16-bit soundtrack and sound effects**, synthesized in the browser, with ambient sounds for each place (the river at night, the factory, the basement).
- **Battle animations**: monsters bobbing like in classic RPGs, lunges, attacks with effects for each type, damage numbers, screen shake and critical hits.
- **Progression**: levels, experience, new moves, evolution, types (Water, Fire, Grass, Poison, Shadow), poisoning and items.
- **The same story as v1**, now explorable, with the three endings (good, bad and secret). The rest of the investigation is left for a future version.
- **Automatic saving** in the browser.
- **Score and online ranking**: the story battles give points (using the v1 rules) and, at the end, you can join the ranking with your Google account.

The v1 battle rule is still there: each attack adds the attacker's attack to a 1–6 die roll, against the defense plus another die roll.

## Controls

| Action | Keyboard | On-screen buttons (mobile and desktop) |
| --- | --- | --- |
| Walk | Arrow keys or WASD | D-pad |
| Run | Hold X or Shift | Hold B |
| Interact / confirm | Z, Enter or Space | A |
| Back | X | B |
| Bag (items, journal, save, sound) | Esc | MOCHILA |
| Sound (volumes and on/off) | M toggles sound | Sound button |

## Running locally

```bash
$ git clone https://github.com/gonribeiro/React-Battle-Rpg-2 # clone the project
$ cd React-Battle-Rpg-2  # enter the folder
$ npm install             # install the dependencies
$ npm run dev             # http://localhost:5180 (or the port Vite shows)
$ npm run build           # builds the production version into dist/
```

Building the production version requires the ranking settings (Google sign-in): copy `.env.example` to `.env.local` and fill in both fields. Without them, the game runs in development mode with the ranking and the sign-in turned off.

### Tests

```bash
$ npm test                # fast tests: rules, data, maps, saving and the story script (Vitest)
$ npm run test:e2e        # browser tests: screens, battles, the chase and the three endings (Playwright + Chrome)
$ npm run test:all        # everything: types, fast tests, the map checker and the browser tests
```

The browser tests use the Google Chrome installed on the machine (`/usr/bin/google-chrome`); for another path, set `CHROME_PATH`.

### Hosting

A single Cloudflare Worker serves the game (the static files in `dist/`) and the ranking API (`/api/*`), with a D1 database for the scores. The configuration is in `wrangler.jsonc`, and `npm run ranking:dev` runs both locally after a build.

## Project structure

- `src/game/data.ts`: types, moves, monsters and items
- `src/game/story.ts`: the script, with every scene, dialogue and event
- `src/game/maps.ts`: the maps, drawn as text (each character is a tile), with their lights and atmosphere
- `src/game/tiles32.ts` and `src/game/atmosphere.ts`: the high-detail scenery and the lighting
- `src/game/scenesHd.ts` and `src/game/sceneArt.ts`: the story scenes drawn in high detail
- `src/game/songs.ts` and `src/game/audio.ts`: the music, the ambient sounds and the synthesizer
- `src/game/sprites.ts`: the pixel art of the characters and the classic tiles
- `src/components/`: overworld, battle, menus and dialogues
- `server/`: the ranking server (Cloudflare Worker + D1 database)

## Credits

- **Creation, story and characters:** Tiago Ribeiro
- **Monster and character artwork:** AI-generated
- **Music and sound effects:** AI-generated, synthesized in the browser (original 16-bit soundtrack)
- **Built with:** React, TypeScript and Vite
- **Open source:** [github.com/gonribeiro/React-Battle-Rpg-2](https://github.com/gonribeiro/React-Battle-Rpg-2)
- **Website:** [shonenbrasil.com/games](https://www.shonenbrasil.com/games/), with the author's other games

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE.md) file for details.

---
<p align="center">Story and game created with 💜 by Tiago Ribeiro</p>
