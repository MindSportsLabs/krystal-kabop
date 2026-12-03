# Krystal KaBop! — Sugar Pinball

Aim, bank candy off bumpers, and fill a gift box across four arcade trays. Drag and release to shoot, or use the arrow keys and Space. X swaps candy, G arms an earned Gush Shot, and Z/M operate the Forge flippers.

## Run locally

Open `public/index.html` in Chrome. The game and its artwork are embedded and work offline. After editing the source or artwork, regenerate the standalone page with `node build.mjs`.

## Publish

Run `npx wrangler@4 deploy` from the repository root with a Cloudflare account authorized for Workers. Wrangler serves the static files in `public/`.
