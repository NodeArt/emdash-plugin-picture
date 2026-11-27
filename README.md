# @nodeart/emdash-plugin-picture

Responsive `<picture>` image catalog, AVIF/PNG variant resolver, and Astro/Svelte components for [EmDash CMS](https://emdashcms.com).

## Features

- EmDash Marketplace / Registry compatible (`format: "standard"`, built with `@emdash-cms/plugin-cli`).
- Generates `<picture>` variants in canonical EmDash `/_image?href=...&w=...&q=...&f=...` format for `avif` (with quality) and lossless `png` (omitting `q`).
- Never upscales known source dimensions (`computeVariantDimensions`) and omits fabricated `width`/`height` HTML attributes when source bounds are unknown.
- Leaves SVGs, GIFs, and external URLs untouched as plain fallbacks.
- Ships typed preset catalog helpers (`defineImageCatalog`), URL/cache helpers (`isImmutableMediaRequest`), and reusable `<MediaPicture>` components via npm (`@nodeart/emdash-plugin-picture/astro` and `@nodeart/emdash-plugin-picture/svelte`). Registry installation provides the backend `/_emdash/api/plugins/emdash-picture/resolve` route; install the npm package when using the Astro/Svelte UI components and catalog utilities.

## Installation & Configuration

```sh
bun add @nodeart/emdash-plugin-picture
```

```ts
// astro.config.ts
import { defineConfig } from 'astro/config';
import emdash from 'emdash/astro';
import { emdashPicture } from '@nodeart/emdash-plugin-picture';

export default defineConfig({
	integrations: [
		emdash({
			plugins: [emdashPicture()]
		})
	]
});
```

Or run in isolated sandbox mode (requires an EmDash `sandboxRunner` such as `@emdash-cms/cloudflare`):

```ts
import emdashPictureDescriptor from '@nodeart/emdash-plugin-picture';

emdash({
	sandboxed: [emdashPictureDescriptor]
});
```

## Public Resolve Route

`GET /_emdash/api/plugins/emdash-picture/resolve?src=<url>&preset=card`

- Supports named presets from `DEFAULT_IMAGE_CATALOG` (`hero`, `wide`, `narrow`, `card`, `thumbnail`, `avatar`, `logo`, `icon`) or custom comma-separated `widths` (1..16 integers, max `4000`).
- Optional `quality` (1..100 for AVIF), `width`, `height`, `sizes`, `alt`, `fit` (`contain` | `cover`), `fallbackFormat` (`png` | `avif`).
- Returns HTTP 400 (`PluginRouteError`) on invalid inputs.

## Publishing

```sh
bun run validate
bun run build
bun run bundle
emdash-plugin login <handle-or-did>
emdash-plugin publish
```
