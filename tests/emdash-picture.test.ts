import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { test } from 'node:test';
import {
	buildEmDashTransformUrl,
	computeVariantDimensions,
	createPlugin,
	DEFAULT_IMAGE_CATALOG,
	defineImageCatalog,
	emdashPicture,
	isImmutableMediaRequest,
	isTransformableImage,
	resolveMedia,
	resolvePictureRenderProps,
	resolvePictureRouteQuery
} from '../src/main.js';
import sandboxPlugin from '../src/plugin.js';

test('DEFAULT_IMAGE_CATALOG defines default presets and custom catalogs validate constraints', () => {
	for (const expected of ['hero', 'wide', 'narrow', 'card', 'thumbnail', 'avatar', 'logo', 'icon']) {
		assert.ok(expected in DEFAULT_IMAGE_CATALOG.roles, `Missing default role ${expected}`);
	}

	assert.throws(() =>
		defineImageCatalog({
			version: '1',
			roles: {
				empty: { fit: 'contain', defaultSizes: '100vw', candidates: [] }
			}
		})
	);

	assert.throws(() =>
		defineImageCatalog({
			version: '1',
			roles: {
				dup: {
					fit: 'contain',
					defaultSizes: '100vw',
					candidates: [{ width: 320 }, { width: 320 }]
				}
			}
		})
	);

	assert.throws(() =>
		defineImageCatalog({
			version: '1',
			roles: {
				tooWide: {
					fit: 'contain',
					defaultSizes: '100vw',
					candidates: [{ width: 4500 }]
				}
			}
		})
	);
});

test('computeVariantDimensions handles cover without height, extreme ratios, and partial bounds', () => {
	assert.deepEqual(
		computeVariantDimensions(500, 400, { width: 840, fit: 'contain' }),
		{ width: 500, height: 400 }
	);
	assert.deepEqual(
		computeVariantDimensions(1600, 800, { width: 420, fit: 'contain' }),
		{ width: 420, height: 210 }
	);
	assert.deepEqual(
		computeVariantDimensions(2000, 1000, { width: 320, fit: 'cover' }),
		{ width: 320, height: 160 }
	);
	assert.deepEqual(
		computeVariantDimensions(1000, 10, { width: 18, fit: 'contain' }),
		{ width: 18, height: 1 }
	);
	assert.deepEqual(
		computeVariantDimensions(300, undefined, { width: 840, fit: 'contain' }),
		{ width: 300 }
	);
	assert.deepEqual(
		computeVariantDimensions(undefined, undefined, { width: 840, fit: 'contain' }),
		{ width: 840 }
	);
});

test('buildEmDashTransformUrl emits canonical parameter order and omits q for PNG', () => {
	assert.equal(
		buildEmDashTransformUrl({
			href: '/_emdash/api/media/file/01M0SY1BCWBKGXZGG2GXQY89KF.png',
			width: 420,
			format: 'avif',
			quality: 76
		}),
		'/_image?href=%2F_emdash%2Fapi%2Fmedia%2Ffile%2F01M0SY1BCWBKGXZGG2GXQY89KF.png&w=420&q=76&f=avif'
	);

	assert.equal(
		buildEmDashTransformUrl({
			href: '/_emdash/api/media/file/01M0SY1BCWBKGXZGG2GXQY89KF.png',
			width: 420,
			format: 'png',
			quality: 76
		}),
		'/_image?href=%2F_emdash%2Fapi%2Fmedia%2Ffile%2F01M0SY1BCWBKGXZGG2GXQY89KF.png&w=420&f=png'
	);
});

test('isTransformableImage handles raster, SVG, GIF, whitespace, and generic MIME types', () => {
	assert.equal(isTransformableImage({ mimeType: 'image/png' }), true);
	assert.equal(isTransformableImage({ mimeType: 'image/jpg' }), true);
	assert.equal(isTransformableImage({ mimeType: '  ', filename: 'photo.jpg' }), true);
	assert.equal(
		isTransformableImage({ mimeType: 'application/octet-stream', filename: 'photo.png' }),
		true
	);
	assert.equal(isTransformableImage({ mimeType: 'image/svg+xml' }), false);
	assert.equal(isTransformableImage({ mimeType: 'image/gif' }), false);
	assert.equal(isTransformableImage({ mimeType: 'image/tiff', filename: 'scan.png' }), false);
});

