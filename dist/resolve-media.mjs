import { DEFAULT_IMAGE_CATALOG, MAX_IMAGE_DIMENSION, computeVariantDimensions, defineImageCatalog, isTransformableImage } from "./catalog.mjs";

//#region src/resolve-media.ts
const EMDASH_MEDIA_PREFIX = "/_emdash/api/media/file/";
const MEDIA_FILE_PREFIX = EMDASH_MEDIA_PREFIX;
const EMDASH_IMAGE_ENDPOINT = "/_image";
const MAX_CUSTOM_WIDTHS = 16;
const SAFE_STORAGE_KEY_RE = /^[A-Za-z0-9._-]+$/;
const POSITIVE_INT_RE = /^[1-9]\d*$/;
const ALLOWED_IMAGE_PARAMS = new Set([
	"href",
	"w",
	"h",
	"q",
	"f"
]);
const ALLOWED_TRANSFORM_FORMATS = new Set([
	"avif",
	"webp",
	"png",
	"jpeg"
]);
const DEFAULT_AVIF_QUALITY = 76;
const MAX_URL_LENGTH = 2048;
const MAX_TEXT_PARAM_LENGTH = 512;
/**
* Error shaped to satisfy EmDash's duck-typed `isPluginRouteError()` guard
* without importing `emdash` inside the isolated sandbox runtime.
*/
var PictureRouteError = class extends Error {
	code;
	status;
	constructor(message, code = "BAD_REQUEST", status = 400) {
		super(message);
		this.name = "PluginRouteError";
		this.code = code;
		this.status = status;
	}
};
/**
* Build a `/_image` URL with parameters in EmDash's canonical order (`href`, `w`, `h`, `q`, `f`)
* so `@emdash-cms/cloudflare/image-endpoint` serves the transform directly without a 301 redirect.
* Quality is omitted for `png` so Cloudflare Images keeps PNG output lossless instead of PNG8.
*/
function buildEmDashTransformUrl(opts) {
	const params = new URLSearchParams();
	params.set("href", opts.href);
	params.set("w", String(opts.width));
	if (opts.height !== void 0) params.set("h", String(opts.height));
	if (opts.format !== "png" && opts.quality !== void 0) params.set("q", String(opts.quality));
	params.set("f", opts.format);
	return `${EMDASH_IMAGE_ENDPOINT}?${params.toString()}`;
}
function isSafeStorageKeyPath(storageKey) {
	if (!storageKey) return false;
	return storageKey.split("/").every((segment) => segment.length > 0 && segment !== "." && segment !== ".." && SAFE_STORAGE_KEY_RE.test(segment) && !segment.includes(".."));
}
/** Check whether a media path points to a safe internal EmDash storage object. */
function isTransformableEmDashPath(href) {
	if (!href.startsWith(EMDASH_MEDIA_PREFIX)) return false;
	return isSafeStorageKeyPath(href.slice(24));
}
function parsePositiveIntInRange(raw, min, max) {
	if (raw === null || !POSITIVE_INT_RE.test(raw)) return null;
	const n = Number(raw);
	return Number.isSafeInteger(n) && n >= min && n <= max ? n : null;
}
/**
* EmDash library files (flat storage key without query/traversal) and canonical `/_image`
* transforms referencing local/same-origin library files are eligible for edge caching.
*/
function isImmutableMediaRequest(url) {
	if (url.pathname.startsWith(EMDASH_MEDIA_PREFIX)) return url.search === "" && isTransformableEmDashPath(url.pathname);
	if (url.pathname !== EMDASH_IMAGE_ENDPOINT) return false;
	for (const key of url.searchParams.keys()) if (!ALLOWED_IMAGE_PARAMS.has(key) || url.searchParams.getAll(key).length !== 1) return false;
	const href = url.searchParams.get("href");
	if (!href) return false;
	if (parsePositiveIntInRange(url.searchParams.get("w"), 1, MAX_IMAGE_DIMENSION) === null) return false;
	const hRaw = url.searchParams.get("h");
	if (hRaw !== null && parsePositiveIntInRange(hRaw, 1, MAX_IMAGE_DIMENSION) === null) return false;
	const qRaw = url.searchParams.get("q");
	if (qRaw !== null && parsePositiveIntInRange(qRaw, 1, 100) === null) return false;
	const fRaw = url.searchParams.get("f");
	if (fRaw !== null && !ALLOWED_TRANSFORM_FORMATS.has(fRaw)) return false;
	if (isTransformableEmDashPath(href)) return true;
	try {
		const parsed = new URL(href);
		return parsed.origin === url.origin && parsed.search === "" && parsed.hash === "" && isTransformableEmDashPath(parsed.pathname);
	} catch {
		return false;
	}
}
function isRecord(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
function stringOrUndefined(value) {
	if (typeof value !== "string") return void 0;
	const trimmed = value.trim();
	return trimmed.length > 0 ? trimmed : void 0;
}
function positiveDimension(value) {
	return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.round(value) : void 0;
}
function isSafeMediaUrl(raw) {
	const trimmed = raw.trim();
	if (!trimmed || trimmed.length > MAX_URL_LENGTH) return false;
	if (trimmed.startsWith("//")) return false;
	if (trimmed.startsWith("/")) return true;
	try {
		const parsed = new URL(trimmed);
		return parsed.protocol === "http:" || parsed.protocol === "https:";
	} catch {
		return false;
	}
}
function isAllowedHost(hostname, allowedHosts) {
	if (!allowedHosts || allowedHosts.length === 0) return false;
	const normalized = hostname.toLowerCase();
	return allowedHosts.some((pattern) => {
		const p = pattern.trim().toLowerCase();
		if (!p) return false;
		if (p.startsWith("*.")) {
			const suffix = p.slice(1);
			return normalized.endsWith(suffix) && normalized.length > suffix.length;
		}
		return normalized === p;
	});
}
function emdashMediaPath(raw, hasLocalProvenance, allowedHosts) {
	const trimmed = raw.trim();
	if (!isSafeMediaUrl(trimmed)) return null;
	if (trimmed.startsWith(EMDASH_MEDIA_PREFIX)) {
		try {
			const normalized = new URL(trimmed, "http://localhost");
			if (isTransformableEmDashPath(normalized.pathname)) return normalized.pathname;
		} catch {
			return null;
		}
		return null;
	}
	if (trimmed.startsWith("/")) return null;
	try {
		const url = new URL(trimmed);
		if (url.protocol !== "http:" && url.protocol !== "https:") return null;
		if (isTransformableEmDashPath(url.pathname) && (hasLocalProvenance || isAllowedHost(url.hostname, allowedHosts))) return url.pathname;
	} catch {
		return null;
	}
	return null;
}
function safeStorageKey(value) {
	const str = stringOrUndefined(value);
	if (!str) return void 0;
	return isSafeStorageKeyPath(str) ? str : void 0;
}
function hasLocalMediaProvenance(rawObj) {
	const provider = stringOrUndefined(rawObj.provider);
	if (provider && provider !== "local") return false;
	const asset = isRecord(rawObj.asset) ? rawObj.asset : void 0;
	const assetProvider = stringOrUndefined(asset?.provider);
	if (assetProvider && assetProvider !== "local") return false;
	return Boolean(stringOrUndefined(rawObj.id) ?? stringOrUndefined(rawObj.mediaId) ?? stringOrUndefined(rawObj.storageKey) ?? stringOrUndefined(asset?.id) ?? stringOrUndefined(asset?._ref) ?? stringOrUndefined(asset?.storageKey));
}
function extractMediaUrl(rawObj, allowedHosts) {
	const meta = isRecord(rawObj.meta) ? rawObj.meta : void 0;
	const asset = isRecord(rawObj.asset) ? rawObj.asset : void 0;
	const assetMeta = asset && isRecord(asset.meta) ? asset.meta : void 0;
	const provider = stringOrUndefined(rawObj.provider) ?? stringOrUndefined(asset?.provider);
	const isLocal = !provider || provider === "local";
	const key = safeStorageKey(rawObj.storageKey) ?? safeStorageKey(meta?.storageKey) ?? safeStorageKey(asset?.storageKey) ?? safeStorageKey(assetMeta?.storageKey) ?? (isLocal ? safeStorageKey(asset?._ref) : void 0) ?? (isLocal ? safeStorageKey(rawObj.id) ?? safeStorageKey(rawObj.mediaId) ?? safeStorageKey(asset?.id) : void 0);
	const raw = stringOrUndefined(rawObj.src) ?? stringOrUndefined(rawObj.url) ?? stringOrUndefined(rawObj.previewUrl) ?? stringOrUndefined(asset?.url) ?? stringOrUndefined(asset?.src) ?? stringOrUndefined(asset?.previewUrl) ?? (key ? `${EMDASH_MEDIA_PREFIX}${key}` : void 0);
	if (!raw || !isSafeMediaUrl(raw)) return null;
	return emdashMediaPath(raw, hasLocalMediaProvenance(rawObj), allowedHosts) ?? raw.trim();
}
function resolveCandidates(href, definition, sourceWidth, sourceHeight, format) {
	const byWidth = /* @__PURE__ */ new Map();
	const quality = format === "avif" ? definition.avifQuality ?? DEFAULT_AVIF_QUALITY : void 0;
	for (const candidate of [...definition.candidates].sort((a, b) => a.width - b.width)) {
		const rendered = computeVariantDimensions(sourceWidth, sourceHeight, {
			width: candidate.width,
			fit: definition.fit,
			...candidate.height === void 0 ? {} : { height: candidate.height }
		});
		byWidth.set(rendered.width, {
			url: buildEmDashTransformUrl({
				href,
				width: rendered.width,
				...candidate.height === void 0 ? {} : { height: rendered.height },
				format,
				quality
			}),
			width: rendered.width,
			...rendered.height === void 0 ? {} : { height: rendered.height }
		});
	}
	return [...byWidth.values()].sort((a, b) => a.width - b.width);
}
function resolveVariant(href, definition, sourceWidth, sourceHeight) {
	const avif = resolveCandidates(href, definition, sourceWidth, sourceHeight, "avif");
	const png = resolveCandidates(href, definition, sourceWidth, sourceHeight, "png");
	const largest = avif.at(-1);
	return {
		avif,
		png,
		...largest?.width === void 0 ? {} : { width: largest.width },
		...largest?.height === void 0 ? {} : { height: largest.height },
		sizes: definition.defaultSizes
	};
}
function isMediaProps(value) {
	return isRecord(value) && typeof value.url === "string" && value.url.trim().length > 0 && isSafeMediaUrl(value.url) && ("variants" in value || "originalUrl" in value);
}
function unwrapMediaInput(input) {
	let current = input;
	for (let depth = 0; depth < 4 && isRecord(current) && isRecord(current.$media); depth++) {
		const { $media, ...rest } = current;
		current = {
			...$media,
			...rest
		};
	}
	return current;
}
function resolveMedia(input, roles = "all", catalog = DEFAULT_IMAGE_CATALOG, options) {
	const unwrapped = unwrapMediaInput(input);
	if (!unwrapped) return null;
	const allowedHosts = options?.allowedHosts;
	if (isMediaProps(unwrapped)) {
		const normalizedUrl = emdashMediaPath(unwrapped.url, false, allowedHosts) ?? unwrapped.url.trim();
		const normalizedInput = normalizedUrl === unwrapped.url ? unwrapped : {
			...unwrapped,
			url: normalizedUrl
		};
		const roleNames = roles === "all" ? Object.keys(catalog.roles) : roles.filter((role) => Object.hasOwn(catalog.roles, role));
		if (roleNames.every((role) => Boolean(normalizedInput.variants && Object.hasOwn(normalizedInput.variants, role)))) return normalizedInput;
		if (!isTransformableEmDashPath(normalizedUrl) || !isTransformableImage({
			mimeType: normalizedInput.mimeType,
			filename: normalizedInput.filename,
			url: normalizedUrl
		})) return normalizedInput;
		const nextVariants = { ...normalizedInput.variants ?? {} };
		for (const role of roleNames) if (!Object.hasOwn(nextVariants, role)) {
			const def = catalog.roles[role];
			if (def) nextVariants[role] = resolveVariant(normalizedUrl, def, normalizedInput.width, normalizedInput.height);
		}
		return Object.keys(nextVariants).length > 0 ? {
			...normalizedInput,
			variants: nextVariants
		} : normalizedInput;
	}
	const rawObj = typeof unwrapped === "string" ? { src: unwrapped } : isRecord(unwrapped) ? unwrapped : null;
	if (!rawObj) return null;
	const meta = isRecord(rawObj.meta) ? rawObj.meta : void 0;
	const asset = isRecord(rawObj.asset) ? rawObj.asset : void 0;
	const assetMeta = asset && isRecord(asset.meta) ? asset.meta : void 0;
	const url = extractMediaUrl(rawObj, allowedHosts);
	if (!url) return null;
	const alt = typeof rawObj.alt === "string" ? rawObj.alt : typeof asset?.alt === "string" ? asset.alt : void 0;
	const width = positiveDimension(rawObj.width) ?? positiveDimension(asset?.width);
	const height = positiveDimension(rawObj.height) ?? positiveDimension(asset?.height);
	const mimeType = stringOrUndefined(rawObj.mimeType) ?? stringOrUndefined(asset?.mimeType) ?? stringOrUndefined(meta?.mimeType) ?? stringOrUndefined(assetMeta?.mimeType);
	const filename = stringOrUndefined(rawObj.filename) ?? stringOrUndefined(asset?.filename) ?? stringOrUndefined(meta?.filename) ?? stringOrUndefined(assetMeta?.filename);
	const media = {
		url,
		originalUrl: url,
		...alt !== void 0 ? { alt } : {},
		...width !== void 0 ? { width } : {},
		...height !== void 0 ? { height } : {},
		...mimeType !== void 0 ? { mimeType } : {},
		...filename !== void 0 ? { filename } : {}
	};
	if (isTransformableEmDashPath(url) && isTransformableImage({
		mimeType,
		filename,
		url
	})) {
		const selectedRoles = Object.entries(catalog.roles).filter(([role]) => roles === "all" || roles.includes(role));
		if (selectedRoles.length > 0) media.variants = Object.fromEntries(selectedRoles.map(([role, definition]) => [role, resolveVariant(url, definition, width, height)]));
	}
	return media;
}
function mediaSrc(media) {
	return media?.originalUrl || media?.url || "";
}
function candidateSrcSet(candidates) {
	return candidates.map(({ url, width }) => `${url} ${width}w`).join(", ");
}
function intrinsicDimensions(media, variants) {
	if (!media.width && !media.height) return {};
	if (media.width && !media.height) return { width: variants?.width !== void 0 ? Math.min(media.width, variants.width) : media.width };
	if (!media.width && media.height) return { height: variants?.height !== void 0 ? Math.min(media.height, variants.height) : media.height };
	const knownWidth = media.width;
	const knownHeight = media.height;
	if (variants?.width === void 0) return {
		width: knownWidth,
		height: knownHeight
	};
	if (variants.height !== void 0) return {
		width: variants.width,
		height: variants.height
	};
	return {
		width: variants.width,
		height: Math.max(1, Math.round(variants.width * knownHeight / knownWidth))
	};
}
function resolveOverrideDimensions(resolved, baseDims, width, height) {
	if (width !== void 0 && height !== void 0) return {
		width,
		height
	};
	const aspectRatio = resolved.width && resolved.height ? resolved.width / resolved.height : baseDims.width && baseDims.height ? baseDims.width / baseDims.height : void 0;
	if (width !== void 0) return {
		width,
		...aspectRatio ? { height: Math.max(1, Math.round(width / aspectRatio)) } : baseDims.height !== void 0 ? { height: baseDims.height } : {}
	};
	if (height !== void 0) return {
		...aspectRatio ? { width: Math.max(1, Math.round(height * aspectRatio)) } : baseDims.width !== void 0 ? { width: baseDims.width } : {},
		height
	};
	return baseDims;
}
function resolvePictureRenderProps(opts) {
	const { media, preset, catalog = DEFAULT_IMAGE_CATALOG, sizes, alt, width, height, fallbackFormat = "png", allowedHosts } = opts;
	const activeCatalog = catalog;
	const resolved = resolveMedia(media, preset ? [preset] : [], activeCatalog, { allowedHosts });
	if (!resolved || !resolved.url) return null;
	const variants = preset && resolved.variants && Object.hasOwn(resolved.variants, preset) ? resolved.variants[preset] : void 0;
	const roleDef = preset && Object.hasOwn(activeCatalog.roles, preset) ? activeCatalog.roles[preset] : void 0;
	const resolvedSizes = sizes ?? roleDef?.defaultSizes ?? variants?.sizes;
	const pngCandidates = variants?.png ?? [];
	const avifCandidates = variants?.avif ?? [];
	const pngSrcSet = pngCandidates.length > 0 ? candidateSrcSet(pngCandidates) : void 0;
	const avifSrcSet = avifCandidates.length > 0 ? candidateSrcSet(avifCandidates) : void 0;
	const fallbackCandidates = fallbackFormat === "avif" ? avifCandidates : pngCandidates;
	const fallbackSrcSet = fallbackFormat === "avif" ? avifSrcSet : pngSrcSet;
	const fallbackSrc = fallbackCandidates.at(-1)?.url ?? mediaSrc(resolved);
	const sources = [];
	if (avifSrcSet) sources.push({
		type: "image/avif",
		srcset: avifSrcSet,
		...resolvedSizes ? { sizes: resolvedSizes } : {}
	});
	if (pngSrcSet) sources.push({
		type: "image/png",
		srcset: pngSrcSet,
		...resolvedSizes ? { sizes: resolvedSizes } : {}
	});
	const dims = resolveOverrideDimensions(resolved, intrinsicDimensions(resolved, variants), width, height);
	const resolvedAlt = alt ?? resolved.alt ?? "";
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
			...sources.length === 0 && fallbackSrcSet ? { srcset: fallbackSrcSet } : {},
			...sources.length === 0 && fallbackSrcSet && resolvedSizes ? { sizes: resolvedSizes } : {},
			alt: resolvedAlt,
			...dims.width === void 0 ? {} : { width: dims.width },
			...dims.height === void 0 ? {} : { height: dims.height }
		}
	};
}
function queryParam(input, key) {
	if (!isRecord(input) || !Object.hasOwn(input, key)) return void 0;
	const raw = input[key];
	if (typeof raw === "string") return stringOrUndefined(raw);
	if (Array.isArray(raw) && typeof raw[0] === "string") return stringOrUndefined(raw[0]);
}
function parseWidthsParam(raw) {
	if (raw === void 0) return {
		ok: true,
		widths: void 0
	};
	const parts = raw.split(",").map((part) => part.trim());
	if (parts.length === 0 || parts.length > MAX_CUSTOM_WIDTHS) return {
		ok: false,
		error: `Invalid "widths" parameter: expected 1..${MAX_CUSTOM_WIDTHS} comma-separated integers.`
	};
	const widths = [];
	for (const part of parts) {
		const n = parsePositiveIntInRange(part, 1, MAX_IMAGE_DIMENSION);
		if (n === null) return {
			ok: false,
			error: `Invalid width "${part}": expected integer between 1 and ${MAX_IMAGE_DIMENSION}.`
		};
		widths.push(n);
	}
	return {
		ok: true,
		widths: [...new Set(widths)].sort((a, b) => a - b)
	};
}
/** Pure route handler logic shared by the sandboxed `src/plugin.ts` and in-process `createPlugin()`. */
function resolvePictureRouteQuery(input) {
	const src = queryParam(input, "src") ?? queryParam(input, "href");
	if (!src || !isSafeMediaUrl(src)) return {
		ok: false,
		error: "Invalid or missing \"src\"/\"href\" query parameter."
	};
	const parsedWidths = parseWidthsParam(queryParam(input, "widths"));
	if (!parsedWidths.ok) return parsedWidths;
	const rawWidth = queryParam(input, "width");
	let width;
	if (rawWidth !== void 0) {
		const parsed = parsePositiveIntInRange(rawWidth, 1, MAX_IMAGE_DIMENSION);
		if (parsed === null) return {
			ok: false,
			error: `Invalid "width" parameter: expected integer between 1 and ${MAX_IMAGE_DIMENSION}.`
		};
		width = parsed;
	}
	const rawHeight = queryParam(input, "height");
	let height;
	if (rawHeight !== void 0) {
		const parsed = parsePositiveIntInRange(rawHeight, 1, MAX_IMAGE_DIMENSION);
		if (parsed === null) return {
			ok: false,
			error: `Invalid "height" parameter: expected integer between 1 and ${MAX_IMAGE_DIMENSION}.`
		};
		height = parsed;
	}
	const rawQuality = queryParam(input, "quality");
	let quality;
	if (rawQuality !== void 0) {
		const parsed = parsePositiveIntInRange(rawQuality, 1, 100);
		if (parsed === null) return {
			ok: false,
			error: "Invalid \"quality\" parameter: expected integer between 1 and 100."
		};
		quality = parsed;
	}
	const sizes = queryParam(input, "sizes");
	if (sizes && sizes.length > MAX_TEXT_PARAM_LENGTH) return {
		ok: false,
		error: "\"sizes\" parameter exceeds maximum length."
	};
	const alt = queryParam(input, "alt");
	if (alt && alt.length > MAX_TEXT_PARAM_LENGTH) return {
		ok: false,
		error: "\"alt\" parameter exceeds maximum length."
	};
	const fitParam = queryParam(input, "fit");
	if (fitParam !== void 0 && fitParam !== "contain" && fitParam !== "cover") return {
		ok: false,
		error: "Invalid \"fit\" parameter: expected \"contain\" or \"cover\"."
	};
	const fit = fitParam ?? "contain";
	const fallbackParam = queryParam(input, "fallbackFormat");
	if (fallbackParam !== void 0 && fallbackParam !== "png" && fallbackParam !== "avif") return {
		ok: false,
		error: "Invalid \"fallbackFormat\" parameter: expected \"png\" or \"avif\"."
	};
	const fallbackFormat = fallbackParam ?? "png";
	const rawPreset = queryParam(input, "preset") ?? "card";
	let catalog = DEFAULT_IMAGE_CATALOG;
	let presetName = rawPreset;
	if (parsedWidths.widths) {
		presetName = "custom";
		catalog = defineImageCatalog({
			version: "1",
			roles: { custom: {
				fit,
				defaultSizes: sizes ?? "100vw",
				candidates: parsedWidths.widths.map((w) => ({ width: w })),
				...quality !== void 0 ? { avifQuality: quality } : {}
			} }
		});
	} else {
		const defaultCatalog = DEFAULT_IMAGE_CATALOG;
		if (!Object.hasOwn(defaultCatalog.roles, rawPreset)) return {
			ok: false,
			error: `Unknown preset "${rawPreset}". Available presets: ${Object.keys(defaultCatalog.roles).join(", ")}.`
		};
		if (quality !== void 0) {
			const baseRole = defaultCatalog.roles[rawPreset];
			catalog = defineImageCatalog({
				version: defaultCatalog.version,
				roles: { [rawPreset]: {
					...baseRole,
					avifQuality: quality
				} }
			});
		}
	}
	const rendered = resolvePictureRenderProps({
		media: {
			src,
			...width !== void 0 ? { width } : {},
			...height !== void 0 ? { height } : {},
			...alt !== void 0 ? { alt } : {}
		},
		preset: presetName,
		catalog,
		sizes,
		alt,
		fallbackFormat
	});
	if (!rendered) return {
		ok: false,
		error: "Unable to resolve media input."
	};
	return {
		ok: true,
		preset: presetName,
		media: rendered.resolved,
		sources: rendered.sources,
		img: rendered.img
	};
}

//#endregion
export { EMDASH_IMAGE_ENDPOINT, EMDASH_MEDIA_PREFIX, MAX_CUSTOM_WIDTHS, MEDIA_FILE_PREFIX, PictureRouteError, buildEmDashTransformUrl, candidateSrcSet, intrinsicDimensions, isImmutableMediaRequest, isSafeMediaUrl, isTransformableEmDashPath, mediaSrc, resolveMedia, resolvePictureRenderProps, resolvePictureRouteQuery };