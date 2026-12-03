# React Battle RPG 2: project conventions

This file records the structure, interface and content decisions made with the author (Tiago Ribeiro). **Every new change must follow these conventions.** If a new decision contradicts something here, update this file in the same change.

Repository: https://github.com/gonribeiro/React-Battle-Rpg-2. **Never commit or push unless the author explicitly asks.** The Cloudflare resources keep their original names (`react-battle-rpg-v2` Worker and `react-battle-rpg-v2-ranking` D1): a D1 database cannot be renamed and renaming the Worker would create a new one.

## Language

- **Code is always written in English**: identifiers, file names, CSS classes, internal ids/keys (maps, moves, items, flags, songs, scenes), comments, console/error messages, scripts and developer docs (this file included).
- **Everything the player sees is in Brazilian Portuguese**: dialogue, menus, item/move/monster names, descriptions, notices, credits.
- The `README.md` is for the public and stays in Portuguese.
- Monster species ids and character names (`marolinho`, `abissal`, `adriana`, `ze`...) are proper names and stay as they are.
- Saves from before the translation are converted on load by `src/game/migrate.ts`. If an id stored in saves (map, move, item, flag or flag value) is ever renamed, add the old → new mapping there.

## Tests (mandatory)

**Every change, fix or new feature must keep the test suite green, and new behavior must come with tests.** Don't report a task as done (and never commit) with failing tests.

