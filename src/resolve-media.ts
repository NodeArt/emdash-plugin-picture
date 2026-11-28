export {
	computeVariantDimensions,
	DEFAULT_IMAGE_CATALOG,
	defineImageCatalog,
	isTransformableImage,
	MAX_IMAGE_DIMENSION,
	type ImageCatalog,
	type ImageOutputFormat,
	type ImageRoleDefinition,
	type ImageRoleName
} from './catalog.js';
import {
	computeVariantDimensions,
	DEFAULT_IMAGE_CATALOG,
	defineImageCatalog,
	isTransformableImage,
	MAX_IMAGE_DIMENSION,
	type ImageCatalog,
	type ImageOutputFormat,
	type ImageRoleDefinition,
	type ImageRoleName
} from './catalog.js';

export const EMDASH_MEDIA_PREFIX = '/_emdash/api/media/file/';
export const MEDIA_FILE_PREFIX = EMDASH_MEDIA_PREFIX;
export const EMDASH_IMAGE_ENDPOINT = '/_image';
export const MAX_CUSTOM_WIDTHS = 16;
/** Cloudflare Images silently falls back from AVIF to WebP above ~1.44 MP (1600x900). */
export const MAX_AVIF_PIXELS = 1_440_000;

const SAFE_DECODED_SEGMENT_RE = /^[\p{L}\p{M}\p{N}._-]+$/u;
const POSITIVE_INT_RE = /^[1-9]\d*$/;
const ALLOWED_IMAGE_PARAMS = new Set(['href', 'w', 'h', 'q', 'f']);
const ALLOWED_TRANSFORM_FORMATS = new Set(['avif', 'webp', 'png', 'jpeg']);
const DEFAULT_AVIF_QUALITY = 76;
const MAX_URL_LENGTH = 2048;
const MAX_TEXT_PARAM_LENGTH = 512;

export type PictureFallbackFormat = ImageOutputFormat;

export interface MediaSourceCandidate {
	url: string;
	width: number;
	height?: number;
}

export interface MediaVariantFormats {
	avif: MediaSourceCandidate[];
	png: MediaSourceCandidate[];
	width?: number;
	height?: number;
	sizes?: string;
}

export type MediaVariant = MediaVariantFormats;

export interface MediaSource {
	url: string;
	width?: number;
	height?: number;
	alt?: string;
	mimeType?: string;
	filename?: string;
}

export interface MediaProps {
	url: string;
	originalUrl?: string;
	variants?: Record<string, MediaVariantFormats>;
	alt?: string;
	width?: number;
	height?: number;
	mimeType?: string;
	filename?: string;
}

export interface MediaRef {
	id?: string | null;
	mediaId?: string | null;
	provider?: string | null;
	storageKey?: string | null;
	src?: string | null;
	url?: string | null;
	previewUrl?: string | null;
	$media?: unknown;
	alt?: string | null;
	width?: number | null;
	height?: number | null;
	mimeType?: string | null;
	filename?: string | null;
	asset?: {
		id?: string | null;
		_ref?: string | null;
		url?: string | null;
		src?: string | null;
		previewUrl?: string | null;
		storageKey?: string | null;
		provider?: string | null;
		meta?: Record<string, unknown> | null;
	} | null;
	meta?: Record<string, unknown> | null;
}

export type ResolveMediaInput = MediaProps | MediaRef | string | null | undefined;

export interface ResolveMediaOptions {
	allowedHosts?: readonly string[];
}

export type MediaRoleScope<TCatalog extends ImageCatalog = ImageCatalog> =
	| 'all'
	| readonly ImageRoleName<TCatalog>[]
	| readonly string[];

export interface PictureRenderSource {
	type: 'image/avif' | 'image/png';
	srcset: string;
	sizes?: string;
}

export interface PictureRenderImg {
	src: string;
	srcset?: string;
	sizes?: string;
	alt: string;
	width?: number;
	height?: number;
}

export interface PictureRenderProps {
	resolved: MediaProps;
	resolvedSizes?: string;
	fallbackSrc: string;
	pngSrcSet?: string;
	avifSrcSet?: string;
	alt: string;
	width?: number;
	height?: number;
	sources: PictureRenderSource[];
	img: PictureRenderImg;
}

