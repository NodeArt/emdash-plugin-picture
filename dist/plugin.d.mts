import { SandboxedPlugin } from "emdash/plugin";

//#region src/plugin.d.ts
/**
 * Sandboxed EmDash runtime entry. Compatible with both isolated sandbox
 * execution (`emdash({ sandboxed: [...] })`) and in-process adaptation
 * (`emdash({ plugins: [...] })`).
 */
declare const plugin: SandboxedPlugin;
//#endregion
export { plugin as default };