test('isImmutableMediaRequest enforces safe flat keys, same-origin hrefs, and canonical params', () => {
	assert.equal(
		isImmutableMediaRequest(new URL('https://nodeart.io/_emdash/api/media/file/abc.png')),
		true
	);
	assert.equal(
		isImmutableMediaRequest(new URL('https://nodeart.io/_emdash/api/media/file/abc.png?v=1')),
		false
	);
	assert.equal(
		isImmutableMediaRequest(
			new URL('https://nodeart.io/_image?href=%2F_emdash%2Fapi%2Fmedia%2Ffile%2Fabc.png&w=320&f=avif')
		),
		true
	);
	assert.equal(
		isImmutableMediaRequest(
			new URL(
				'https://nodeart.io/_image?href=https%3A%2F%2Fnodeart.io%2F_emdash%2Fapi%2Fmedia%2Ffile%2Fabc.png&w=320&f=png'
			)
		),
		true
	);
	assert.equal(
		isImmutableMediaRequest(
			new URL(
				'https://nodeart.io/_image?href=%2F_emdash%2Fapi%2Fmedia%2Ffile%2Fa%2F..%2F..%2Ffavicon.png&w=100'
			)
		),
		false
	);
	assert.equal(
		isImmutableMediaRequest(
			new URL(
				'https://nodeart.io/_image?href=https%3A%2F%2Fevil.example%2F_emdash%2Fapi%2Fmedia%2Ffile%2Fabc.png&w=320'
			)
		),
		false
	);
	assert.equal(
		isImmutableMediaRequest(
			new URL('https://nodeart.io/_image?href=%2F_emdash%2Fapi%2Fmedia%2Ffile%2Fabc.png&w=99999')
		),
		false
	);
	assert.equal(
		isImmutableMediaRequest(new URL('https://nodeart.io/_image?href=%2Ffavicon.png&w=100')),
		false
	);
});

test('resolveMedia handles local provenance, asset._ref fallback, foreign EmDash URLs, and unsafe schemes', () => {
	const resolvedRef = resolveMedia({
		asset: { _ref: '01M0SY1BCWBKGXZGG2GXQY89KF' },
		alt: 'Ref only'
	});
	assert.ok(resolvedRef);
	assert.equal(resolvedRef.url, '/_emdash/api/media/file/01M0SY1BCWBKGXZGG2GXQY89KF');

	const seedWrapped = resolveMedia(
		{
			$media: {
				url: '/_emdash/api/media/file/01M0SY8P8P4FH6H4ADG05EQ1AY.jpg',
				filename: 'google-plus.jpg'
			}
		},
		['card']
	);
	assert.ok(seedWrapped);
	assert.equal(seedWrapped.url, '/_emdash/api/media/file/01M0SY8P8P4FH6H4ADG05EQ1AY.jpg');
	assert.ok(seedWrapped.variants?.card?.avif.length);

	const previewUrlSvg = resolveMedia(
		{
			id: 'diagram--abcdef.svg',
			provider: 'editorial-svg',
			mimeType: 'image/svg+xml',
			previewUrl: '/_emdash/api/media/file/editorial-svg/diagram--abcdef.svg'
		},
		['card']
	);
	assert.ok(previewUrlSvg);
	assert.equal(previewUrlSvg.url, '/_emdash/api/media/file/editorial-svg/diagram--abcdef.svg');
	assert.equal(previewUrlSvg.variants, undefined);
	assert.equal(
		isImmutableMediaRequest(
			new URL('https://nodeart.io/_emdash/api/media/file/editorial-svg/diagram--abcdef.svg')
		),
		true
	);

	const strippedLocal = resolveMedia({ id: '01M0SY1BCWBKGXZGG2GXQY89KF', width: 800, height: 400 });
	assert.ok(strippedLocal);
	assert.equal(strippedLocal.url, '/_emdash/api/media/file/01M0SY1BCWBKGXZGG2GXQY89KF');

	const allowedHostResolved = resolvePictureRenderProps({
		media: 'https://nodeart.io/_emdash/api/media/file/01M0SY1BCWBKGXZGG2GXQY89KF.png',
		preset: 'card',
		allowedHosts: ['nodeart.io']
	});
	assert.ok(allowedHostResolved);
	assert.equal(
		allowedHostResolved.resolved.url,
		'/_emdash/api/media/file/01M0SY1BCWBKGXZGG2GXQY89KF.png'
	);
	assert.equal(allowedHostResolved.sources.length, 2);

	const foreignWithoutProvenance = resolveMedia(
		'https://other.example/_emdash/api/media/file/01M0SY1BCWBKGXZGG2GXQY89KF.png',
		['card']
	);
	assert.ok(foreignWithoutProvenance);
	assert.equal(
		foreignWithoutProvenance.url,
		'https://other.example/_emdash/api/media/file/01M0SY1BCWBKGXZGG2GXQY89KF.png'
	);
	assert.equal(foreignWithoutProvenance.variants, undefined);

	assert.equal(resolveMedia('javascript:alert(1)'), null);
	assert.equal(resolveMedia('//evil.example/a.png'), null);
});