export interface ResolvePictureOptions<TCatalog extends ImageCatalog = ImageCatalog> {
	media: unknown;
	preset: (ImageRoleName<TCatalog> | (string & {})) | null;
	catalog?: TCatalog;
	sizes?: string;
	alt?: string;
	width?: number;
	height?: number;
	fallbackFormat?: PictureFallbackFormat;
	allowedHosts?: readonly string[];
}

/**
 * Error shaped to satisfy EmDash's duck-typed `isPluginRouteError()` guard
 * without importing `emdash` inside the isolated sandbox runtime.
 */
export class PictureRouteError extends Error {
	readonly code: string;
	readonly status: number;

	constructor(message: string, code = 'BAD_REQUEST', status = 400) {
		super(message);
		this.name = 'PluginRouteError';
		this.code = code;
		this.status = status;
	}
}

/**
 * Build a `/_image` URL with parameters in EmDash's canonical order (`href`, `w`, `h`, `q`, `f`)
 * so `@emdash-cms/cloudflare/image-endpoint` serves the transform directly without a 301 redirect.
 * Quality is omitted for `png` so Cloudflare Images keeps PNG output lossless instead of PNG8.
 */
export function buildEmDashTransformUrl(opts: {
	href: string;
	width: number;
	height?: number;
	format: ImageOutputFormat;
	quality?: number;
}): string {
	const params = new URLSearchParams();
	params.set('href', opts.href);
	params.set('w', String(opts.width));
	if (opts.height !== undefined) {
		params.set('h', String(opts.height));
	}
	if (opts.format !== 'png' && opts.quality !== undefined) {
		params.set('q', String(opts.quality));
	}
	params.set('f', opts.format);
	return `${EMDASH_IMAGE_ENDPOINT}?${params.toString()}`;
}

function isSafeStorageKeyPath(storageKey: string): boolean {
	if (!storageKey) return false;
	const segments = storageKey.split('/');
	return segments.every((segment) => {
		if (!segment) return false;
		let decoded: string;
		try {
			decoded = decodeURIComponent(segment);
		} catch {
			return false;
		}
		if (!decoded || decoded === '.' || decoded === '..') return false;
		if (decoded.includes('/') || decoded.includes('\\')) return false;
		return SAFE_DECODED_SEGMENT_RE.test(decoded);
	});
}

/** Check whether a media path points to a safe internal EmDash storage object. */
export function isTransformableEmDashPath(href: string): boolean {
	if (!href.startsWith(EMDASH_MEDIA_PREFIX)) return false;
	const storageKey = href.slice(EMDASH_MEDIA_PREFIX.length);
	return isSafeStorageKeyPath(storageKey);
}

function parsePositiveIntInRange(raw: string | null, min: number, max: number): number | null {
	if (raw === null || !POSITIVE_INT_RE.test(raw)) return null;
	const n = Number(raw);
	return Number.isSafeInteger(n) && n >= min && n <= max ? n : null;
}

/**
 * EmDash library files (canonical storage key without query/traversal) and canonical `/_image`
 * transforms referencing local/same-origin library files are eligible for edge caching.
 */
