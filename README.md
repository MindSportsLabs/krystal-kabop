# Krystal Kandy KaBop — Sugar Pinball

Aim, bank candy off bumpers, and fill a gift box across four arcade trays. Drag and release to shoot, or use the arrow keys and Space. X swaps candy, G arms an earned Gush Shot, and Z/M operate the Forge flippers.

Candy Lab is the current Rising Tray playtest build. Sugar Pinball opens with 15 shots, a 5-second shot clock, and 70 seconds of aiming time. The loaded-candy portrait identifies the next shot. Scoring shots trigger a three-reel candy payout. Each tray has its own shot budget, aiming clock, signature trick, and authored feed rows. The top rail previews the incoming colors. The shared round clock spends only aiming time. A shot timeout advances the turn counter. Falling pieces can safely cross the danger line; an attached candy crossing it ends the round.

Run `node tests/rising.cjs` for two winning replays per tray, including missed-shot recovery. Run `node tests/browser.cjs` for the phone-size Chrome playthroughs. Set `CHROME_PATH` to a local Chrome executable if needed.

## Run locally

Open `public/index.html` in Chrome. The game and its artwork are embedded and work offline. After editing the source or artwork, regenerate the standalone page with `node build.mjs`.

## Special Delivery experiment

Run `node build-delivery.mjs` to build the separate single-flipper delivery experiment. Open `Krystal_KaBop_Special_Delivery.html` in the parent directory.

## Publish

The public game is served at https://mindsportslabs.com/apps/krystal-kabop/ by Cloudflare Pages. The MindSportsLabs website repository contains a copy of the tested `public/index.html` at `apps/krystal-kabop/index.html`.

## Delivery Tour campaign

Open `public/delivery-tour.html` directly in a browser. The ten orders span the Strawberry Soda Kitchen, Moonmint Freezer, and Caramel Foundry. Shoot a Cherry to free the order candy, then tap the glowing flipper to deliver it. Call the bell before shooting and flip near the gold tip for a seal. Use one horizontal nudge per shot. Direction buttons or the arrow keys apply it.

The level selector opens every tray for playtesting. The game remembers completed orders and best seals on this browser when local storage is available. Retrying a missed candy keeps the current order's packed candies. Leaving the level restarts that order. Use `node build-compass.mjs` to rebuild the tour and four-tray sampler. Run `node tests/delivery-tour.cjs` to exercise campaign progression in Chrome.