- `npm run test:all` runs everything: type check (game + tests), unit tests, map checker and browser tests. Run it before saying a change is ready and before every commit.
- `npm test` (Vitest, ~2 s) for quick feedback while working; `npm run test:e2e` (Playwright, ~1 min) for the browser tests.
- **Unit tests** (`tests/unit/`, jsdom): pure logic and data — battle math (`src/game/battle.ts`), progression (`state.ts`), save migration, map reachability/chase route/lighting (same walking rules as `Overworld.tsx`), consistency of every id the story, maps and UI reference (scenes, backgrounds, songs, species, items, portraits), and the **story scripts run against a fake UI** (`tests/unit/fakeUi.ts`), which answers choices and battle outcomes, so story conditions and all three endings are covered without a browser.
- **Browser tests** (`tests/e2e/`, Playwright with the system Chrome, own dev server on port 5181): title screen, new game, bag and saving, battle, chase, the three endings (starting from an old-format save), story scenes actually drawing pixels, and layout on desktop / phone upright / phone landscape (dialogue never under the controls). They use the dev hook `window.__rbr`.
- **When adding or changing something, add the test in the same change:** a new mechanic or rule → unit test (keep logic in `src/game/` as pure functions so it can be tested; don't bury formulas in components); new story beat or condition → story test with the fake UI; new id referenced by the story/maps (scene, song, item, flag stored in saves) → it must be covered by `tests/unit/data.test.ts` (and `migrate.ts` if a saved id is renamed); new screen or UI flow → browser test.
- **When fixing a bug, first write a test that reproduces it**, then fix it (e.g. the `scene:` prefix regression in `data.test.ts` and `scenes.spec.ts`).
- A test must check what the player would notice (e.g. that a scene has visible pixels, not just that its canvas exists).
- Intentional exceptions go in the test with a comment explaining why (e.g. `OUT_OF_REACH` in `maps.test.ts`: the office bookshelf behind a crate).
- Tests don't replace playing: lighting, music balance, text and "feel" still need the author's eye.

## Score and ranking

- **Score** (`src/game/score.ts`, rules from v1): only the story's **mandatory battles** score (Nevoento, Esgotinho, Jararaca, Escorpioso, and the final one — Abissal or Labareda's win); each win gives +100, +100 per item in the bag, +1 per 1% of HP left (v1 gave +10 per HP point, with 5–16 HP; this game uses a percentage because HP goes up to 200) and +250 with full HP. The secret ending adds +1000. **Hidden secrets** (`EASTER_EGGS`): the sheet on the office table, the "Gon" comic on the bookshelf and the computer message give +100 each, once per playthrough, with the notice "Segredo encontrado! +100 pontos". **Random encounters give no points**, only experience (`randomEncounter` in `story.ts`). The score lives in the save (`game.s.score`).
- **Playing requires a Google sign-in** (like v1): "Novo jogo" and "Continuar" ask for it first ("Novo jogo (requer login Google)" on the title while signed out; "Conectado como …" once signed in). The session lives in the tab (`sessionStorage`, ~1 h token). Seeing the ranking needs no sign-in.
- **Every finished playthrough is registered** (bad, good and secret endings — like v1, the bad ending also counts): `ScoreScreen` sends the score automatically and shows the position; there is no "Não enviar". If the token expired during a long playthrough, "Registrar pontuação" renews it with one click; only if the server fails do "Tentar de novo" / "Continuar sem registrar" appear. The title screen has **"Classificação"** right after "Novo jogo".
- **Hosting**: one Cloudflare Worker, `react-battle-rpg-v2` (config `wrangler.jsonc` at the root, code in `server/`), serves the game (static files in `dist/`) at **https://rpg.shonenbrasil.com** and the ranking API at `/api/*`, with the D1 database `react-battle-rpg-v2-ranking`. **Only the author's Cloudflare account (Gon Ribeiro — the one hosting shonenbrasil), never the BRK account**: check `npx wrangler whoami` and keep `account_id` pinned in `wrangler.jsonc`.
- **Ranking server**: **It is a new database, separate from v1's Firebase: never touch v1's database (its history must be kept).** The Worker checks the Google access token (`tokeninfo` + `userinfo`), validates the score against `maxPossibleScore()` and the ending, limits one submission per player every 30 s, and never returns the Google id. Every playthrough sent is a new row.
- **Credentials never go to git**: the game reads `VITE_RANKING_API` and `VITE_GOOGLE_CLIENT_ID` from `.env.local` (ignored; template in `.env.example`); the Worker gets `GOOGLE_CLIENT_ID` as a secret (`npx wrangler secret put`, locally `.dev.vars` at the root, ignored). No client secret is used. Don't write ids or tokens in `wrangler.jsonc`, code or docs.
- **`npm run build` refuses to run without `VITE_RANKING_API` and `VITE_GOOGLE_CLIENT_ID`** (`vite.config.ts`), so the published game always requires the sign-in. Without them (dev mode, tests), the game runs with the ranking and the sign-in switched off. `ALLOW_BUILD_WITHOUT_RANKING=1` only for local checks of the build.
- Local: `npm run build` then `npm run ranking:dev` (game + API at http://localhost:8787, local D1, nothing in the cloud); or `npm run dev` with `VITE_RANKING_API=http://localhost:8787/api` in `.env.local`. Tests use an in-memory store and fake Google (`tests/unit/ranking-server.test.ts`, `tests/unit/worker.test.ts`, `tests/e2e/ranking.spec.ts`), never a real account.
- Deploy (only when the author asks): `npx wrangler login` with the author's account (confirm with `whoami`) → `npx wrangler d1 create react-battle-rpg-v2-ranking` (put the id in `wrangler.jsonc`) → `npx wrangler d1 migrations apply react-battle-rpg-v2-ranking --remote` → `npx wrangler secret put GOOGLE_CLIENT_ID` → `npm run build` with the production `.env.production.local` (`VITE_RANKING_API=https://rpg.shonenbrasil.com/api`) → `npx wrangler deploy`. The Google OAuth client must list `https://rpg.shonenbrasil.com` (and `http://localhost:5180` for local tests) as authorized JavaScript origins, and the app must be published (not in testing) for everyone to sign in.

## Project

- Vite + React + TypeScript. No UI libraries; all styling in our own CSS (`src/styles.css`).
- `npm run dev` (port 5180), `npm run build`, `npx tsc --noEmit` to type-check.
- `npm run check-maps` (`scripts/check-maps.mjs`, also part of `npm run test:all`) checks that doors, NPCs and objects of every map are reachable. Every map must report "ok".
- In development mode, `window.__rbr` exposes `game`, `d`, `run`, `S` (story script) and audio helpers, for testing.

## Where things live

| File | Contents |
| --- | --- |
| `src/game/data.ts` | types, moves, species (stats, learnset, evolution, color `filter`, `facesRight`) and items |
| `src/game/story.ts` | script: scenes, dialogue, events, diary (`objective()`) |
| `src/game/maps.ts` | text maps, doors, NPCs, objects, triggers, encounters |
| `src/game/sprites.ts` | pixel art for characters, tiles and objects (drawn in code) |
| `src/game/tiles16.ts` | 16-bit style tiles with neighbor-aware edges |
| `src/game/scenes.ts` | story scenes (192×108, pixel art in code) |
| `src/game/backgrounds.ts` | battle backgrounds per area (256×176) |
| `src/game/songs.ts`, `audio.ts` | songs (tracker format) and synth/sound effects |
| `src/game/director.ts` | API used by the script (`d.say`, `d.battle`, `d.warp`, `d.travel`...) |
| `src/game/migrate.ts` | conversion of old saves |
| `src/game/battle.ts` | pure battle math (dice, stages, damage) |
| `src/game/score.ts`, `ranking.ts` | story score rules; ranking client (Google sign-in + API) |
| `src/components/Ranking.tsx` | end-of-game score screen and the ranking board |
| `server/` | ranking API (Cloudflare Worker + D1) |
| `tests/unit/`, `tests/e2e/` | unit tests (Vitest) and browser tests (Playwright) |
| `src/components/Links.tsx` | external addresses (`REPO`, `SITE`) and their icons |

## Art

- **Everything is pixel art drawn in code** (map, characters, scenes, backgrounds, title screen). Don't use photos or "pixelate" images; if a new image is needed, draw it in `scenes.ts`/`backgrounds.ts`/`sprites.ts`.
- The only external images are the monster art (`public/img/monsters`) and the character portraits (`public/img/characters`), all **WebP with a transparent background** (cropped and scaled down to at most 640 px). Variations and evolutions reuse the same art with a CSS `filter`. Monsters are shown whole (`background-size: contain`), without a mask.
- **Portraits in dialogue** (`Line.portrait`, automatic based on the speaker): **Adriana on the left**, text on the right; **scared Adriana** (`scared`: standing scares: "Que susto!", "Nada bom.", the Abissal reveal) and **Adriana in despair** (`despair`: hopeless after the defeat: "Não temos como vencê-lo", "É o fim", "NÃO!", "Ele é forte demais", "Pare…", "Fuja.") also on the left; **happy Adriana** (`happy`: victories, "Ha ha", "Vamos, meu amigo") and **worried Adriana** (`worried`: about the wounded monster, hospital, destroyed phone) on the left; **Seu Zé** and **running Adriana** (`running`, only in the chase lines) **on the right**, text on the left. Narration (in brackets) has no portrait. **Every portrait looks toward the center of the screen** (the left one looks right and vice versa); when adding a new portrait, mirror the file if needed.
- **Battle backgrounds** (`backgrounds.ts`) follow the same 16-bit style as the map tiles (`tiles16.ts`): textured blocks/bricks with lit top and dark bottom edges, dithered gradients, perspective floors, small animated details (fireflies, machine lights, flickering bulb, sludge bubbles, lightning). Each background has a matching **pixel-art platform** under the monsters (`PLATFORMS`, rendered by `BattlePlatform`); a new background needs a new platform (a test enforces it).
- Species with an `aura` (Abissal: purple) tint the background with a pulsing mist and get a glow when they appear in a line.
- In battle, the player's monster faces the enemy: each species declares `facesRight`; the player side mirrors those facing left, the enemy side mirrors those facing right.
- The blinking yellow "+" marks only **required items and clues** (pick up or read to progress). Optional interactions (bookshelves, computer, the sheet on the table) have no "+".
- Objects drawn on the map always use the tile position (`px + ...`), never fixed screen coordinates. Any random/visual variation uses the position **on the map** (`tx`, `ty`), never `px`/`py` (they change with the camera).
- Emojis don't render in the pixel font: use SVG for icons (sound, GitHub, site).

## High-detail look (enhanced 16-bit)

- **The overworld canvas has twice the resolution** (`R = 2` in `Overworld.tsx`). Maps with `hd` (`'outdoor'`, `'indoor'` or `'basement'`) use the 32×32 tiles of `tiles32.ts`; the others keep the classic 16×16 tiles drawn at 2×.
- **Characters (Adriana, Seu Zé) stay as the original 16×16 designs.** The author tried a 32×32 version and preferred the originals: don't redraw them.
- Textures are continuous across tiles (world-space noise, `hash`/`noise` in `tiles32.ts`). Edges between terrains look at the neighbors.
- **Performance rules (measured with CPU throttling, see `/tmp/rbr-test/perf*.cjs` approach):** the static part of a map is pre-drawn once into a few map-sized layers (`mapLayers`: ground, canopies, wind frames) through the `Pix` pixel buffer, never one `fillRect` per pixel per frame; per frame only small animations are drawn (`animTile32`), only the visible part of big layers is copied (`blitLayer`), lights are pre-drawn stamps (`lightSprite`), small animated objects stamp cached images (`cachedStamp`: shadows, flasks) instead of drawing pixel by pixel, and the atmosphere's darkness + vignette and the light glows are each one low-resolution layer drawn once per frame. Profile before optimizing; note that the test browser draws the canvas without a GPU, so full-screen layers cost more there than on real phones.
- **Atmosphere per map** (`mood`, `atmosphere.ts`): colored lights (round or cone), mist, color grade, vignette. Adriana gives off no light around herself: she points a light **ahead of her**, a short beam in the direction she faces (`beam` in `maps.ts`, `BEAM`), as if holding the phone with its flashlight on: at the riverbank, on the factory ground floor while the lamps are off, and in the basement (the real flashlight reaches a bit further; after it breaks in the chase she's back to the phone). With the lamps on the beam goes away. The phone's beam is short on purpose (`BEAM.phone` 30): the author wants it hard to see indoors. The riverbank keeps its original night (darkness 0.6): darker looked odd there. Only a very faint spill on herself (r 10, 0.15) so she can barely be seen. **Doors and stairs don't glow**, and there are no lights at doors (author's choice: the player finds the way in the dark). The factory's three darkness stages still apply.
- **Ambience per map** (`ambience`, `audio.ts`): river + crickets, factory hum + creaks + drips, basement rumble + drips + bubbling sludge; under the music, at the music volume, silent in battles and on the title screen.
- **Every song is in 16-bit**: voices (`instr`: flute, strings, bass, harp, brass), stereo (`pan`), echo and reverb. Each keeps all the notes of its classic version (kept in `CLASSIC_SONGS` for comparison; a test checks it) and is evened out to the same loudness (measure with `renderSong`).
- Objects and the basement monsters are drawn in 32×32 (`drawObject32`). Items on the map are glass flasks whose color says what they hold (`item` on the object: red = Cura, green = Antídoto). Only the desk with the contamination sheet (`A`) has papers; the monsters on the map are pixel-art miniatures made from their real artwork (`speciesMini`).
- **Battle backgrounds and the outdoor story scenes** are rendered at 2×: the classic back part scaled, and the ground made of the map's own tiles (`detailed()` in `backgrounds.ts`), with the night/damp tint the map's atmosphere gives.
- **The indoor story scenes (hospital, factory office, stairs) are redrawn natively at 2×** in `scenesHd.ts` with the pixel-art toolkit of `sceneArt.ts` (dithered ramps, noise textures, shapes whose color depends on the position, outlined figures). People in scenes are drawn there; the map characters still stay as their original 16×16 designs.
- The giant eyes of the basement chase are pixel art too (`eyes.ts`), pre-drawn for a few opening steps.
- **Timers in the game loop count real seconds, never frames** (the frame rate changes with the screen and the device; the chase eyes once got twice as short after an optimization). The giant eyes stare for about 1.4–2.2 s.
- **Screen shakes (`d.shake`, `d.tremor`) move only the scenery** (`.stage`): the dialogue, choices and on-screen buttons stay still so the text can be read.

## Fonts

- Body text: **VT323**.
- Panel titles, HUD names and dialogue: **Pixelify Sans** (avoid small bold, since "c"/"o" and "5"/"S" get mixed up).
- Logo and place name: **Press Start 2P** (crisp numbers).

## Screen and controls

- The game screen takes all available space. The **controls sit on top of the game**, semi-transparent, on every screen (desktop and phone), centered with a max width of 640 px and **no background** behind them.
- Exception: **phone in landscape**, where the controls move to the side strips (D-pad on the left, A/B on the right, MOCHILA and sound at the top left).
- Everything that must be read or tapped (dialogue, battle commands, starter selection, panels) sits **above** the controls area (`--ov`). The map camera centers Adriana in the free area.
- When the screen is taller than wide, the `.portrait-mode` class rearranges the layout (stacked battle, stacked cards, full-width panels).
- Only the **buttons** receive touch; the control containers have `pointer-events: none`.
- Buttons: D-pad, **A** (confirm/interact), **B** (back/cancel; hold to run), **MOCHILA** (only inside the game and after getting a monster) and **sound**.
- Texts that mention controls show the device's version (`TOUCH` in `input.ts`): "Toque para começar" on phones, "Pressione Z ou Enter" on desktop.

## Menus and panels

- **Show only what applies.** Examples: "Equipe" only with more than one monster (with just one, the option is called "Monstrinho" and opens the sheet directly); "Tornar líder" only for a monster that isn't the leader; the MOCHILA button only inside the game.
- **The "Voltar" button is a single component: `BackButton` (in `Ui.tsx`).** Always use it, never a custom button. It sits in the panel's **top-right corner**, next to the title, **always with a yellow border** (the background highlights when selected). In keyboard navigation it's the **last option** on the screen, and B does the same thing. In the bag it's rendered in a single place for all sub-screens.
- Repeated visual patterns become components; don't recreate the same element on each screen (that's what causes differences between pages).
- **Player-facing texts don't mention the original game/v1** (players may not know it). References to v1 stay in the README and in code comments only.
- **Don't write obvious instructions** in the interface (e.g. "◀ ▶ ajustam o volume").
- Menu options are identified **by name**, not by their position in the list.
- Panels scroll by themselves to the selected option.
- **Bag (Mochila)**: two columns. Left: Monstrinho/Equipe, Itens, Diário, Salvar, Fechar. Right: GitHub, Shonen Brasil, Voltar à tela inicial. ▲▼ within the column, ◀▶ switches columns. On a phone held upright, the right column goes below.
- **Title screen**: when the page opens, always "press/tap to start", then: Continuar, Novo jogo, Classificação, Como jogar, GitHub, Shonen Brasil (no "Sair"). When returning from the game, the options show up directly.
- **Confirmations** use full sentences: "Sim, continuar" / "Não, escolher outro"; "Sim, salvar" / "Cancelar"; "Salvar e voltar" / "Voltar sem salvar" / "Cancelar".
- **Save (bag)** asks "Salvar o jogo?". Once confirmed, it shows the **"Salvo" tag next to the Salvar button**; with the bag open, the central "Salvo" notice doesn't appear.
- External links (`Links.tsx`) open in a new tab: GitHub → repository; Shonen Brasil → https://www.shonenbrasil.com/games/.

