export const IMAGE_OUTPUT_FORMATS = ['avif', 'png'] as const;
export const TRANSFORMABLE_IMAGE_MIME_TYPES = [
	'image/jpeg',
	'image/png',
	'image/webp',
	'image/avif'
] as const;

export const MAX_IMAGE_DIMENSION = 4000;

export type ImageOutputFormat = (typeof IMAGE_OUTPUT_FORMATS)[number];
export type TransformableImageMimeType = (typeof TRANSFORMABLE_IMAGE_MIME_TYPES)[number];
export type ImageFit = 'contain' | 'cover';

export interface ImageFormatPolicy {
	readonly preferred: readonly ImageOutputFormat[];
	readonly fallback: ImageOutputFormat;
}

const TRANSFORMABLE_IMAGE_EXT_RE = /\.(?:jpe?g|png|webp|avif)(?:$|[?#])/i;
const NON_TRANSFORMABLE_EXT_RE = /\.(?:svg|gif)(?:$|[?#])/i;

/** Check whether a media item is a raster image suitable for `/_image` AVIF/PNG transforms. */
export function isTransformableImage(input: {
	mimeType?: string | null;
	url?: string | null;
	filename?: string | null;
}): boolean {
	const rawMime =
		typeof input.mimeType === 'string'
			? input.mimeType.split(';', 1)[0].trim().toLowerCase()
			: '';
	if (rawMime) {
		if (rawMime.includes('svg') || rawMime === 'image/gif') return false;
		if (
			rawMime === 'image/jpg' ||
			(TRANSFORMABLE_IMAGE_MIME_TYPES as readonly string[]).includes(rawMime)
		) {
			return true;
		}
		if (rawMime.startsWith('image/')) return false;
		// Generic MIME types such as application/octet-stream fall through to filename/url checks.
	}

	const candidates = [input.filename, input.url].filter(
		(value): value is string => typeof value === 'string' && value.trim().length > 0
	);
	if (candidates.some((value) => NON_TRANSFORMABLE_EXT_RE.test(value.trim()))) {
		return false;
	}
	return candidates.some((value) => TRANSFORMABLE_IMAGE_EXT_RE.test(value.trim()));
}

export interface ImageCandidate {
	readonly width: number;
	readonly height?: number;
}

export interface ImageRoleDefinition {
	readonly fit: ImageFit;
	readonly candidates: readonly ImageCandidate[];
	readonly defaultSizes: string;
	readonly avifQuality?: number;
}

export type ImageRoleSpec = ImageRoleDefinition;

export interface ImageCatalog<
	TRoles extends Record<string, ImageRoleDefinition> = Record<string, ImageRoleDefinition>
> {
	readonly version: string;
	readonly roles: { readonly [TRole in keyof TRoles]: TRoles[TRole] };
}

export type DefinedImageCatalog<
	TRoles extends Record<string, ImageRoleDefinition> = Record<string, ImageRoleDefinition>
> = ImageCatalog<TRoles>;

export interface ImageCatalogInput<
	TRoles extends Record<string, ImageRoleDefinition> = Record<string, ImageRoleDefinition>
> {
	version: string;
	roles: TRoles;
}

export type ImageRoleName<TCatalog extends ImageCatalog> = keyof TCatalog['roles'] & string;

function validatePositiveBoundedInt(value: number, max: number, label: string): void {
	if (!Number.isInteger(value) || value < 1 || value > max) {
		throw new Error(`${label} must be an integer between 1 and ${max}`);
	}
}

/** Freeze and validate an image preset catalog for EmDash Picture. */
export function defineImageCatalog<const TRoles extends Record<string, ImageRoleDefinition>>(
	input: ImageCatalogInput<TRoles>
): ImageCatalog<TRoles> {
	const frozenRoles: Record<string, ImageRoleDefinition> = {};

	for (const [role, definition] of Object.entries(input.roles)) {
		if (definition.candidates.length === 0) {
			throw new Error(`Image role must declare at least one candidate: ${role}`);
		}
		if (definition.avifQuality !== undefined) {
			validatePositiveBoundedInt(definition.avifQuality, 100, `Image role avifQuality (${role})`);
		}

		const widths = new Set<number>();
		const frozenCandidates: ImageCandidate[] = [];
		for (const candidate of definition.candidates) {
			validatePositiveBoundedInt(candidate.width, MAX_IMAGE_DIMENSION, `Image candidate width (${role})`);
			if (candidate.height !== undefined) {
				validatePositiveBoundedInt(
					candidate.height,
					MAX_IMAGE_DIMENSION,
					`Image candidate height (${role})`
				);
			}
			if (widths.has(candidate.width)) {
				throw new Error(
					`Image candidate widths must be unique within a role: ${role}/${candidate.width}`
				);
			}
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
		roles: Object.freeze(frozenRoles) as { readonly [TRole in keyof TRoles]: TRoles[TRole] }
	});
}

/**
 * Predict output pixel dimensions for a candidate without ever upscaling known source bounds.
 * When source dimensions are omitted (e.g. legacy seed snapshots), emit the candidate width
 * directly so responsive `<picture>` srcsets still work.
 */
export function computeVariantDimensions(
	sourceWidth: number | null | undefined,
	sourceHeight: number | null | undefined,
	definition: { width: number; height?: number; fit: ImageFit }
): { width: number; height?: number } {
	if (!sourceWidth && !sourceHeight) {
		return {
			width: definition.width,
			...(definition.height === undefined ? {} : { height: definition.height })
		};
	}

	if (sourceWidth && !sourceHeight) {
		return {
			width: Math.max(1, Math.min(sourceWidth, definition.width))
		};
	}

	if (!sourceWidth && sourceHeight) {
		return {
			width: definition.width,
			...(definition.height === undefined
				? {}
				: { height: Math.max(1, Math.min(sourceHeight, definition.height)) })
		};
	}

	// Both bounds are guaranteed positive here.
	const knownWidth = sourceWidth as number;
	const knownHeight = sourceHeight as number;
	const widthRatio = definition.width / knownWidth;
	const heightRatio =
		definition.height === undefined ? widthRatio : definition.height / knownHeight;
	const containScale = Math.min(1, widthRatio, heightRatio);
	const coverScale = Math.max(widthRatio, heightRatio);
	const scale = definition.fit === 'cover' ? Math.min(coverScale, 1) : containScale;
	const scaledWidth = Math.max(1, Math.round(knownWidth * scale));
	const scaledHeight = Math.max(1, Math.round(knownHeight * scale));

	return definition.fit === 'cover' && definition.height !== undefined
		? {
				width: Math.min(scaledWidth, definition.width),
				height: Math.min(scaledHeight, definition.height)
			}
		: { width: scaledWidth, height: scaledHeight };
}

/** Default general-purpose image presets for standard EmDash sites. */
export const DEFAULT_IMAGE_CATALOG = defineImageCatalog({
	version: '1',
	roles: {
		hero: {
			fit: 'contain',
			defaultSizes: '(min-width: 1280px) 1200px, 100vw',
			candidates: [{ width: 640 }, { width: 960 }, { width: 1200 }, { width: 1600 }]
		},
		wide: {
			fit: 'contain',
			defaultSizes: '(min-width: 870px) 840px, 100vw',
			candidates: [
				{ width: 480 },
				{ width: 768 },
				{ width: 840 },
				{ width: 1200 },
				{ width: 1680 }
			]
		},
		narrow: {
			fit: 'contain',
			defaultSizes: '(min-width: 630px) 600px, calc(100vw - 30px)',
			candidates: [
				{ width: 320 },
				{ width: 480 },
				{ width: 600 },
				{ width: 960 },
				{ width: 1200 }
			]
		},
		card: {
			fit: 'contain',
			defaultSizes: '(min-width: 1200px) 380px, (min-width: 768px) 50vw, 100vw',
			candidates: [{ width: 320 }, { width: 480 }, { width: 640 }, { width: 768 }]
		},
		thumbnail: {
			fit: 'contain',
			defaultSizes: '(min-width: 768px) 200px, 120px',
			candidates: [{ width: 120 }, { width: 200 }, { width: 320 }, { width: 400 }]
		},
		avatar: {
			fit: 'contain',
			defaultSizes: '96px',
			candidates: [{ width: 48 }, { width: 96 }, { width: 192 }]
		},
		logo: {
			fit: 'contain',
			defaultSizes: '(min-width: 768px) 192px, 128px',
			candidates: [{ width: 128 }, { width: 192 }, { width: 256 }, { width: 384 }]
		},
		icon: {
			fit: 'contain',
			defaultSizes: '32px',
			candidates: [{ width: 18 }, { width: 32 }, { width: 36 }, { width: 64 }]
		}
	}
});

export type DefaultImageRoleName = keyof typeof DEFAULT_IMAGE_CATALOG.roles;
