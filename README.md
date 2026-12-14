# SamuelClient Releaser

This Cloudflare Worker serves the signed update channel for SamuelClient. The [Worker configuration](wrangler.jsonc) and [environment template](.env.example) describe its bindings. Client verification uses the [public key](keys/ota-ed25519-public.pem).

```sh
npm ci
npm run typecheck
npm test
npm run dev
```

The publish and rollback commands change the update feed. Their implementations live in [scripts](scripts).
