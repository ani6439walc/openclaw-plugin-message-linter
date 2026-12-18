import type { OpenClawPluginApi } from "openclaw/plugin-sdk/plugin-entry";
import type { LinterFeatures } from "./config.js";
import { lintMessageContent, lintMessageToolParams } from "./linter.js";

export function registerMessageLinterHooks(
  api: Pick<OpenClawPluginApi, "on" | "logger">,
  features: LinterFeatures,
): void {
  api.on("before_tool_call", async (event, ctx) => {
    if (event.toolName !== "message" || !isRecord(event.params)) {
      return undefined;
    }

    const lintedParams = await lintMessageToolParams(
      event.params,
      undefined,
      features,
    );
    if (lintedParams === event.params) {
      return undefined;
    }

    api.logger.debug?.(
      `before_tool_call (formatted/normalized) message for session ${ctx.sessionKey}`,
    );
    return { params: lintedParams };
  });

  api.on("message_sending", async (event, ctx) => {
    if (typeof event.content !== "string") {
      return undefined;
    }

    const linted = await lintMessageContent(event.content, undefined, features);
    if (linted === event.content) {
      return undefined;
    }

    api.logger.debug?.(
      `message_sending (formatted/normalized) message for session ${ctx.sessionKey}`,
    );
    return { content: linted };
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
