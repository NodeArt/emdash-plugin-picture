import { DEFAULT_IMAGE_CATALOG, ImageCatalog, ImageOutputFormat, ImageRoleName } from "./catalog.mjs";

//#region src/resolve-media.d.ts
declare const EMDASH_MEDIA_PREFIX = "/_emdash/api/media/file/";
declare const MEDIA_FILE_PREFIX = "/_emdash/api/media/file/";
declare const EMDASH_IMAGE_ENDPOINT = "/_image";
declare const MAX_CUSTOM_WIDTHS = 16;
type PictureFallbackFormat = ImageOutputFormat;
interface MediaSourceCandidate {
  url: string;
  width: number;
  height?: number;
}
interface MediaVariantFormats {
  avif: MediaSourceCandidate[];
  png: MediaSourceCandidate[];
  width?: number;
  height?: number;
  sizes?: string;
}
type MediaVariant = MediaVariantFormats;
interface MediaSource {
  url: string;
  width?: number;
  height?: number;
  alt?: string;
  mimeType?: string;
  filename?: string;
}
interface MediaProps {
  url: string;
  originalUrl?: string;
  variants?: Record<string, MediaVariantFormats>;
  alt?: string;
  width?: number;
  height?: number;
  mimeType?: string;
  filename?: string;
}
interface MediaRef {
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
type ResolveMediaInput = MediaProps | MediaRef | string | null | undefined;
interface ResolveMediaOptions {
  allowedHosts?: readonly string[];
}
type MediaRoleScope<TCatalog extends ImageCatalog = ImageCatalog> = 'all' | readonly ImageRoleName<TCatalog>[] | readonly string[];
interface PictureRenderSource {
  type: 'image/avif' | 'image/png';
  srcset: string;
  sizes?: string;
}
interface PictureRenderImg {
  src: string;
  srcset?: string;
  sizes?: string;
  alt: string;
  width?: number;
  height?: number;
}
interface PictureRenderProps {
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
interface ResolvePictureOptions<TCatalog extends ImageCatalog = ImageCatalog> {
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
declare class PictureRouteError extends Error {
  readonly code: string;
  readonly status: number;
  constructor(message: string, code?: string, status?: number);
}
/**
 * Build a `/_image` URL with parameters in EmDash's canonical order (`href`, `w`, `h`, `q`, `f`)
 * so `@emdash-cms/cloudflare/image-endpoint` serves the transform directly without a 301 redirect.
 * Quality is omitted for `png` so Cloudflare Images keeps PNG output lossless instead of PNG8.
 */
declare function buildEmDashTransformUrl(opts: {
  href: string;
  width: number;
  height?: number;
  format: ImageOutputFormat;
  quality?: number;
}): string;
/** Check whether a media path points to a safe internal EmDash storage object. */
declare function isTransformableEmDashPath(href: string): boolean;
/**
 * EmDash library files (flat storage key without query/traversal) and canonical `/_image`
 * transforms referencing local/same-origin library files are eligible for edge caching.
 */
declare function isImmutableMediaRequest(url: URL): boolean;
declare function isSafeMediaUrl(raw: string): boolean;
/**
 * Resolve any EmDash media ref, PortableText image payload, URL string, or pre-resolved `MediaProps`
 * into a serializable `MediaProps` containing AVIF and PNG srcset variants for the requested roles.
 */
declare function resolveMedia<TCatalog extends ImageCatalog = typeof DEFAULT_IMAGE_CATALOG>(input: unknown, roles?: MediaRoleScope<TCatalog>, catalog?: TCatalog, options?: ResolveMediaOptions): MediaProps | null;
declare function mediaSrc(media: MediaProps | null | undefined): string;
declare function candidateSrcSet(candidates: MediaSourceCandidate[]): string;
declare function intrinsicDimensions(media: MediaProps, variants: MediaVariantFormats | undefined): {
  width?: number;
  height?: number;
};
/** Shared view-model resolver for `<MediaPicture.astro>`, `<MediaPicture.svelte>`, and plugin routes. */
declare function resolvePictureRenderProps<TCatalog extends ImageCatalog = typeof DEFAULT_IMAGE_CATALOG>(opts: ResolvePictureOptions<TCatalog>): PictureRenderProps | null;
type ResolvePictureRouteResult = {
  ok: true;
  preset: string;
  media: MediaProps;
  sources: PictureRenderSource[];
  img: PictureRenderImg;
} | {
  ok: false;
  error: string;
};
/** Pure route handler logic shared by the sandboxed `src/plugin.ts` and in-process `createPlugin()`. */
declare function resolvePictureRouteQuery(input: unknown): ResolvePictureRouteResult;
//#endregion
export { EMDASH_IMAGE_ENDPOINT, EMDASH_MEDIA_PREFIX, MAX_CUSTOM_WIDTHS, MEDIA_FILE_PREFIX, MediaProps, MediaRef, MediaRoleScope, MediaSource, MediaSourceCandidate, MediaVariant, MediaVariantFormats, PictureFallbackFormat, PictureRenderImg, PictureRenderProps, PictureRenderSource, PictureRouteError, ResolveMediaInput, ResolveMediaOptions, ResolvePictureOptions, ResolvePictureRouteResult, buildEmDashTransformUrl, candidateSrcSet, intrinsicDimensions, isImmutableMediaRequest, isSafeMediaUrl, isTransformableEmDashPath, mediaSrc, resolveMedia, resolvePictureRenderProps, resolvePictureRouteQuery };