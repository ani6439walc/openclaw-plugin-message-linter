import type { OpenClawPluginApi } from "openclaw/plugin-sdk/plugin-entry";
import { describe, expect, it, vi } from "vitest";
import { registerMessageLinterPlugin } from "./plugin.js";

function createApiMock(pluginConfig?: Record<string, unknown>) {
  const hooks = new Map<string, unknown>();
  const on: OpenClawPluginApi["on"] = (name, handler) => {
    hooks.set(name, handler);
  };
  const logger = {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  };
  const api = { registrationMode: "full", on, logger, pluginConfig } as const;

  registerMessageLinterPlugin(api as OpenClawPluginApi);

  return {
    hooks,
    beforeToolCall: hooks.get("before_tool_call") as Parameters<
      typeof on<"before_tool_call">
    >[1],
  };
}

describe("message-linter plugin hooks", () => {
  it("registers exactly the two outgoing hooks in full mode", () => {
    const { hooks } = createApiMock();

    expect([...hooks.keys()]).toEqual(["before_tool_call", "message_sending"]);
  });

  it("registers both outgoing hooks when registration mode is omitted", () => {
    const on = vi.fn<OpenClawPluginApi["on"]>();
    const api = { on, pluginConfig: {} };

    registerMessageLinterPlugin(api as OpenClawPluginApi);

    expect(on.mock.calls.map(([name]) => name)).toEqual([
      "before_tool_call",
      "message_sending",
    ]);
  });

  const nonFullModes = [
    "discovery",
    "tool-discovery",
    "setup-only",
    "setup-runtime",
    "cli-metadata",
    "memory-backend",
  ] satisfies OpenClawPluginApi["registrationMode"][];

  it.each(nonFullModes)("skips runtime registration in %s mode", (mode) => {
    const on = vi.fn<OpenClawPluginApi["on"]>();
    const api = {
      registrationMode: mode,
      on,
      get pluginConfig() {
        throw new Error("Non-runtime registration accessed plugin config");
      },
    };

    registerMessageLinterPlugin(api as OpenClawPluginApi);

    expect(on).not.toHaveBeenCalled();
  });

  it("formats message tool send action during before_tool_call (zhtw enabled)", async () => {
    const { beforeToolCall } = createApiMock({ features: { zhtw: true } });

    const result = await beforeToolCall(
      {
        toolName: "message",
        params: {
          action: "send",
          target: "1391660338470060055",
          message:
            "[https://example.com](https://example.com) 中国软件和视频。",
        },
      },
      {
        toolName: "message",
        channelId: "discord",
        sessionKey: "agent:main:discord:direct:1",
      },
    );

    expect(result).toBeDefined();
    expect(result?.params?.message).toBe(
      "[example.com](<https://example.com>) 中國軟體和視頻。",
    );
    expect(result?.params?.target).toBe("1391660338470060055");
  });

  it("formats message tool send action during before_tool_call (defaults, zhtw off)", async () => {
    const { beforeToolCall } = createApiMock();

    const result = await beforeToolCall(
      {
        toolName: "message",
        params: {
          action: "send",
          target: "1391660338470060055",
          message:
            "[https://example.com](https://example.com) 中国软件和视频。",
        },
      },
      {
        toolName: "message",
        channelId: "discord",
        sessionKey: "agent:main:discord:direct:1",
      },
    );

    expect(result).toBeDefined();
    expect(result?.params?.message).toBe(
      "[example.com](<https://example.com>) 中国软件和视频。",
    );
    expect(result?.params?.target).toBe("1391660338470060055");
  });

  it("does not format message tool actions other than send during before_tool_call", async () => {
    const { beforeToolCall } = createApiMock();

    const result = await beforeToolCall(
      {
        toolName: "message",
        params: {
          action: "member-info",
          target: "1391660338470060055",
          message: "中国软件和视频。",
        },
      },
      {
        toolName: "message",
        channelId: "discord",
        sessionKey: "agent:main:discord:direct:1",
      },
    );

    expect(result).toBeUndefined();
  });
});