export function isImmutableMediaRequest(url: URL): boolean {
	if (url.pathname.startsWith(EMDASH_MEDIA_PREFIX)) {
		return url.search === '' && isTransformableEmDashPath(url.pathname);
	}
	if (url.pathname !== EMDASH_IMAGE_ENDPOINT) return false;

	for (const key of url.searchParams.keys()) {
		if (!ALLOWED_IMAGE_PARAMS.has(key) || url.searchParams.getAll(key).length !== 1) {
			return false;
		}
	}

	const href = url.searchParams.get('href');
	if (!href) return false;

	const w = parsePositiveIntInRange(url.searchParams.get('w'), 1, MAX_IMAGE_DIMENSION);
	if (w === null) return false;

	const hRaw = url.searchParams.get('h');
	if (hRaw !== null && parsePositiveIntInRange(hRaw, 1, MAX_IMAGE_DIMENSION) === null) {
		return false;
	}

	const qRaw = url.searchParams.get('q');
	if (qRaw !== null && parsePositiveIntInRange(qRaw, 1, 100) === null) {
		return false;
	}

	const fRaw = url.searchParams.get('f');
	if (fRaw !== null && !ALLOWED_TRANSFORM_FORMATS.has(fRaw)) {
		return false;
	}

	if (isTransformableEmDashPath(href)) return true;

	try {
		const parsed = new URL(href);
		return (
			parsed.origin === url.origin &&
			parsed.search === '' &&
			parsed.hash === '' &&
			isTransformableEmDashPath(parsed.pathname)
		);
	} catch {
		return false;
	}
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stringOrUndefined(value: unknown): string | undefined {
	if (typeof value !== 'string') return undefined;
	const trimmed = value.trim();
	return trimmed.length > 0 ? trimmed : undefined;
}

function positiveDimension(value: unknown): number | undefined {
	return typeof value === 'number' && Number.isFinite(value) && value > 0
		? Math.round(value)
		: undefined;
}

export function isSafeMediaUrl(raw: string): boolean {
	const trimmed = raw.trim();
	if (!trimmed || trimmed.length > MAX_URL_LENGTH) return false;
	if (trimmed.startsWith('//')) return false;
	if (trimmed.startsWith('/')) return true;
	try {
		const parsed = new URL(trimmed);
		return parsed.protocol === 'http:' || parsed.protocol === 'https:';
	} catch {
		return false;
	}
}

function isAllowedHost(hostname: string, allowedHosts?: readonly string[]): boolean {
	if (!allowedHosts || allowedHosts.length === 0) return false;
	const normalized = hostname.toLowerCase();
	return allowedHosts.some((pattern) => {
		const p = pattern.trim().toLowerCase();
		if (!p) return false;
		if (p.startsWith('*.')) {
			const suffix = p.slice(1);
			return normalized.endsWith(suffix) && normalized.length > suffix.length;
		}
		return normalized === p;
	});
}

function emdashMediaPath(
	raw: string,
	hasLocalProvenance: boolean,
	allowedHosts?: readonly string[]
): string | null {
	const trimmed = raw.trim();
	if (!isSafeMediaUrl(trimmed)) return null;

	if (trimmed.startsWith(EMDASH_MEDIA_PREFIX)) {
		try {
			const normalized = new URL(trimmed, 'http://localhost');
			if (isTransformableEmDashPath(normalized.pathname)) {
				return normalized.pathname;
			}
		} catch {
			return null;
		}
		return null;
	}

	if (trimmed.startsWith('/')) return null;

	try {
		const url = new URL(trimmed);
		if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
		if (
			isTransformableEmDashPath(url.pathname) &&
			(hasLocalProvenance || isAllowedHost(url.hostname, allowedHosts))
		) {
			return url.pathname;
		}
	} catch {
		return null;
	}
	return null;
}

/**
 * Rewrite a canonical EmDash media URL (relative or on an allowed host / local provenance)
 * into a clean site-relative `/_emdash/api/media/file/...` pathname without query or fragment.
 */
export function normalizeEmDashMediaUrl(
	raw: string,
	options?: ResolveMediaOptions & { hasLocalProvenance?: boolean }
): string | null {
	return emdashMediaPath(raw, options?.hasLocalProvenance ?? false, options?.allowedHosts);
}

function safeStorageKey(value: unknown): string | undefined {
	const str = stringOrUndefined(value);
	if (!str) return undefined;
	return isSafeStorageKeyPath(str) ? str : undefined;
}

function hasLocalMediaProvenance(rawObj: Record<string, unknown>): boolean {
	const provider = stringOrUndefined(rawObj.provider);
	if (provider && provider !== 'local') return false;
	const asset = isRecord(rawObj.asset) ? rawObj.asset : undefined;
	const assetProvider = stringOrUndefined(asset?.provider);
	if (assetProvider && assetProvider !== 'local') return false;

	return Boolean(
		stringOrUndefined(rawObj.id) ??
			stringOrUndefined(rawObj.mediaId) ??
			stringOrUndefined(rawObj.storageKey) ??
			stringOrUndefined(asset?.id) ??
			stringOrUndefined(asset?._ref) ??
			stringOrUndefined(asset?.storageKey)
	);
}

function extractMediaUrl(
	rawObj: Record<string, unknown>,
	allowedHosts?: readonly string[]
): string | null {
	const meta = isRecord(rawObj.meta) ? rawObj.meta : undefined;
	const asset = isRecord(rawObj.asset) ? rawObj.asset : undefined;
	const assetMeta = asset && isRecord(asset.meta) ? asset.meta : undefined;

	const provider = stringOrUndefined(rawObj.provider) ?? stringOrUndefined(asset?.provider);
	const isLocal = !provider || provider === 'local';

	const key =
		safeStorageKey(rawObj.storageKey) ??
		safeStorageKey(meta?.storageKey) ??
		safeStorageKey(asset?.storageKey) ??
		safeStorageKey(assetMeta?.storageKey) ??
		(isLocal ? safeStorageKey(asset?._ref) : undefined) ??
		(isLocal
			? (safeStorageKey(rawObj.id) ??
				safeStorageKey(rawObj.mediaId) ??
				safeStorageKey(asset?.id))
			: undefined);

	const raw =
		stringOrUndefined(rawObj.src) ??
		stringOrUndefined(rawObj.url) ??
		stringOrUndefined(rawObj.previewUrl) ??
		stringOrUndefined(asset?.url) ??
		stringOrUndefined(asset?.src) ??
		stringOrUndefined(asset?.previewUrl) ??
		(key ? `${EMDASH_MEDIA_PREFIX}${key}` : undefined);

	if (!raw || !isSafeMediaUrl(raw)) return null;
	return emdashMediaPath(raw, hasLocalMediaProvenance(rawObj), allowedHosts) ?? raw.trim();
}

function resolveCandidates(
	href: string,
	definition: ImageRoleDefinition,
	sourceWidth: number | undefined,
	sourceHeight: number | undefined,
	format: ImageOutputFormat
): MediaSourceCandidate[] {
	const byWidth = new Map<number, MediaSourceCandidate>();
	const quality = format === 'avif' ? (definition.avifQuality ?? DEFAULT_AVIF_QUALITY) : undefined;

	for (const candidate of [...definition.candidates].sort((a, b) => a.width - b.width)) {
		let rendered = computeVariantDimensions(sourceWidth, sourceHeight, {
			width: candidate.width,
			fit: definition.fit,
			...(candidate.height === undefined ? {} : { height: candidate.height })
		});

		if (
			format === 'avif' &&
			rendered.height !== undefined &&
			rendered.width * rendered.height > MAX_AVIF_PIXELS
		) {
			const scale = Math.sqrt(MAX_AVIF_PIXELS / (rendered.width * rendered.height));
			let avifWidth = Math.max(1, Math.floor(rendered.width * scale));
			let avifHeight = Math.max(1, Math.round((avifWidth * rendered.height) / rendered.width));
			while (avifWidth > 1 && avifWidth * avifHeight > MAX_AVIF_PIXELS) {
				avifWidth -= 1;
				avifHeight = Math.max(1, Math.round((avifWidth * rendered.height) / rendered.width));
			}
			rendered = { width: avifWidth, height: avifHeight };
		}

		byWidth.set(rendered.width, {
			url: buildEmDashTransformUrl({
				href,
				width: rendered.width,
				...(candidate.height === undefined || rendered.height === undefined
					? {}
					: { height: rendered.height }),
				format,
				quality
			}),
			width: rendered.width,
			...(rendered.height === undefined ? {} : { height: rendered.height })
		});
	}

	return [...byWidth.values()].sort((a, b) => a.width - b.width);
}

function resolveVariant(
	href: string,
	definition: ImageRoleDefinition,
	sourceWidth: number | undefined,
	sourceHeight: number | undefined
): MediaVariantFormats {
	const avif = resolveCandidates(href, definition, sourceWidth, sourceHeight, 'avif');
	const png = resolveCandidates(href, definition, sourceWidth, sourceHeight, 'png');
	const largest = png.at(-1) ?? avif.at(-1);

	return {
		avif,
		png,
		...(largest?.width === undefined ? {} : { width: largest.width }),
		...(largest?.height === undefined ? {} : { height: largest.height }),
		sizes: definition.defaultSizes
	};
}

function isMediaProps(value: unknown): value is MediaProps {
	return (
		isRecord(value) &&
		typeof value.url === 'string' &&
		value.url.trim().length > 0 &&
		isSafeMediaUrl(value.url) &&
		('variants' in value || 'originalUrl' in value)
	);
}

function unwrapMediaInput(input: unknown): unknown {
	let current = input;
	for (let depth = 0; depth < 4 && isRecord(current) && isRecord(current.$media); depth++) {
		const { $media, ...rest } = current;
		current = { ...$media, ...rest };
	}
	return current;
}

/**
 * Resolve any EmDash media ref, PortableText image payload, URL string, or pre-resolved `MediaProps`
 * into a serializable `MediaProps` containing AVIF and PNG srcset variants for the requested roles.
 */
export function resolveMedia<TCatalog extends ImageCatalog = typeof DEFAULT_IMAGE_CATALOG>(
	input: unknown,
	roles?: MediaRoleScope<TCatalog>,
	catalog?: TCatalog,
	options?: ResolveMediaOptions
): MediaProps | null;
export function resolveMedia(
	input: unknown,
	roles: readonly string[] | 'all' = 'all',
	catalog: ImageCatalog = DEFAULT_IMAGE_CATALOG,
	options?: ResolveMediaOptions
): MediaProps | null {
	const unwrapped = unwrapMediaInput(input);
	if (!unwrapped) return null;
	const allowedHosts = options?.allowedHosts;

	if (isMediaProps(unwrapped)) {
		const normalizedUrl =
			emdashMediaPath(unwrapped.url, false, allowedHosts) ?? unwrapped.url.trim();
		const normalizedOriginalUrl =
			unwrapped.originalUrl === undefined
				? undefined
				: (emdashMediaPath(unwrapped.originalUrl, false, allowedHosts) ??
					unwrapped.originalUrl.trim());
		const normalizedInput =
			normalizedUrl === unwrapped.url && normalizedOriginalUrl === unwrapped.originalUrl
				? unwrapped
				: {
						...unwrapped,
						url: normalizedUrl,
						...(normalizedOriginalUrl === undefined
							? {}
							: { originalUrl: normalizedOriginalUrl })
					};

		const roleNames =
			roles === 'all'
				? Object.keys(catalog.roles)
				: (roles as readonly string[]).filter((role) => Object.hasOwn(catalog.roles, role));
		const hasAllRequested = roleNames.every((role) =>
			Boolean(normalizedInput.variants && Object.hasOwn(normalizedInput.variants, role))
		);
		if (hasAllRequested) return normalizedInput;

		if (
			!isTransformableEmDashPath(normalizedUrl) ||
			!isTransformableImage({
				mimeType: normalizedInput.mimeType,
				filename: normalizedInput.filename,
				url: normalizedUrl
			})
		) {
			return normalizedInput;
		}

		const nextVariants: Record<string, MediaVariantFormats> = {
			...(normalizedInput.variants ?? {})
		};
		for (const role of roleNames) {
			if (!Object.hasOwn(nextVariants, role)) {
				const def = catalog.roles[role];
				if (def) {
					nextVariants[role] = resolveVariant(
						normalizedUrl,
						def,
						normalizedInput.width,
						normalizedInput.height
					);
				}
			}
		}
		return Object.keys(nextVariants).length > 0
			? { ...normalizedInput, variants: nextVariants }
			: normalizedInput;
	}

	const rawObj =
		typeof unwrapped === 'string'
			? ({ src: unwrapped } satisfies Record<string, unknown>)
			: isRecord(unwrapped)
				? unwrapped
				: null;
	if (!rawObj) return null;

	const meta = isRecord(rawObj.meta) ? rawObj.meta : undefined;
	const asset = isRecord(rawObj.asset) ? rawObj.asset : undefined;
	const assetMeta = asset && isRecord(asset.meta) ? asset.meta : undefined;

	const url = extractMediaUrl(rawObj, allowedHosts);
	if (!url) return null;

	const alt =
		typeof rawObj.alt === 'string'
			? rawObj.alt
			: typeof asset?.alt === 'string'
				? asset.alt
				: undefined;
	const width = positiveDimension(rawObj.width) ?? positiveDimension(asset?.width);
	const height = positiveDimension(rawObj.height) ?? positiveDimension(asset?.height);
	const mimeType =
		stringOrUndefined(rawObj.mimeType) ??
		stringOrUndefined(asset?.mimeType) ??
		stringOrUndefined(meta?.mimeType) ??
		stringOrUndefined(assetMeta?.mimeType);
	const filename =
		stringOrUndefined(rawObj.filename) ??
		stringOrUndefined(asset?.filename) ??
		stringOrUndefined(meta?.filename) ??
		stringOrUndefined(assetMeta?.filename);

	const media: MediaProps = {
		url,
		originalUrl: url,
		...(alt !== undefined ? { alt } : {}),
		...(width !== undefined ? { width } : {}),
		...(height !== undefined ? { height } : {}),
		...(mimeType !== undefined ? { mimeType } : {}),
		...(filename !== undefined ? { filename } : {})
	};

	if (isTransformableEmDashPath(url) && isTransformableImage({ mimeType, filename, url })) {
		const selectedRoles = Object.entries(catalog.roles).filter(
			([role]) => roles === 'all' || (roles as readonly string[]).includes(role)
		);
		if (selectedRoles.length > 0) {
			media.variants = Object.fromEntries(
				selectedRoles.map(([role, definition]) => [
					role,
					resolveVariant(url, definition, width, height)
				])
			);
		}
	}

	return media;
}

export function mediaSrc(media: MediaProps | null | undefined): string {
	return media?.originalUrl || media?.url || '';
}

export function candidateSrcSet(candidates: MediaSourceCandidate[]): string {
	return candidates.map(({ url, width }) => `${url} ${width}w`).join(', ');
}

export function intrinsicDimensions(
	media: MediaProps,
	variants: MediaVariantFormats | undefined
): { width?: number; height?: number } {
	if (!media.width && !media.height) {
		return {};
	}
	if (media.width && !media.height) {
		return {
			width: variants?.width !== undefined ? Math.min(media.width, variants.width) : media.width
		};
	}
	if (!media.width && media.height) {
		return {
			height: variants?.height !== undefined ? Math.min(media.height, variants.height) : media.height
		};
	}

	const knownWidth = media.width as number;
	const knownHeight = media.height as number;
	if (variants?.width === undefined) {
		return { width: knownWidth, height: knownHeight };
	}
	if (variants.height !== undefined) {
		return { width: variants.width, height: variants.height };
	}
	return {
		width: variants.width,
		height: Math.max(1, Math.round((variants.width * knownHeight) / knownWidth))
	};
}

function resolveOverrideDimensions(
	resolved: MediaProps,
	baseDims: { width?: number; height?: number },
	width: number | undefined,
	height: number | undefined
): { width?: number; height?: number } {
	if (width !== undefined && height !== undefined) {
		return { width, height };
	}
	const aspectRatio =
		resolved.width && resolved.height
			? resolved.width / resolved.height
			: baseDims.width && baseDims.height
				? baseDims.width / baseDims.height
				: undefined;

	if (width !== undefined) {
		return {
			width,
			...(aspectRatio
				? { height: Math.max(1, Math.round(width / aspectRatio)) }
				: baseDims.height !== undefined
					? { height: baseDims.height }
					: {})
		};
	}
	if (height !== undefined) {
		return {
			...(aspectRatio
				? { width: Math.max(1, Math.round(height * aspectRatio)) }
				: baseDims.width !== undefined
					? { width: baseDims.width }
					: {}),
			height
		};
	}
	return baseDims;
}

/** Shared view-model resolver for `<MediaPicture.astro>`, `<MediaPicture.svelte>`, and plugin routes. */
export function resolvePictureRenderProps<
	TCatalog extends ImageCatalog = typeof DEFAULT_IMAGE_CATALOG
>(opts: ResolvePictureOptions<TCatalog>): PictureRenderProps | null;
export function resolvePictureRenderProps(
	opts: ResolvePictureOptions<ImageCatalog>
): PictureRenderProps | null {
	const {
		media,
		preset,
		catalog = DEFAULT_IMAGE_CATALOG,
		sizes,
		alt,
		width,
		height,
		fallbackFormat = 'png',
		allowedHosts
	} = opts;
	const activeCatalog: ImageCatalog = catalog;
	const resolved = resolveMedia(media, preset ? [preset] : [], activeCatalog, { allowedHosts });
	if (!resolved || !resolved.url) return null;

	const variants =
		preset && resolved.variants && Object.hasOwn(resolved.variants, preset)
			? resolved.variants[preset]
			: undefined;
	const roleDef =
		preset && Object.hasOwn(activeCatalog.roles, preset) ? activeCatalog.roles[preset] : undefined;
	const resolvedSizes = sizes ?? roleDef?.defaultSizes ?? variants?.sizes;
	const pngCandidates = variants?.png ?? [];
	const avifCandidates = variants?.avif ?? [];
	const pngSrcSet = pngCandidates.length > 0 ? candidateSrcSet(pngCandidates) : undefined;
	const avifSrcSet = avifCandidates.length > 0 ? candidateSrcSet(avifCandidates) : undefined;

	const fallbackCandidates = fallbackFormat === 'avif' ? avifCandidates : pngCandidates;
	const fallbackSrcSet = fallbackFormat === 'avif' ? avifSrcSet : pngSrcSet;
	const fallbackSrc = fallbackCandidates.at(-1)?.url ?? mediaSrc(resolved);

	const sources: PictureRenderSource[] = [];
	if (avifSrcSet) {
		sources.push({
			type: 'image/avif',
			srcset: avifSrcSet,
			...(resolvedSizes ? { sizes: resolvedSizes } : {})
		});
	}
	if (pngSrcSet) {
		sources.push({
			type: 'image/png',
			srcset: pngSrcSet,
			...(resolvedSizes ? { sizes: resolvedSizes } : {})
		});
	}

	const baseDims = intrinsicDimensions(resolved, variants);
	const dims = resolveOverrideDimensions(resolved, baseDims, width, height);
	const resolvedAlt = alt ?? resolved.alt ?? '';

	return {
		resolved,
		resolvedSizes,
		fallbackSrc,
		pngSrcSet,
		avifSrcSet,
		alt: resolvedAlt,
		width: dims.width,
		height: dims.height,
		sources,
		img: {
			src: fallbackSrc,
			...(sources.length === 0 && fallbackSrcSet ? { srcset: fallbackSrcSet } : {}),
			...(sources.length === 0 && fallbackSrcSet && resolvedSizes
				? { sizes: resolvedSizes }
				: {}),
			alt: resolvedAlt,
			...(dims.width === undefined ? {} : { width: dims.width }),
			...(dims.height === undefined ? {} : { height: dims.height })
		}
	};
}

function queryParam(input: unknown, key: string): string | undefined {
	if (!isRecord(input) || !Object.hasOwn(input, key)) return undefined;
	const raw = input[key];
	if (typeof raw === 'string') return stringOrUndefined(raw);
	if (Array.isArray(raw) && typeof raw[0] === 'string') return stringOrUndefined(raw[0]);
	return undefined;
}

function parseWidthsParam(
	raw: string | undefined
): { ok: true; widths?: number[] } | { ok: false; error: string } {
	if (raw === undefined) return { ok: true, widths: undefined };
	const parts = raw.split(',').map((part) => part.trim());
	if (parts.length === 0 || parts.length > MAX_CUSTOM_WIDTHS) {
		return {
			ok: false,
			error: `Invalid "widths" parameter: expected 1..${MAX_CUSTOM_WIDTHS} comma-separated integers.`
		};
	}

	const widths: number[] = [];
	for (const part of parts) {
		const n = parsePositiveIntInRange(part, 1, MAX_IMAGE_DIMENSION);
		if (n === null) {
			return {
				ok: false,
				error: `Invalid width "${part}": expected integer between 1 and ${MAX_IMAGE_DIMENSION}.`
			};
		}
		widths.push(n);
	}

	return { ok: true, widths: [...new Set(widths)].sort((a, b) => a - b) };
}

export type ResolvePictureRouteResult =
	| {
			ok: true;
			preset: string;
			media: MediaProps;
			sources: PictureRenderSource[];
			img: PictureRenderImg;
	  }
	| {
			ok: false;
			error: string;
	  };

/** Pure route handler logic shared by the sandboxed `src/plugin.ts` and in-process `createPlugin()`. */
export function resolvePictureRouteQuery(input: unknown): ResolvePictureRouteResult {
	const src = queryParam(input, 'src') ?? queryParam(input, 'href');
	if (!src || !isSafeMediaUrl(src)) {
		return { ok: false, error: 'Invalid or missing "src"/"href" query parameter.' };
	}

	const rawWidths = queryParam(input, 'widths');
	const parsedWidths = parseWidthsParam(rawWidths);
	if (!parsedWidths.ok) {
		return parsedWidths;
	}

	const rawWidth = queryParam(input, 'width');
	let width: number | undefined;
	if (rawWidth !== undefined) {
		const parsed = parsePositiveIntInRange(rawWidth, 1, MAX_IMAGE_DIMENSION);
		if (parsed === null) {
			return {
				ok: false,
				error: `Invalid "width" parameter: expected integer between 1 and ${MAX_IMAGE_DIMENSION}.`
			};
		}
		width = parsed;
	}

	const rawHeight = queryParam(input, 'height');
	let height: number | undefined;
	if (rawHeight !== undefined) {
		const parsed = parsePositiveIntInRange(rawHeight, 1, MAX_IMAGE_DIMENSION);
		if (parsed === null) {
			return {
				ok: false,
				error: `Invalid "height" parameter: expected integer between 1 and ${MAX_IMAGE_DIMENSION}.`
			};
		}
		height = parsed;
	}

	const rawQuality = queryParam(input, 'quality');
	let quality: number | undefined;
	if (rawQuality !== undefined) {
		const parsed = parsePositiveIntInRange(rawQuality, 1, 100);
		if (parsed === null) {
			return { ok: false, error: 'Invalid "quality" parameter: expected integer between 1 and 100.' };
		}
		quality = parsed;
	}

	const sizes = queryParam(input, 'sizes');
	if (sizes && sizes.length > MAX_TEXT_PARAM_LENGTH) {
		return { ok: false, error: '"sizes" parameter exceeds maximum length.' };
	}

	const alt = queryParam(input, 'alt');
	if (alt && alt.length > MAX_TEXT_PARAM_LENGTH) {
		return { ok: false, error: '"alt" parameter exceeds maximum length.' };
	}

	const fitParam = queryParam(input, 'fit');
	if (fitParam !== undefined && fitParam !== 'contain' && fitParam !== 'cover') {
		return { ok: false, error: 'Invalid "fit" parameter: expected "contain" or "cover".' };
	}
	const fit = fitParam ?? 'contain';

	const fallbackParam = queryParam(input, 'fallbackFormat');
	if (fallbackParam !== undefined && fallbackParam !== 'png' && fallbackParam !== 'avif') {
		return { ok: false, error: 'Invalid "fallbackFormat" parameter: expected "png" or "avif".' };
	}
	const fallbackFormat: PictureFallbackFormat = fallbackParam ?? 'png';

	const rawPreset = queryParam(input, 'preset') ?? 'card';
	let catalog: ImageCatalog = DEFAULT_IMAGE_CATALOG;
	let presetName = rawPreset;

	if (parsedWidths.widths) {
		presetName = 'custom';
		catalog = defineImageCatalog({
			version: '1',
			roles: {
				custom: {
					fit,
					defaultSizes: sizes ?? '100vw',
					candidates: parsedWidths.widths.map((w) => ({ width: w })),
					...(quality !== undefined ? { avifQuality: quality } : {})
				}
			}
		});
	} else {
		const defaultCatalog: ImageCatalog = DEFAULT_IMAGE_CATALOG;
		if (!Object.hasOwn(defaultCatalog.roles, rawPreset)) {
			return {
				ok: false,
				error: `Unknown preset "${rawPreset}". Available presets: ${Object.keys(defaultCatalog.roles).join(', ')}.`
			};
		}
		if (quality !== undefined || fitParam !== undefined) {
			const baseRole = defaultCatalog.roles[rawPreset];
			catalog = defineImageCatalog({
				version: defaultCatalog.version,
				roles: {
					[rawPreset]: {
						...baseRole,
						fit: fitParam ?? baseRole.fit,
						...(quality !== undefined ? { avifQuality: quality } : {})
					}
				}
			});
		}
	}

	const rendered = resolvePictureRenderProps({
		media: {
			src,
			...(width !== undefined ? { width } : {}),
			...(height !== undefined ? { height } : {}),
			...(alt !== undefined ? { alt } : {})
		},
		preset: presetName,
		catalog,
		sizes,
		alt,
		fallbackFormat
	});

	if (!rendered) {
		return { ok: false, error: 'Unable to resolve media input.' };
	}

	return {
		ok: true,
		preset: presetName,
		media: rendered.resolved,
		sources: rendered.sources,
		img: rendered.img
	};
}
