import type { OpenClawPluginApi } from "openclaw/plugin-sdk/plugin-entry";
import { resolveConfig } from "./config.js";
import { registerMessageLinterHooks } from "./hooks.js";

export function registerMessageLinterPlugin(api: OpenClawPluginApi): void {
  if (api.registrationMode !== undefined && api.registrationMode !== "full") {
    return;
  }

  const { features } = resolveConfig(api.pluginConfig ?? {});
  registerMessageLinterHooks(api, features);
}
