import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const target = resolve('dist/astro.d.mts');
mkdirSync(dirname(target), { recursive: true });

const dts = `// Auto-generated Astro component declarations for @nodeart/emdash-plugin-picture/astro
import type { HTMLAttributes } from 'astro/types';
import type { ImageCatalog } from './catalog.mjs';
import type { MediaProps, MediaRef, PictureFallbackFormat } from './resolve-media.mjs';

export interface MediaPictureProps {
	media: MediaProps | MediaRef | string | null | undefined;
	preset: string | null;
	catalog?: ImageCatalog;
	allowedHosts?: readonly string[];
	sizes?: string;
	alt?: string;
	width?: number;
	height?: number;
	fallbackFormat?: PictureFallbackFormat;
	class?: string;
	pictureClass?: string;
	style?: HTMLAttributes<'img'>['style'];
	loading?: 'lazy' | 'eager';
	decoding?: 'async' | 'auto' | 'sync';
	fetchpriority?: 'high' | 'low' | 'auto';
	title?: string;
}

declare function MediaPicture__AstroComponent_(_props: MediaPictureProps): any;

export { MediaPicture__AstroComponent_ as MediaPicture };
`;

writeFileSync(target, dts, 'utf-8');
