# @nodeart/emdash-plugin-picture

Responsive `<picture>` image catalog, AVIF/PNG variant resolver, and Astro/Svelte components for [EmDash CMS](https://emdashcms.com).

## Features

- **EmDash Marketplace / Registry compatible**: `format: "standard"` plugin built with `@emdash-cms/plugin-cli`, exposing `GET /_emdash/api/plugins/emdash-picture/resolve`.
- **AVIF + lossless PNG `<picture>` markup**: Generates canonical EmDash `/_image?href=...&w=...&h=...&q=...&f=...` URLs so Cloudflare Images serves transforms directly without extra redirects. Quality `q` is sent for `avif` (`76` by default) and intentionally omitted for `png` so PNG fallbacks stay lossless instead of PNG8.
- **Zero upscaling & accurate CLS bounds**: `computeVariantDimensions()` never upscales beyond known `width`/`height`, deduplicates clamped widths, and omits fabricated HTML `width`/`height` attributes when source dimensions are unknown.
- **SVG, GIF, and external URL safety**: Non-raster assets (`image/svg+xml`, `image/gif`, SVG filenames) and third-party external URLs are left untouched as plain `<img>` fallbacks, while unsafe schemes (`javascript:`, `data:`, `//`) are rejected.
- **Full EmDash media shape support**: Accepts EmDash `MediaValue` (`id`, `meta.storageKey`, `previewUrl`), `$media` wrappers, Portable Text image nodes (`asset._ref`, `asset.url`), plain `/_emdash/api/media/file/...` paths (including multi-segment provider prefixes like `editorial-svg/...`), and pre-resolved `MediaProps`.
- **Site host rewriting (`allowedHosts`)**: Rewrites legacy absolute EmDash URLs from preview/staging/production domains to site-relative `/_emdash/api/media/file/...` paths so images work across environments.
- **UI & Edge Cache utilities**: Ships Astro and Svelte 5 `<MediaPicture>` components plus `isImmutableMediaRequest()` for Astro middleware / Cloudflare Workers caching.

---

## Installation

Install the npm package in your EmDash site (in addition to installing via EmDash Marketplace if you want managed registry installs for the backend route):

```sh
bun add @nodeart/emdash-plugin-picture
```

---

## Configuration in `astro.config.ts`

### Standard in-process plugin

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

### Sandboxed plugin descriptor

Requires an EmDash `sandboxRunner` (for example `@emdash-cms/cloudflare` or `@emdash-cms/sandbox-workerd/sandbox`):

```ts
import { defineConfig } from 'astro/config';
import emdash from 'emdash/astro';
import emdashPictureDescriptor from '@nodeart/emdash-plugin-picture';

export default defineConfig({
	integrations: [
		emdash({
			sandboxed: [emdashPictureDescriptor]
		})
	]
});
```

---

## Usage Examples

### 1. Define a Custom Site Image Catalog

You can use the built-in `DEFAULT_IMAGE_CATALOG` (`hero`, `wide`, `narrow`, `card`, `thumbnail`, `avatar`, `logo`, `icon`) or define your site's own layout presets:

```ts
// src/plugins/emdash-picture/catalog.ts
import { defineImageCatalog } from '@nodeart/emdash-plugin-picture/catalog';

export const SITE_IMAGE_CATALOG = defineImageCatalog({
	version: '1',
	roles: {
		'blog-card': {
			fit: 'contain',
			defaultSizes: '(min-width: 768px) 200px, 105px',
			candidates: [{ width: 105 }, { width: 180 }, { width: 210 }, { width: 360 }, { width: 400 }]
		},
		'post-wide': {
			fit: 'contain',
			defaultSizes: '(min-width: 870px) 840px, 100vw',
			candidates: [{ width: 480 }, { width: 768 }, { width: 840 }, { width: 1200 }, { width: 1680 }]
		},
		'post-narrow': {
			fit: 'contain',
			defaultSizes: '(min-width: 630px) 600px, calc(100vw - 30px)',
			candidates: [{ width: 320 }, { width: 480 }, { width: 600 }, { width: 960 }, { width: 1200 }]
		},
		// Use fit: 'contain' for proportional scaling (EmDash `/_image` scales proportionally without cropping).
		// With fit: 'cover' + height, candidates scale proportionally so both edges cover the target box for CSS object-fit: cover.
		hero: {
			fit: 'contain',
			avifQuality: 80,
			defaultSizes: '(min-width: 1280px) 1200px, 100vw',
			candidates: [{ width: 640 }, { width: 1200 }, { width: 1600 }]
		}
	}
});

export type SiteImageRole = keyof typeof SITE_IMAGE_CATALOG.roles;
```

### 2. Server-Side Resolution in Collections

Resolve only the roles needed by each route so serialized JSON passed to Svelte islands stays minimal:

```ts
// src/plugins/emdash-picture/index.ts
import {
	resolveMedia as resolveBaseMedia,
	type MediaProps,
	type MediaRoleScope
} from '@nodeart/emdash-plugin-picture/resolve-media';
import { SITE_IMAGE_CATALOG } from './catalog';

const ALLOWED_HOSTS = ['example.com', 'www.example.com', '*.workers.dev'] as const;

export function resolveMedia(
	input: unknown,
	roles: MediaRoleScope<typeof SITE_IMAGE_CATALOG> = 'all'
): MediaProps | null {
	return resolveBaseMedia(input, roles, SITE_IMAGE_CATALOG, { allowedHosts: ALLOWED_HOSTS });
}
```

```ts
// Inside an Astro page or data loader
import { getEmDashCollection } from 'emdash';
import { resolveMedia } from '../plugins/emdash-picture';

const { entries: posts } = await getEmDashCollection('posts', {
	orderBy: { published_at: 'desc' }
});

const summaries = posts.map((post) => ({
	id: post.data.id,
	title: post.data.title,
	picture: resolveMedia(post.data.featured_image, ['blog-card'])
}));
```

### 3. Rendering `<MediaPicture>` in Astro

Use `<MediaPicture>` directly with `DEFAULT_IMAGE_CATALOG`, or create a thin project wrapper that binds your site's `catalog` and `allowedHosts`:

```astro
---
// src/components/MediaPicture.astro
import type { ComponentProps } from 'astro/types';
import { MediaPicture as BaseMediaPicture } from '@nodeart/emdash-plugin-picture/astro';
import { SITE_IMAGE_CATALOG, type SiteImageRole } from '../plugins/emdash-picture/catalog';

interface Props extends Omit<ComponentProps<typeof BaseMediaPicture>, 'catalog' | 'preset'> {
	preset: SiteImageRole | null;
}

const { preset, ...rest } = Astro.props;
---

<BaseMediaPicture
	{...rest}
	{preset}
	catalog={SITE_IMAGE_CATALOG}
	allowedHosts={['example.com', 'www.example.com', '*.workers.dev']}
/>
```

```astro
---
import { getEmDashEntry } from 'emdash';
import MediaPicture from '../components/MediaPicture.astro';

const { entry } = await getEmDashEntry('posts', Astro.params.slug!);
---

{entry?.data.featured_image && (
	<MediaPicture
		media={entry.data.featured_image}
		preset="post-wide"
		alt={entry.data.featured_image.alt ?? entry.data.title}
		loading="eager"
		fetchpriority="high"
	/>
)}
```

### 4. Rendering `<MediaPicture>` in Svelte 5

```svelte
<!-- src/components/BlogList.svelte -->
<script lang="ts">
	import MediaPicture from '@nodeart/emdash-plugin-picture/svelte/MediaPicture.svelte';
	import type { MediaProps } from '@nodeart/emdash-plugin-picture/resolve-media';
	import { SITE_IMAGE_CATALOG } from '../plugins/emdash-picture/catalog';

	let { posts }: { posts: { id: string; title: string; picture: MediaProps | null }[] } = $props();
</script>

{#each posts as post (post.id)}
	<MediaPicture
		media={post.picture}
		preset="blog-card"
		catalog={SITE_IMAGE_CATALOG}
		alt=""
		class="card-thumb"
	/>
{/each}
```

### 5. Portable Text Article Images (`PostImage.astro`)

Use a custom `image` component in `<PortableText>` to render article figures as `<MediaPicture>` with automatic fallback to `PTImage` for third-party media providers:

```astro
---
// src/components/portable-text/PostImage.astro
import { MediaRepository } from 'emdash';
import { getDb } from 'emdash/runtime';
import { PTImage } from 'emdash/ui';
import { MediaPicture } from '@nodeart/emdash-plugin-picture/astro';
import { resolveMedia } from '../../plugins/emdash-picture';
import { SITE_IMAGE_CATALOG } from '../../plugins/emdash-picture/catalog';

const { node } = Astro.props;
const asset = (node?.asset ?? {}) as Record<string, unknown>;
const isNarrow = typeof node?.displayWidth === 'number' && node.displayWidth <= 600;
const preset = isNarrow ? 'post-narrow' : 'post-wide';

// Optional: enrich legacy Portable Text blocks missing dimensions from EmDash's media table
let dbMedia: Awaited<ReturnType<MediaRepository['findById']>> = null;
if ((!node?.width || !node?.height) && typeof asset._ref === 'string') {
	try {
		dbMedia = await new MediaRepository(await getDb()).findById(asset._ref);
	} catch {
		// Graceful fallback when running without a live database
	}
}

const resolved = resolveMedia(
	{
		url: typeof asset.url === 'string' ? asset.url : dbMedia ? `/_emdash/api/media/file/${dbMedia.storageKey}` : undefined,
		width: node?.width ?? dbMedia?.width ?? undefined,
		height: node?.height ?? dbMedia?.height ?? undefined,
		mimeType: dbMedia?.mimeType ?? undefined,
		filename: dbMedia?.filename ?? undefined,
		alt: node?.alt ?? dbMedia?.alt ?? ''
	},
	[preset]
);
---

{resolved ? (
	<figure class:list={['figure', isNarrow ? 'narrow' : 'wide']}>
		<MediaPicture media={resolved} {preset} catalog={SITE_IMAGE_CATALOG} alt={resolved.alt ?? ''} />
		{node?.caption && <figcaption>{node.caption}</figcaption>}
	</figure>
) : (
	<PTImage {node} />
)}
```

And wire it into your article template:

```astro
---
import { PortableText } from 'emdash/ui';
import PostImage from '../components/portable-text/PostImage.astro';
---

<PortableText value={post.data.content} components={{ type: { image: PostImage } }} />
```

### 6. Edge Caching in Cloudflare Worker / Astro Middleware

Use `isImmutableMediaRequest(url)` to safely cache canonical `/_emdash/api/media/file/*` objects and `/_image` transforms at the edge without caching traversal paths or untrusted external origins:

```ts
import { isImmutableMediaRequest } from '@nodeart/emdash-plugin-picture/resolve-media';

if (isImmutableMediaRequest(new URL(request.url))) {
	// Safe to apply long-lived CDN/Cache API caching when response status === 200
	// and Cache-Control does not contain `private` or `no-store`.
}
```

---

## Public Resolve Route

`GET /_emdash/api/plugins/emdash-picture/resolve?src=%2F_emdash%2Fapi%2Fmedia%2Ffile%2F01M0SY1BCWBKGXZGG2GXQY89KF.png&preset=card&width=1600&height=800`

- Supports named presets from `DEFAULT_IMAGE_CATALOG` (`hero`, `wide`, `narrow`, `card`, `thumbnail`, `avatar`, `logo`, `icon`) or custom comma-separated `widths` (1..16 integers, max `4000`).
- Optional query parameters: `quality` (`1..100` for AVIF), `width`, `height`, `sizes`, `alt`, `fit` (`contain` | `cover`), `fallbackFormat` (`png` | `avif`).
- Returns HTTP `400` (`PluginRouteError`) on invalid inputs.

Example response (EmDash wraps plugin route results in `{ "success": true, "data": ... }`):

```json
{
	"success": true,
	"data": {
		"ok": true,
		"preset": "card",
		"media": {
			"url": "/_emdash/api/media/file/01M0SY1BCWBKGXZGG2GXQY89KF.png",
			"originalUrl": "/_emdash/api/media/file/01M0SY1BCWBKGXZGG2GXQY89KF.png",
			"width": 1600,
			"height": 800,
			"variants": {
				"card": {
					"avif": [{ "url": "/_image?href=...&w=320&q=76&f=avif", "width": 320, "height": 160 }],
					"png": [{ "url": "/_image?href=...&w=320&f=png", "width": 320, "height": 160 }],
					"width": 768,
					"height": 384,
					"sizes": "(min-width: 1200px) 380px, (min-width: 768px) 50vw, 100vw"
				}
			}
		},
		"sources": [
			{
				"type": "image/avif",
				"srcset": "/_image?href=...&w=320&q=76&f=avif 320w, ...",
				"sizes": "(min-width: 1200px) 380px, (min-width: 768px) 50vw, 100vw"
			},
			{
				"type": "image/png",
				"srcset": "/_image?href=...&w=320&f=png 320w, ...",
				"sizes": "(min-width: 1200px) 380px, (min-width: 768px) 50vw, 100vw"
			}
		],
		"img": {
			"src": "/_image?href=...&w=768&f=png",
			"alt": "",
			"width": 768,
			"height": 384
		}
	}
}
```

---

## Development & Publishing

```sh
bun run validate
bun run build
bun run typecheck
bun test
bun run bundle
emdash-plugin login <handle-or-did>
emdash-plugin publish
```
