# Terebore

A quiet browser game about throwing colourful, translucent balls into the corner of a room. Bring three or more of the same colour together and watch them disappear in a soft puff.

No timer. No game over. Find your own rhythm.

Two rare playtest colours join the five primary colours: **Light** is a softly luminous wildcard that completes groups of three within each colour family. Light plus two blues clears; Light plus one blue and one green does not. If it completes several colour groups at once, they clear together and the shared Light scores only once. **Clay** is muted grey and stays inert on its own. When Light touches a connected Clay cluster, it ignites the whole cluster; groups of three or more, including Light, clear together. Clay stays at 1 in 42 draws. Light starts at the same chance, gaining another 1/42 for every completed match until a Light is drawn into the pocket; then it resets. A fresh round also resets the chance. Light caps at 41/42 so Clay keeps its original chance.

## Play

Point at the floor or either wall to aim, then click to throw. On a touchscreen, drag to aim above your finger and release. A small ring keeps the target visible. Throw strength is chosen automatically.

The fading dots suggest a few possible bounces. They stop near the wooden rail or pile, leaving the outcome to your throw. The larger preview shows the next marble and the smaller one shows the marble after that. The first-throw instructions fade once you play. When the held marble returns to full size, you can throw again.

- **Mouse:** point to aim, click to throw.
- **Touch:** drag to aim, release to throw.
- **Keyboard:** arrow keys to aim, Space to throw, Escape to cancel aiming.
- **Sound:** enable the speaker to hear each colour play a note. Try banking the same colour off opposite walls to hear the difference.

Each matched marble earns 10 points plus 2 for each light after the first. Ordinary marbles carry one to five lights, so they earn 10 to 18 points each. At six steps the next draw of that colour is guaranteed to be Perfect. Clay earns 10, Light earns 18 and a Perfect earns 22 before its multiplier. Each marble keeps the lights it had when drawn into the preview. Matches and Perfect draws change the charge for future draws only. A match earns 5 extra points per marble beyond three, 15 for a bank and 10 per chain step. Each Perfect adds half the subtotal, rounded once after combining the multipliers. Clearing the inside triangle adds 25 afterwards, even with marbles outside the rail.

The score updates as the marbles clear. The lights drift up to the total while a short number appears above the pile. Tap the score to see the latest breakdown. Reduced motion keeps the number still and skips the travelling lights.

Your personal best is saved in your browser when local storage is available. Reset starts a fresh round without clearing that best score.

Turn on sound to play along with the pile. Settled colours form a quiet chord. An eight-step phrase reads the corner from left to right, leaving gaps silent. Taller stacks sing an octave higher, and marbles with more lights have more influence over which note sounds. Spread the pile towards the wooden rail to quicken the pulse. Each room has its own instrument. Switch off Pile music in How to play to keep just the game sounds.

A run of quick throws shortens the hand refill from about 830 ms to 500 ms over ten throws. Long rolls can take more time. Pause for a few seconds to return to the original pace. Tempo and pile size carry no score bonus.

A fast throw leaves a short wash of colour. Clearing the corner briefly brightens the room. The system reduced-motion preference turns off these effects and holds the daylight steady.

See [What good feels like](docs/v1.md) for the design goals and play checks.

## Comparing marble feel

The local playtest starts with **Lively marbles** enabled. Open **How to play** and switch it off to compare the classic behaviour with the same pile, hand and score. Reset keeps the current choice for the session. Use `?feel=classic` or `?room=kitchen&feel=classic` to start in classic mode.

Hard landings rebound more than soft ones, up to a cap. Fast head-on hits lose a little extra energy to keep the pile from scattering. A glancing hit transfers spin, Light is lighter and bouncier, Clay is heavier and less elastic, and Perfect marbles roll longer. The guide uses the current marble’s rebound. Launch controls, shot timing, scoring and the criteria for a match stay the same.

A slow marble can give a close neighbour of its own colour a gentle tug as it settles. Each new disturbance allows one tug. Clearing a group nudges nearby marbles, sometimes setting up another match. With sound on, listen for gentle ticks, a stronger landing when the last marble is alone, and a few extra notes when a marble returns to the pile or banks more than once before matching. A clean sweep leaves a moment of quiet that ends whenever you throw.

## Views

