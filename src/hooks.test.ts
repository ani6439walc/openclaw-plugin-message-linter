import type { OpenClawPluginApi } from "openclaw/plugin-sdk/plugin-entry";
import { describe, expect, it, vi } from "vitest";
import { registerMessageLinterHooks } from "./hooks.js";

function createHookHandlers() {
  const hooks = new Map<string, unknown>();
  const on: OpenClawPluginApi["on"] = (name, handler) => {
    hooks.set(name, handler);
  };
  const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  registerMessageLinterHooks({ on, logger }, {});

  return {
    onBeforeToolCall: hooks.get("before_tool_call") as Parameters<
      typeof on<"before_tool_call">
    >[1],
    onMessageSending: hooks.get("message_sending") as Parameters<
      typeof on<"message_sending">
    >[1],
  };
}

describe("message-linter hook handlers", () => {
  it("formats message tool send payloads during before_tool_call", async () => {
    const handlers = createHookHandlers();

    const result = await handlers.onBeforeToolCall(
      {
        toolName: "message",
        params: {
          action: "send",
          target: "123",
          message: "[https://example.com](https://example.com)",
        },
      },
      { toolName: "message", sessionKey: "session-a" },
    );

    expect(result).toEqual({
      params: {
        action: "send",
        target: "123",
        message: "[example.com](<https://example.com>)",
      },
    });
  });

  it("returns undefined for non-message tools during before_tool_call", async () => {
    const handlers = createHookHandlers();

    const result = await handlers.onBeforeToolCall(
      {
        toolName: "other",
        params: {
          action: "send",
          message: "[https://example.com](https://example.com)",
        },
      },
      { toolName: "other" },
    );

    expect(result).toBeUndefined();
  });

  it("returns undefined for missing params during before_tool_call", async () => {
    const handlers = createHookHandlers();

    const result = await handlers.onBeforeToolCall(
      {
        toolName: "message",
        params: undefined,
      } as unknown as Parameters<typeof handlers.onBeforeToolCall>[0],
      { toolName: "message" },
    );

    expect(result).toBeUndefined();
  });

  it("returns undefined for non-send message actions during before_tool_call", async () => {
    const handlers = createHookHandlers();

    const result = await handlers.onBeforeToolCall(
      {
        toolName: "message",
        params: {
          action: "member-info",
          message: "[https://example.com](https://example.com)",
        },
      },
      { toolName: "message" },
    );

    expect(result).toBeUndefined();
  });

  it("formats string content during message_sending", async () => {
    const handlers = createHookHandlers();

    const result = await handlers.onMessageSending(
      {
        to: "123",
        content: "[https://example.com](https://example.com)",
        replyToId: "456",
        threadId: "789",
        metadata: { flag: true },
      },
      { channelId: "discord", sessionKey: "session-a" },
    );

    expect(result).toEqual({
      content: "[example.com](<https://example.com>)",
    });
  });

  it("removes a trailing empty quote line during message_sending", async () => {
    const handlers = createHookHandlers();

    const result = await handlers.onMessageSending(
      { to: "123", content: "> 4 Clusters · 5 Instances · 8 Databases\n>" },
      { channelId: "discord", sessionKey: "session-a" },
    );

    expect(result).toEqual({
      content: "> 4 Clusters · 5 Instances · 8 Databases",
    });
  });

  it("returns undefined when message_sending content is unchanged", async () => {
    const handlers = createHookHandlers();

    const result = await handlers.onMessageSending(
      {
        to: "123",
        content: "plain text",
      },
      { channelId: "discord", sessionKey: "session-a" },
    );

    expect(result).toBeUndefined();
  });
});
