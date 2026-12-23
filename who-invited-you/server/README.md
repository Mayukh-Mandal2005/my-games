# The optional relay

Use this if friends on strict networks cannot connect. It runs on Cloudflare's free plan and needs a free Cloudflare account.

1. In this folder run `npx wrangler login`, then `npx wrangler deploy`.
2. Wrangler prints an address such as `https://who-invited-you-relay.your-name.workers.dev`.
3. In `config.js` set `relay: 'wss://who-invited-you-relay.your-name.workers.dev'` and upload the change.

When your site is live, fill in `ALLOWED_ORIGINS` in `wrangler.toml` so that only your site can use the relay.
