# Public demo analytics

This Worker is deployed separately from the website. It applies only to the six exact HTTPS routes in wrangler.toml. The two public console landing documents get a local consent prompt and two same-origin assets. The opt-in event contains a fixed entry path. It never reports the live console route, object names, credentials or interactions. There are no changes to the distributed server or console.

Run these commands from the website root.

```sh
node --test workers/demo-pageview/worker.test.mjs
pnpm exec wrangler deploy --config workers/demo-pageview/wrangler.toml --dry-run
pnpm exec wrangler deploy --config workers/demo-pageview/wrangler.toml
```

After deployment, confirm that a fresh browser visiting each public entry sees the analytics choice and cannot send an event until it opts in. The API root, console deep links and requests with query parameters do not use these routes. To disable analytics without changing the origin, remove only this Worker's six routes from the rustfs.com zone.
