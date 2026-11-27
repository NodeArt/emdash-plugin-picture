import { DEFAULT_IMAGE_CATALOG, IMAGE_OUTPUT_FORMATS, MAX_IMAGE_DIMENSION, TRANSFORMABLE_IMAGE_MIME_TYPES, computeVariantDimensions, defineImageCatalog, isTransformableImage } from "./catalog.mjs";
import { EMDASH_IMAGE_ENDPOINT, EMDASH_MEDIA_PREFIX, MAX_CUSTOM_WIDTHS, MEDIA_FILE_PREFIX, PictureRouteError, buildEmDashTransformUrl, candidateSrcSet, intrinsicDimensions, isImmutableMediaRequest, isSafeMediaUrl, isTransformableEmDashPath, mediaSrc, resolveMedia, resolvePictureRenderProps, resolvePictureRouteQuery } from "./resolve-media.mjs";
import { definePlugin } from "emdash";

//#region src/constants.ts
const PLUGIN_ID = "emdash-picture";
const PLUGIN_DISPLAY_NAME = "EmDash Picture";
const PLUGIN_DESCRIPTION = "Responsive <picture> image catalog, AVIF/PNG variant resolver, and Astro/Svelte components for EmDash CMS.";
const PLUGIN_VERSION = "0.1.0";
const PACKAGE_NAME = "@nodeart/emdash-plugin-picture";
const SANDBOX_ENTRYPOINT = `${PACKAGE_NAME}/sandbox`;

//#endregion
//#region src/main.ts
/**
* Standard EmDash plugin descriptor usable in both `emdash({ plugins: [...] })`
* and `emdash({ sandboxed: [...] })`.
*/
function emdashPicture() {
	return {
		id: PLUGIN_ID,
		displayName: PLUGIN_DISPLAY_NAME,
		description: PLUGIN_DESCRIPTION,
		version: PLUGIN_VERSION,
		format: "standard",
		entrypoint: SANDBOX_ENTRYPOINT,
		capabilities: [],
		allowedHosts: [],
		storage: {},
		hooks: [],
		routes: [{
			name: "resolve",
			public: true,
			methods: ["GET", "HEAD"],
			request: { body: "none" },
			cacheControl: "public, max-age=3600"
		}]
	};
}
/**
* Instantiate an in-process `ResolvedPlugin` representation of EmDash Picture
* with the same capability contract and routes as the sandboxed build.
*/
function createPlugin() {
	return definePlugin({
		id: PLUGIN_ID,
		displayName: PLUGIN_DISPLAY_NAME,
		description: PLUGIN_DESCRIPTION,
		version: PLUGIN_VERSION,
		capabilities: [],
		allowedHosts: [],
		storage: {},
		routes: { resolve: {
			public: true,
			methods: ["GET", "HEAD"],
			request: { body: "none" },
			cacheControl: "public, max-age=3600",
			handler: async (ctx) => {
				const result = resolvePictureRouteQuery(ctx.input);
				if (!result.ok) throw new PictureRouteError(result.error);
				return result;
			}
		} }
	});
}
const defaultDescriptor = Object.freeze(emdashPicture());

//#endregion
export { DEFAULT_IMAGE_CATALOG, EMDASH_IMAGE_ENDPOINT, EMDASH_MEDIA_PREFIX, IMAGE_OUTPUT_FORMATS, MAX_CUSTOM_WIDTHS, MAX_IMAGE_DIMENSION, MEDIA_FILE_PREFIX, PACKAGE_NAME, PLUGIN_DESCRIPTION, PLUGIN_DISPLAY_NAME, PLUGIN_ID, PLUGIN_VERSION, PictureRouteError, SANDBOX_ENTRYPOINT, TRANSFORMABLE_IMAGE_MIME_TYPES, buildEmDashTransformUrl, candidateSrcSet, computeVariantDimensions, createPlugin, defaultDescriptor as default, defineImageCatalog, emdashPicture, intrinsicDimensions, isImmutableMediaRequest, isSafeMediaUrl, isTransformableEmDashPath, isTransformableImage, mediaSrc, resolveMedia, resolvePictureRenderProps, resolvePictureRouteQuery };