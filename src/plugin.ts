import { pluginRoute, type SandboxedPlugin } from 'emdash/plugin';
import { PictureRouteError, resolvePictureRouteQuery } from './resolve-media.js';

/**
 * Sandboxed EmDash runtime entry. Compatible with both isolated sandbox
 * execution (`emdash({ sandboxed: [...] })`) and in-process adaptation
 * (`emdash({ plugins: [...] })`).
 */
const plugin: SandboxedPlugin = {
	routes: {
		resolve: pluginRoute({
			public: true,
			methods: ['GET', 'HEAD'],
			cacheControl: 'public, max-age=3600',
			request: { body: 'none' },
			handler: async (routeCtx, ctx) => {
				const result = resolvePictureRouteQuery(routeCtx.input);
				if (!result.ok) {
					ctx.log.warn('Invalid picture resolve request', { error: result.error });
					throw new PictureRouteError(result.error);
				}
				return result;
			}
		})
	}
};

export default plugin;
