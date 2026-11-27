import { DEFAULT_IMAGE_CATALOG, DefaultImageRoleName, DefinedImageCatalog, IMAGE_OUTPUT_FORMATS, ImageCandidate, ImageCatalog, ImageCatalogInput, ImageFit, ImageFormatPolicy, ImageOutputFormat, ImageRoleDefinition, ImageRoleName, ImageRoleSpec, MAX_IMAGE_DIMENSION, TRANSFORMABLE_IMAGE_MIME_TYPES, TransformableImageMimeType, computeVariantDimensions, defineImageCatalog, isTransformableImage } from "./catalog.mjs";
import { EMDASH_IMAGE_ENDPOINT, EMDASH_MEDIA_PREFIX, MAX_CUSTOM_WIDTHS, MEDIA_FILE_PREFIX, MediaProps, MediaRef, MediaRoleScope, MediaSource, MediaSourceCandidate, MediaVariant, MediaVariantFormats, PictureFallbackFormat, PictureRenderImg, PictureRenderProps, PictureRenderSource, PictureRouteError, ResolveMediaInput, ResolveMediaOptions, ResolvePictureOptions, ResolvePictureRouteResult, buildEmDashTransformUrl, candidateSrcSet, intrinsicDimensions, isImmutableMediaRequest, isSafeMediaUrl, isTransformableEmDashPath, mediaSrc, resolveMedia, resolvePictureRenderProps, resolvePictureRouteQuery } from "./resolve-media.mjs";
import { PluginDescriptor, ResolvedPlugin } from "emdash";

//#region src/constants.d.ts
declare const PLUGIN_ID = "emdash-picture";
declare const PLUGIN_DISPLAY_NAME = "EmDash Picture";
declare const PLUGIN_DESCRIPTION = "Responsive <picture> image catalog, AVIF/PNG variant resolver, and Astro/Svelte components for EmDash CMS.";
declare const PLUGIN_VERSION = "0.1.0";
declare const PACKAGE_NAME = "@nodeart/emdash-plugin-picture";
declare const SANDBOX_ENTRYPOINT = "@nodeart/emdash-plugin-picture/sandbox";
//#endregion
//#region src/main.d.ts
/**
 * Standard EmDash plugin descriptor usable in both `emdash({ plugins: [...] })`
 * and `emdash({ sandboxed: [...] })`.
 */
declare function emdashPicture(): PluginDescriptor;
/**
 * Instantiate an in-process `ResolvedPlugin` representation of EmDash Picture
 * with the same capability contract and routes as the sandboxed build.
 */
declare function createPlugin(): ResolvedPlugin;
declare const defaultDescriptor: PluginDescriptor;
//#endregion
export { DEFAULT_IMAGE_CATALOG, DefaultImageRoleName, DefinedImageCatalog, EMDASH_IMAGE_ENDPOINT, EMDASH_MEDIA_PREFIX, IMAGE_OUTPUT_FORMATS, ImageCandidate, ImageCatalog, ImageCatalogInput, ImageFit, ImageFormatPolicy, ImageOutputFormat, ImageRoleDefinition, ImageRoleName, ImageRoleSpec, MAX_CUSTOM_WIDTHS, MAX_IMAGE_DIMENSION, MEDIA_FILE_PREFIX, MediaProps, MediaRef, MediaRoleScope, MediaSource, MediaSourceCandidate, MediaVariant, MediaVariantFormats, PACKAGE_NAME, PLUGIN_DESCRIPTION, PLUGIN_DISPLAY_NAME, PLUGIN_ID, PLUGIN_VERSION, PictureFallbackFormat, PictureRenderImg, PictureRenderProps, PictureRenderSource, PictureRouteError, ResolveMediaInput, ResolveMediaOptions, ResolvePictureOptions, ResolvePictureRouteResult, SANDBOX_ENTRYPOINT, TRANSFORMABLE_IMAGE_MIME_TYPES, TransformableImageMimeType, buildEmDashTransformUrl, candidateSrcSet, computeVariantDimensions, createPlugin, defaultDescriptor as default, defineImageCatalog, emdashPicture, intrinsicDimensions, isImmutableMediaRequest, isSafeMediaUrl, isTransformableEmDashPath, isTransformableImage, mediaSrc, resolveMedia, resolvePictureRenderProps, resolvePictureRouteQuery };