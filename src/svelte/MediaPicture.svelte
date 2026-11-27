<script lang="ts">
	import type { ImageCatalog } from '../../dist/catalog.mjs';
	import {
		resolvePictureRenderProps,
		type MediaProps,
		type MediaRef,
		type PictureFallbackFormat
	} from '../../dist/resolve-media.mjs';

	interface Props {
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
		style?: string;
		loading?: 'lazy' | 'eager';
		decoding?: 'async' | 'auto' | 'sync';
		fetchpriority?: 'high' | 'low' | 'auto';
		title?: string;
	}

	let {
		media,
		preset,
		catalog,
		allowedHosts,
		sizes,
		alt,
		width,
		height,
		fallbackFormat = 'png',
		class: className,
		pictureClass,
		style,
		loading = 'lazy',
		decoding = 'async',
		fetchpriority,
		title
	}: Props = $props();

	const rendered = $derived(
		resolvePictureRenderProps({
			media,
			preset,
			catalog,
			allowedHosts,
			sizes,
			alt,
			width,
			height,
			fallbackFormat
		})
	);
</script>

{#if rendered}
	<picture class={pictureClass ? `media-picture ${pictureClass}` : 'media-picture'}>
		{#each rendered.sources as source (source.type)}
			<source type={source.type} srcset={source.srcset} sizes={source.sizes} />
		{/each}
		<img
			src={rendered.img.src}
			srcset={rendered.img.srcset}
			sizes={rendered.img.sizes}
			alt={rendered.img.alt}
			{title}
			width={rendered.img.width}
			height={rendered.img.height}
			{loading}
			{decoding}
			{fetchpriority}
			class={className}
			{style}
		/>
	</picture>
{/if}

<style>
	.media-picture {
		display: contents;
	}

	.media-picture > source {
		display: none;
	}
</style>