## Sound

- Lives **only in the sound button** (speaker), which opens the **Som** panel: first the on/off row ("Som … ligado"/"Som … desligado"), then Música (0–10), Efeitos (0–10) and the `BackButton`. **Raising** a volume turns the sound back on; lowering it keeps it muted if it already was. Don't repeat sound settings in other menus.
- The M key toggles sound directly. Toggling shows "Som ligado"/"Som desligado".
- Volume on a quadratic curve (level 1 is very quiet). Defaults: music 4, effects 2 (the author asked for music 4). The music (and the ambience) was raised +6 dB (`MUSIC_GAIN` 0.75 → 1.5) because the author found it too quiet; it had earlier been lowered for being too loud, so change it in small steps. Even at level 10 the peak stays far from clipping (~0.4).
- Each moment has its own track: the basement chase uses `chase` (tension), the boss song (`boss`) is reserved for when Abissal appears, and the good and secret endings use `relief` (calm, major key) from the victory until the credits.
- "Fuller" tracks (battle, bosses) have their own `vol` so they sit at the same level as the others. When creating a new song, measure its level (`outputLevel()`) and even it out.
- **Every menu interaction has a sound**: navigate (`blip`), confirm (`confirm`), back/cancel (`cancel`), bump (`bump`) and "tap to start" (`start`). These UI sounds sit at the same level as the music at the default volumes.
- **The title screen has no music** (it gets annoying over time); only the button effects. The `title` track is only used (slower) in the credits.
- The browser only unlocks audio after the first interaction: request the song and let `unlockAudio()` play it on the first click/key.