test('resolvePictureRenderProps scales single-dimension overrides proportionally and omits img srcset when sources exist', () => {
	const customCatalog = defineImageCatalog({
		version: '1',
		roles: {
			'case-featured': {
				fit: 'contain',
				defaultSizes: '(min-width: 768px) 420px, 100vw',
				candidates: [{ width: 360 }, { width: 420 }, { width: 840 }]
			}
		}
	});

	const resolved = resolveMedia(
		{
			id: '01M0SY1BCWBKGXZGG2GXQY89KF',
			src: 'https://nodeart.io/_emdash/api/media/file/01M0SY1BCWBKGXZGG2GXQY89KF.png',
			alt: 'Preview',
			width: 1600,
			height: 800
		},
		['case-featured'],
		customCatalog
	);

	assert.ok(resolved);
	assert.equal(resolved.url, '/_emdash/api/media/file/01M0SY1BCWBKGXZGG2GXQY89KF.png');

	const props = resolvePictureRenderProps({
		media: resolved,
		preset: 'case-featured',
		catalog: customCatalog,
		width: 600
	});
	assert.ok(props);
	assert.equal(props.sources.length, 2);
	assert.equal(props.sources[0].type, 'image/avif');
	assert.equal(props.sources[1].type, 'image/png');
	assert.equal(props.img.srcset, undefined);
	assert.equal(props.img.sizes, undefined);
	assert.equal(props.img.width, 600);
	assert.equal(props.img.height, 300);

	// Unknown intrinsic dimensions must not invent width from retina candidate.
	const unknownDims = resolvePictureRenderProps({
		media: { id: '1', src: '/_emdash/api/media/file/01M0SY1BCWBKGXZGG2GXQY89KF.png' },
		preset: 'case-featured',
		catalog: customCatalog
	});
	assert.ok(unknownDims);
	assert.equal(unknownDims.img.width, undefined);
	assert.equal(unknownDims.img.height, undefined);
});

test('descriptor, createPlugin, sandbox resolution, and resolve route validation stay aligned', async () => {
	const descriptor = emdashPicture();
	assert.equal(descriptor.id, 'emdash-picture');
	assert.equal(descriptor.format, 'standard');
	assert.equal(descriptor.entrypoint, '@nodeart/emdash-plugin-picture/sandbox');
	assert.deepEqual(descriptor.hooks, []);

	const req = createRequire(resolve(process.cwd(), 'package.json'));
	const resolvedSandbox = req.resolve('@nodeart/emdash-plugin-picture/sandbox');
	assert.ok(resolvedSandbox.endsWith('/dist/plugin.mjs'));

	const plugin = createPlugin();
	assert.equal(plugin.id, 'emdash-picture');
	assert.ok(plugin.routes.resolve);
	assert.ok(sandboxPlugin.routes?.resolve);

	const result = resolvePictureRouteQuery({
		src: '/_emdash/api/media/file/01M0SY1BCWBKGXZGG2GXQY89KF.png',
		preset: 'card',
		quality: '65'
	});
	assert.equal(result.ok, true);
	if (result.ok) {
		assert.equal(result.sources.length, 2);
		assert.ok(result.sources[0].srcset.includes('q=65&f=avif'));
		assert.match(result.img.src, /f=png$/);
	}

	assert.equal(
		resolvePictureRouteQuery({
			src: '/_emdash/api/media/file/01M0SY1BCWBKGXZGG2GXQY89KF.png',
			preset: 'toString'
		}).ok,
		false
	);
	assert.equal(
		resolvePictureRouteQuery({
			src: '/_emdash/api/media/file/01M0SY1BCWBKGXZGG2GXQY89KF.png',
			widths: '320,99999'
		}).ok,
		false
	);
	assert.equal(
		resolvePictureRouteQuery({
			src: '/_emdash/api/media/file/01M0SY1BCWBKGXZGG2GXQY89KF.png',
			widths: 'invalid'
		}).ok,
		false
	);

	const routeEntry = sandboxPlugin.routes?.resolve;
	if (routeEntry && typeof routeEntry === 'object' && 'handler' in routeEntry) {
		await assert.rejects(
			() =>
				routeEntry.handler(
					{
						input: { src: 'javascript:alert(1)' },
						request: {
							url: 'https://nodeart.io/_emdash/api/plugins/emdash-picture/resolve',
							method: 'GET',
							headers: {}
						}
					},
					{
						plugin: { id: 'emdash-picture', version: '0.1.2' },
						log: { info() {}, warn() {}, error() {}, debug() {} }
					} as never
				),
			(err: unknown) =>
				err instanceof Error &&
				err.name === 'PluginRouteError' &&
				(err as { status?: number }).status === 400
		);
	}
});