Nook is the default. The table meets a casement window on the left and plaster on the right. The window and the glazed cupboard doors sit flush with their respective collision planes. Aim high to hear the glass ring. Kitchen tucks the worktop under painted cupboards, between a casement and a tiled splashback. The selector below the title changes the view without resetting a game. Courtyard opens over the bay. Solarium frames the village in one arch, Pavilion looks out through two, and Workshop puts the board beside a model ship. Starship has round observation ports overlooking a ringed planet. Warship has wide copper-framed windows over a gas giant. Midnight takes the game outside, under strings of warm bulbs in a moonlit garden. Christmas Eve puts the marbles under pine boughs between wrapped parcels, with bell tones on impacts. Dark Forest sits among the roots of a tree. With sound on, a campfire crackles behind you. Use `?room=nook`, `?room=kitchen`, `?room=solarium`, `?room=courtyard`, `?room=pavilion`, `?room=workshop`, `?room=starship`, `?room=warship`, `?room=midnight`, `?room=eve` or `?room=forest` to open a particular view.

Glass sits on the bank planes. Courtyard has a windbreak above its flowerpots. In Workshop the boat sits behind the glass of a display case, opposite a porthole. The opening dimensions guide the wall cutouts, window meshes and choice of impact sound. The incline, scoring and shot physics stay the same in every room.

Nook, Solarium and Courtyard overlook the bay. Kitchen faces the other way toward the inlet, also visible from Workshop and Pavilion. The game loads each landscape on demand. A small model sailboat rocks at anchor where the water is visible. Kitchen keeps its quieter lighthouse view. On each ship, both ports look out on one shared 3D scene. A rotating planet and a more distant moon move across it at different speeds. The room clock pauses with the game and stays at zero with reduced motion enabled. Frames, sills, plants and furnishings use local geometry. Each room is built on first visit and reused when you switch back. Kitchen and Nook share a furniture builder that bakes a shadow map once per room.

## Run locally

Requires Node.js 22.12 or newer and npm.

```sh
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173).

## Build

```sh
npm run build
npm run preview
```

The production build is written to `dist/` and can be served by a static web host. `npm run preview` serves it locally for inspection.

## Cloudflare deployment

For **Workers Builds** (a project with a deploy command), use:

- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`
- Root directory: the repository root

The checked-in `wrangler.jsonc` serves the built `dist/` directory as static assets. No Worker script or Cloudflare Vite plugin is needed. Wrangler is pinned in the development dependencies. For a manual deployment after Cloudflare authentication, run `npm run deploy`.

For **Cloudflare Pages** Git integration, use `npm run build` as the build command and `dist` as the build output directory. Pages uploads that directory automatically; it does not need a Workers deploy command.

See [Cloudflare static assets](https://developers.cloudflare.com/workers/static-assets/) and [Pages build configuration](https://developers.cloudflare.com/pages/configuration/build-configuration/).

## Development

```sh
npx playwright install chromium
npm run check
```

Run `npm test` for the faster unit suite alone.

Terebore uses TypeScript, Three.js, and cannon-es. Procedural geometry, glass and sound accompany two painted coastal panoramas. The renderer starts at up to twice the viewport resolution on each axis, capped at 2.4 million pixels. It reduces resolution under sustained load and gradually restores it when frame times recover. The interface stays at native display resolution. A modern browser with WebGL 2 is required; sound is optional, and reduced-motion preferences are respected by interface transitions.

See [Development notes](docs/development.md) for browser checks, performance measurements, and the code layout.

Each primary colour also has a **Perfect** variant with six orbiting lights around a golden centre. Perfects match the same colour normally. Each Perfect in a group adds 50% of the match score (one: 1.5×, two: 2×, three: 2.5×), rounded to the nearest whole point. The clear-triangle bonus is added afterwards. Light and Clay have no Perfect variants.

At base, one in six draws of a primary family is Perfect: one Perfect for every five ordinary balls. Each completed match containing that colour adds another one-sixth to its Perfect chance, capped at certainty. A colour gains only one step per match, even in large groups; a Light-assisted match can advance multiple colours. Drawing a Perfect resets only its colour, and a new round resets everything. The five segments beneath the logo brighten with the corresponding chances; the soft white underline tracks Light. All indicators are unlit at base.

## A small request

Terebore is a little corner of the internet where nothing particularly important happens.

You're welcome to take it apart, put it back together, build strange things with it, or simply spend an unreasonable amount of time throwing marbles.

If you make something lovely, I'd love to see it. If you make something profitable, good for you. If you make something exploitative, please reconsider.

Be curious. Be kind. Have fun.

The legal bit is in [LICENSE](LICENSE). Terebore uses the MIT licence. [Third-party notices](public/third-party-notices.txt) cover Three.js and cannon-es.
