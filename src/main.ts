import { definePlugin, type PluginDescriptor, type ResolvedPlugin } from 'emdash';
import {
	PLUGIN_DESCRIPTION,
	PLUGIN_DISPLAY_NAME,
	PLUGIN_ID,
	PLUGIN_VERSION,
	SANDBOX_ENTRYPOINT
} from './constants.js';
import { PictureRouteError, resolvePictureRouteQuery } from './resolve-media.js';

/**
 * Standard EmDash plugin descriptor usable in both `emdash({ plugins: [...] })`
 * and `emdash({ sandboxed: [...] })`.
 */
export function emdashPicture(): PluginDescriptor {
	return {
		id: PLUGIN_ID,
		displayName: PLUGIN_DISPLAY_NAME,
		description: PLUGIN_DESCRIPTION,
		version: PLUGIN_VERSION,
		format: 'standard',
		entrypoint: SANDBOX_ENTRYPOINT,
		capabilities: [],
		allowedHosts: [],
		storage: {},
		hooks: [],
		routes: [
			{
				name: 'resolve',
				public: true,
				methods: ['GET', 'HEAD'],
				request: { body: 'none' },
				cacheControl: 'public, max-age=3600'
			}
		]
	};
}

/**
 * Instantiate an in-process `ResolvedPlugin` representation of EmDash Picture
 * with the same capability contract and routes as the sandboxed build.
 */
export function createPlugin(): ResolvedPlugin {
	return definePlugin({
		id: PLUGIN_ID,
		displayName: PLUGIN_DISPLAY_NAME,
		description: PLUGIN_DESCRIPTION,
		version: PLUGIN_VERSION,
		capabilities: [],
		allowedHosts: [],
		storage: {},
		routes: {
			resolve: {
				public: true,
				methods: ['GET', 'HEAD'],
				request: { body: 'none' },
				cacheControl: 'public, max-age=3600',
				handler: async (ctx) => {
					const result = resolvePictureRouteQuery(ctx.input);
					if (!result.ok) {
						throw new PictureRouteError(result.error);
					}
					return result;
				}
			}
		}
	});
}

const defaultDescriptor: PluginDescriptor = Object.freeze(emdashPicture());
export default defaultDescriptor;

export * from './constants.js';
export * from './catalog.js';
export * from './resolve-media.js';
