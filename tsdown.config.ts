import { defineConfig } from 'tsdown';

export default defineConfig({
	entry: {
		main: 'src/main.ts',
		catalog: 'src/catalog.ts',
		'resolve-media': 'src/resolve-media.ts'
	},
	format: ['esm'],
	outDir: 'dist',
	outExtensions: () => ({ js: '.mjs', dts: '.d.mts' }),
	clean: false,
	dts: true,
	platform: 'neutral',
	external: ['emdash', 'emdash/plugin']
});