## On-screen notices

- They stack **in the middle of the screen** (place name on top, "Salvo" below), never overlapping, and **below** the panels.
- The place name appears when entering an area; with a dark screen (intro/scenes), it waits for the map to appear.

## Saving

- Every save shows **"Salvo"** (the notice is fired by `game.save()` itself).
- Autosave: when going through doors/stairs; **after every mandatory battle** (those the story requires to progress); at story points; and on **every action that advances the investigation** (turning on the light, reading a document, picking up an item). Before bosses: "Ponto de controle salvo" (Abissal's is at the top of the stairs, after the chase; continuing or retrying restarts at the Abissal reveal).
- **Optional battles don't save**: random ones (win, flee or defeat) and any future fight that only happens if Adriana starts a conversation.
- "Salvar e voltar" saves the current state.
- **Endings (as in v1):** **bad** = losing any battle before the final one (mandatory **or random**) or losing with Labareda; **good** = beating Abissal with Labareda's help; **secret** = Adriana's monster beating Abissal. The first defeat against Abissal is not an ending: it summons Labareda.
- **All three endings delete the saved game** (`game.deleteSave()`): the title screen only offers "Novo jogo". In the **bad ending** (flag `epilogue`), **text only: no portraits**; the good and secret endings use portraits (happy, worried, despair).

## Balance (author's decisions)

- **Jararaca and Escorpioso don't poison** (Ferroada has no poison; Jararaca's poison move is Presa Afiada, without poison). Only Nevoento and Esgotinho poison.
- **No Esgotinho in the basement**: its random encounters are Nevoento + Escorpioso before the two story battles, Jararaca + Escorpioso after.
- **Escorpioso hits hard but has little HP**: attack like Faiscal, 22 HP at level 6 (its story battle).
- **Abissal has 103 HP in the final battle** (level 10; it had 146 and the secret ending was practically impossible). It stays faster than the starters. **Abissal doesn't lower the player monster's stats**: Grito Abissal (−1 attack and −1 defense, every time) was removed from its learnset as too punishing; its moves only deal damage. Labareda is the player's ally in the good ending (it always wins): don't weaken it. In the rescue battle **Labareda has the same level as Abissal (10) and Abissal comes back at full HP** (author's choice); simulated: Labareda still wins ~99% of the time, ending with ~44% HP.
- To change the balance, simulate the fight with the real rules (`computeHit`, the foe's move weights, turn order, the 5 Curas) before choosing numbers.

## World and story

- **There is no resting** (the car doesn't restore HP or save). HP is recovered with items; saving is automatic or through the bag.
- **Current scope: the v1 story, and only that.** The game ends at the same point as v1: the battle against Abissal and the three endings (good, bad and secret), followed by "Parabéns!", credits and the title screen. **Don't create continuations, chapters, maps or new characters unless the author asks.** (An early draft with two extra chapters was discarded on purpose; a continuation will be written from scratch when the author asks.)
- **There is no money.** Items come from the ground and from story gifts (e.g. Seu Zé's Cura).
- Lines: narration in brackets `[...]`; Adriana's speech in quotes `"..."`; other characters with `speaker('Name')`.
- Adriana comments on what she finds and why she goes back ("Vou pegar, pode ser útil..."; "Está muito escuro... volto com uma lanterna"). Lines must describe exactly what the player sees (if the item is on the floor, say it's on the floor).
- Requirements to progress are explained by Adriana herself and by the Diary, listing what's missing.

## Maps

- Each character is a tile (see `BLOCK` in `sprites.ts`); digits are position markers. All rows of a map have the same width.
- When arriving through a passage, Adriana appears **right next to** the passage back.
- Objects block movement; always leave a free path (run the checker).
- The **green toxic sludge (`g`) blocks**, like water: Adriana doesn't step on it. Items and samples near the sludge must be reachable from the bank.
- Factory lighting (`LIGHTING` in `maps.ts`) has **three stages**: 1. **no light** — entering the ground floor with the lamps off and no working flashlight, or after the flashlight breaks in the chase (`flashlight_broken`): very dark, little visibility (darkness 0.995, light radius 24; made darker at the author's request so the phone light is all she has); 2. **flashlight** with batteries — ground floor with the lamps off, and the basement: a little light (0.975/36); 3. **lamps on** (ground floor): lit (0.3/62). The author wants the dark stages really dark with a small circle of light. The 16-bit textures make the dark read lighter than the number suggests: judge darkness by screenshots, not values.
- In the basement chase, debris (`CHASE_DEBRIS` in `maps.ts`) falls and blocks the direct path: the route to the stairs grows from 22 to ~72 steps, along a counterintuitive path. While climbing the stairs the screen shakes on every line; when Abissal appears and when Labareda bursts through the roof, continuous shake (`d.tremor`) until the battle. Three scares (`chaseScare`) interrupt the route at points it must pass through: "Devo fugir!", "Ele está se aproximando!", "Socorro!". When touching the debris or the map, check there's still a path to the stairs.
- Stairs and doors do **not** glow in the dark (author's choice). Darkness and light radius can depend on progress (`dark`/`lightRadius` as functions).

## Battle

- v1 rule kept: attack + die (1–6) against defense + die; the die is shown on screen.
- The battle background is the area's (`bg` of the map, `backgrounds.ts`); bosses use `abyss`.
- Starting moves sorted from strongest to weakest (status last).
- **Strictly alternating turns.** Speed only decides who opens the battle (the enemy opens if it's faster or attacks by surprise/charges; "nós atacamos primeiro" guarantees the opening to the player). After that, always: player acts, enemy acts. Item, switch and flee count as the player's turn. **The enemy never attacks twice in a row.**
- The battle menu shows only what applies ("Equipe" only with more than one monster).
- **B in the battle menu moves the cursor to "Fugir".** Fleeing asks for confirmation ("Tem certeza que quer fugir?" Sim, fugir / Não; "Não" returns with the cursor on Fugir). In mandatory battles (`canFlee` false) it shows "Não dá para fugir desta batalha!", without asking.
- **Defeats:** any defeat (mandatory or random) is the bad ending: save deleted, only "Novo jogo". The first defeat against Abissal is part of the story (Labareda appears).
- **Poison persists between battles**; cured only with Antídoto (in battle or from the bag). The sheet and the list show "ENVENENADO".
- **HP in the red** (≤ 20%) plays a repeated alert beep until HP goes up, the monster is switched or the battle ends.

## Editing caveats

- When rewriting a CSS block, **don't replace up to the end of the file**: blocks added later get deleted (it already happened to the battle background).
- When changing rules with `:has()` or descendant selectors, check they don't affect inner elements (e.g. the monster sheet title).
- Check desktop, phone upright and phone in landscape (`tests/e2e/layout.spec.ts` saves screenshots of each in `test-results/`).
