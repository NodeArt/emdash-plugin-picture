//#region src/catalog.d.ts
declare const IMAGE_OUTPUT_FORMATS: readonly ["avif", "png"];
declare const TRANSFORMABLE_IMAGE_MIME_TYPES: readonly ["image/jpeg", "image/png", "image/webp", "image/avif"];
declare const MAX_IMAGE_DIMENSION = 4000;
type ImageOutputFormat = (typeof IMAGE_OUTPUT_FORMATS)[number];
type TransformableImageMimeType = (typeof TRANSFORMABLE_IMAGE_MIME_TYPES)[number];
type ImageFit = 'contain' | 'cover';
interface ImageFormatPolicy {
  readonly preferred: readonly ImageOutputFormat[];
  readonly fallback: ImageOutputFormat;
}
/** Check whether a media item is a raster image suitable for `/_image` AVIF/PNG transforms. */
declare function isTransformableImage(input: {
  mimeType?: string | null;
  url?: string | null;
  filename?: string | null;
}): boolean;
interface ImageCandidate {
  readonly width: number;
  readonly height?: number;
}
interface ImageRoleDefinition {
  readonly fit: ImageFit;
  readonly candidates: readonly ImageCandidate[];
  readonly defaultSizes: string;
  readonly avifQuality?: number;
}
type ImageRoleSpec = ImageRoleDefinition;
interface ImageCatalog<TRoles extends Record<string, ImageRoleDefinition> = Record<string, ImageRoleDefinition>> {
  readonly version: string;
  readonly roles: { readonly [TRole in keyof TRoles]: TRoles[TRole] };
}
type DefinedImageCatalog<TRoles extends Record<string, ImageRoleDefinition> = Record<string, ImageRoleDefinition>> = ImageCatalog<TRoles>;
interface ImageCatalogInput<TRoles extends Record<string, ImageRoleDefinition> = Record<string, ImageRoleDefinition>> {
  version: string;
  roles: TRoles;
}
type ImageRoleName<TCatalog extends ImageCatalog> = keyof TCatalog['roles'] & string;
/** Freeze and validate an image preset catalog for EmDash Picture. */
declare function defineImageCatalog<const TRoles extends Record<string, ImageRoleDefinition>>(input: ImageCatalogInput<TRoles>): ImageCatalog<TRoles>;
/**
 * Predict output pixel dimensions for a candidate without ever upscaling known source bounds.
 * When source dimensions are omitted (e.g. legacy seed snapshots), emit the candidate width
 * directly so responsive `<picture>` srcsets still work.
 */
declare function computeVariantDimensions(sourceWidth: number | null | undefined, sourceHeight: number | null | undefined, definition: {
  width: number;
  height?: number;
  fit: ImageFit;
}): {
  width: number;
  height?: number;
};
/** Default general-purpose image presets for standard EmDash sites. */
declare const DEFAULT_IMAGE_CATALOG: ImageCatalog<{
  readonly hero: {
    readonly fit: "contain";
    readonly defaultSizes: "(min-width: 1280px) 1200px, 100vw";
    readonly candidates: readonly [{
      readonly width: 640;
    }, {
      readonly width: 960;
    }, {
      readonly width: 1200;
    }, {
      readonly width: 1600;
    }];
  };
  readonly wide: {
    readonly fit: "contain";
    readonly defaultSizes: "(min-width: 870px) 840px, 100vw";
    readonly candidates: readonly [{
      readonly width: 480;
    }, {
      readonly width: 768;
    }, {
      readonly width: 840;
    }, {
      readonly width: 1200;
    }, {
      readonly width: 1680;
    }];
  };
  readonly narrow: {
    readonly fit: "contain";
    readonly defaultSizes: "(min-width: 630px) 600px, calc(100vw - 30px)";
    readonly candidates: readonly [{
      readonly width: 320;
    }, {
      readonly width: 480;
    }, {
      readonly width: 600;
    }, {
      readonly width: 960;
    }, {
      readonly width: 1200;
    }];
  };
  readonly card: {
    readonly fit: "contain";
    readonly defaultSizes: "(min-width: 1200px) 380px, (min-width: 768px) 50vw, 100vw";
    readonly candidates: readonly [{
      readonly width: 320;
    }, {
      readonly width: 480;
    }, {
      readonly width: 640;
    }, {
      readonly width: 768;
    }];
  };
  readonly thumbnail: {
    readonly fit: "contain";
    readonly defaultSizes: "(min-width: 768px) 200px, 120px";
    readonly candidates: readonly [{
      readonly width: 120;
    }, {
      readonly width: 200;
    }, {
      readonly width: 320;
    }, {
      readonly width: 400;
    }];
  };
  readonly avatar: {
    readonly fit: "contain";
    readonly defaultSizes: "96px";
    readonly candidates: readonly [{
      readonly width: 48;
    }, {
      readonly width: 96;
    }, {
      readonly width: 192;
    }];
  };
  readonly logo: {
    readonly fit: "contain";
    readonly defaultSizes: "(min-width: 768px) 192px, 128px";
    readonly candidates: readonly [{
      readonly width: 128;
    }, {
      readonly width: 192;
    }, {
      readonly width: 256;
    }, {
      readonly width: 384;
    }];
  };
  readonly icon: {
    readonly fit: "contain";
    readonly defaultSizes: "32px";
    readonly candidates: readonly [{
      readonly width: 18;
    }, {
      readonly width: 32;
    }, {
      readonly width: 36;
    }, {
      readonly width: 64;
    }];
  };
}>;
type DefaultImageRoleName = keyof typeof DEFAULT_IMAGE_CATALOG.roles;
//#endregion
export { DEFAULT_IMAGE_CATALOG, DefaultImageRoleName, DefinedImageCatalog, IMAGE_OUTPUT_FORMATS, ImageCandidate, ImageCatalog, ImageCatalogInput, ImageFit, ImageFormatPolicy, ImageOutputFormat, ImageRoleDefinition, ImageRoleName, ImageRoleSpec, MAX_IMAGE_DIMENSION, TRANSFORMABLE_IMAGE_MIME_TYPES, TransformableImageMimeType, computeVariantDimensions, defineImageCatalog, isTransformableImage };