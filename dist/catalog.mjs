//#region src/catalog.ts
const IMAGE_OUTPUT_FORMATS = ["avif", "png"];
const TRANSFORMABLE_IMAGE_MIME_TYPES = [
	"image/jpeg",
	"image/png",
	"image/webp",
	"image/avif"
];
const MAX_IMAGE_DIMENSION = 4e3;
const TRANSFORMABLE_IMAGE_EXT_RE = /\.(?:jpe?g|png|webp|avif)(?:$|[?#])/i;
const NON_TRANSFORMABLE_EXT_RE = /\.(?:svg|gif)(?:$|[?#])/i;
/** Check whether a media item is a raster image suitable for `/_image` AVIF/PNG transforms. */
function isTransformableImage(input) {
	const rawMime = typeof input.mimeType === "string" ? input.mimeType.split(";", 1)[0].trim().toLowerCase() : "";
	if (rawMime) {
		if (rawMime.includes("svg") || rawMime === "image/gif") return false;
		if (rawMime === "image/jpg" || TRANSFORMABLE_IMAGE_MIME_TYPES.includes(rawMime)) return true;
		if (rawMime.startsWith("image/")) return false;
	}
	const candidates = [input.filename, input.url].filter((value) => typeof value === "string" && value.trim().length > 0);
	if (candidates.some((value) => NON_TRANSFORMABLE_EXT_RE.test(value.trim()))) return false;
	return candidates.some((value) => TRANSFORMABLE_IMAGE_EXT_RE.test(value.trim()));
}
function validatePositiveBoundedInt(value, max, label) {
	if (!Number.isInteger(value) || value < 1 || value > max) throw new Error(`${label} must be an integer between 1 and ${max}`);
}
/** Freeze and validate an image preset catalog for EmDash Picture. */
function defineImageCatalog(input) {
	const frozenRoles = {};
	for (const [role, definition] of Object.entries(input.roles)) {
		if (definition.candidates.length === 0) throw new Error(`Image role must declare at least one candidate: ${role}`);
		if (definition.avifQuality !== void 0) validatePositiveBoundedInt(definition.avifQuality, 100, `Image role avifQuality (${role})`);
		const widths = /* @__PURE__ */ new Set();
		const frozenCandidates = [];
		for (const candidate of definition.candidates) {
			validatePositiveBoundedInt(candidate.width, MAX_IMAGE_DIMENSION, `Image candidate width (${role})`);
			if (candidate.height !== void 0) validatePositiveBoundedInt(candidate.height, MAX_IMAGE_DIMENSION, `Image candidate height (${role})`);
			if (widths.has(candidate.width)) throw new Error(`Image candidate widths must be unique within a role: ${role}/${candidate.width}`);
			widths.add(candidate.width);
			frozenCandidates.push(Object.freeze({ ...candidate }));
		}
		frozenRoles[role] = Object.freeze({
			...definition,
			candidates: Object.freeze(frozenCandidates)
		});
	}
	return Object.freeze({
		version: input.version,
		roles: Object.freeze(frozenRoles)
	});
}
/**
* Predict output pixel dimensions for a candidate without ever upscaling known source bounds.
* When source dimensions are omitted (e.g. legacy seed snapshots), emit the candidate width
* directly so responsive `<picture>` srcsets still work.
*/
function computeVariantDimensions(sourceWidth, sourceHeight, definition) {
	if (!sourceWidth && !sourceHeight) return {
		width: definition.width,
		...definition.height === void 0 ? {} : { height: definition.height }
	};
	if (sourceWidth && !sourceHeight) return { width: Math.max(1, Math.min(sourceWidth, definition.width)) };
	if (!sourceWidth && sourceHeight) return {
		width: definition.width,
		...definition.height === void 0 ? {} : { height: Math.max(1, Math.min(sourceHeight, definition.height)) }
	};
	const knownWidth = sourceWidth;
	const knownHeight = sourceHeight;
	const widthRatio = definition.width / knownWidth;
	const heightRatio = definition.height === void 0 ? widthRatio : definition.height / knownHeight;
	const containScale = Math.min(1, widthRatio, heightRatio);
	const coverScale = Math.max(widthRatio, heightRatio);
	const scale = definition.fit === "cover" ? Math.min(coverScale, 1) : containScale;
	const scaledWidth = Math.max(1, Math.round(knownWidth * scale));
	const scaledHeight = Math.max(1, Math.round(knownHeight * scale));
	return definition.fit === "cover" && definition.height !== void 0 ? {
		width: Math.min(scaledWidth, definition.width),
		height: Math.min(scaledHeight, definition.height)
	} : {
		width: scaledWidth,
		height: scaledHeight
	};
}
/** Default general-purpose image presets for standard EmDash sites. */
const DEFAULT_IMAGE_CATALOG = defineImageCatalog({
	version: "1",
	roles: {
		hero: {
			fit: "contain",
			defaultSizes: "(min-width: 1280px) 1200px, 100vw",
			candidates: [
				{ width: 640 },
				{ width: 960 },
				{ width: 1200 },
				{ width: 1600 }
			]
		},
		wide: {
			fit: "contain",
			defaultSizes: "(min-width: 870px) 840px, 100vw",
			candidates: [
				{ width: 480 },
				{ width: 768 },
				{ width: 840 },
				{ width: 1200 },
				{ width: 1680 }
			]
		},
		narrow: {
			fit: "contain",
			defaultSizes: "(min-width: 630px) 600px, calc(100vw - 30px)",
			candidates: [
				{ width: 320 },
				{ width: 480 },
				{ width: 600 },
				{ width: 960 },
				{ width: 1200 }
			]
		},
		card: {
			fit: "contain",
			defaultSizes: "(min-width: 1200px) 380px, (min-width: 768px) 50vw, 100vw",
			candidates: [
				{ width: 320 },
				{ width: 480 },
				{ width: 640 },
				{ width: 768 }
			]
		},
		thumbnail: {
			fit: "contain",
			defaultSizes: "(min-width: 768px) 200px, 120px",
			candidates: [
				{ width: 120 },
				{ width: 200 },
				{ width: 320 },
				{ width: 400 }
			]
		},
		avatar: {
			fit: "contain",
			defaultSizes: "96px",
			candidates: [
				{ width: 48 },
				{ width: 96 },
				{ width: 192 }
			]
		},
		logo: {
			fit: "contain",
			defaultSizes: "(min-width: 768px) 192px, 128px",
			candidates: [
				{ width: 128 },
				{ width: 192 },
				{ width: 256 },
				{ width: 384 }
			]
		},
		icon: {
			fit: "contain",
			defaultSizes: "32px",
			candidates: [
				{ width: 18 },
				{ width: 32 },
				{ width: 36 },
				{ width: 64 }
			]
		}
	}
});

//#endregion
export { DEFAULT_IMAGE_CATALOG, IMAGE_OUTPUT_FORMATS, MAX_IMAGE_DIMENSION, TRANSFORMABLE_IMAGE_MIME_TYPES, computeVariantDimensions, defineImageCatalog, isTransformableImage };