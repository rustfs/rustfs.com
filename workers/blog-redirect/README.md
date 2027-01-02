# Legacy blog redirects

The `rustfs-blog-redirect` Worker runs before the main site's Worker. Its configuration and handlers were imported from the deployed version `5eb7dd29-ef13-4df8-b2d8-676625d17e3b`. Existing .dev routes, media and retired WordPress endpoints retain their previous behavior.

Update the allowlist in `src/index.mjs` when a migrated target moves. Run `pnpm build` and `node --test scripts/blog-redirect.test.mjs` from the repository root. Validate the new version with `pnpm exec wrangler deploy --config workers/blog-redirect/wrangler.jsonc --dry-run`. Publish separately using Wrangler versions upload and versions deploy. Keep existing routes in place.
