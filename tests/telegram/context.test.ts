import { jest, describe, it, expect, beforeEach } from "@jest/globals";
import type { Message, Update } from "grammy/types";
import type { ConfigChatType } from "../../src/types.ts";
import type { BotContext } from "../../src/telegram/botContext.ts";
import { createNewContext } from "../../src/telegram/context.ts";

const mockUseConfig = jest.fn();
const mockLog = jest.fn();

jest.unstable_mockModule("../../src/config.ts", () => ({
  useConfig: () => mockUseConfig(),
  updateChatInConfig: jest.fn(),
}));

jest.unstable_mockModule("../../src/helpers.ts", () => ({
  __esModule: true,
  log: (...args: unknown[]) => mockLog(...args),
  stringToId: jest.fn(),
}));

let getActionUserMsg: typeof import("../../src/telegram/context.ts").getActionUserMsg;
let getCtxChatMsg: typeof import("../../src/telegram/context.ts").getCtxChatMsg;

beforeEach(async () => {
  jest.resetModules();
  mockUseConfig.mockReset();
  mockLog.mockReset();
  const mod = await import("../../src/telegram/context.ts");
  getActionUserMsg = mod.getActionUserMsg;
  getCtxChatMsg = mod.getCtxChatMsg;
});

function createCtx(update?: Partial<Update>, botName = "bot") {
  return {
    ...(update ? { update } : {}),
    me: { username: botName },
  } as unknown as BotContext;
}

function createMsg(username: string): Message.TextMessage {
  return {
    chat: { id: 123, type: "private", username },
    from: { username },
    text: "hi",
  } as unknown as Message.TextMessage;
}

describe("getActionUserMsg", () => {
  it("returns user and message from callback query", () => {
    const ctx = createCtx({
      callback_query: {
        from: { id: 1, username: "u" },
        message: { text: "hi" },
      },
    });
    const res = getActionUserMsg(ctx);
    expect(res.user).toEqual({ id: 1, username: "u" });
    expect(res.msg).toEqual({ text: "hi" });
  });

  it("returns empty object when no callback", () => {
    const res = getActionUserMsg(createCtx());
    expect(res).toEqual({});
  });
});

describe("getCtxChatMsg", () => {
  const baseChat: ConfigChatType = {
    id: 123,
    name: "default",
    completionParams: {},
    chatParams: {},
    toolParams: {},
  } as ConfigChatType;

  it("returns chat when user allowed", () => {
    mockUseConfig.mockReturnValue({ chats: [baseChat], privateUsers: [] });
    const ctx = createCtx({ message: createMsg("u") });
    const { chat, msg } = getCtxChatMsg(ctx);
    expect(chat).toMatchObject(baseChat);
    expect(msg?.text).toBe("hi");
  });

  it("ignores case when checking private users", () => {
    mockUseConfig.mockReturnValue({
      chats: [{ ...baseChat, privateUsers: ["User"] }],
      privateUsers: [],
    });
    const ctx = createCtx({ message: createMsg("user") });
    const { chat } = getCtxChatMsg(ctx);
    expect(chat).toMatchObject(baseChat);
  });

  it("returns undefined chat when user not allowed", () => {
    mockUseConfig.mockReturnValue({
      chats: [{ ...baseChat, privateUsers: ["other"] }],
      privateUsers: [],
    });
    // use different chat id to trigger access check
    const ctx = createCtx({
      message: {
        ...createMsg("u"),
        chat: { id: 999, type: "private", username: "u" },
      },
    });
    const { chat } = getCtxChatMsg(ctx);
    expect(chat).toBeUndefined();
  });

  it("allows admin users", () => {
    mockUseConfig.mockReturnValue({
      chats: [baseChat],
      privateUsers: [],
      adminUsers: ["admin"],
    });
    const ctx = createCtx({ message: createMsg("admin") });
    const { chat } = getCtxChatMsg(ctx);
    expect(chat).toMatchObject(baseChat);
  });

  it("allows users from global list when chat list present", () => {
    mockUseConfig.mockReturnValue({
      chats: [{ ...baseChat, privateUsers: ["chatUser"] }],
      privateUsers: ["globalUser"],
      adminUsers: [],
    });
    const ctx = createCtx({ message: createMsg("globalUser") });
    const { chat } = getCtxChatMsg(ctx);
    expect(chat).toMatchObject(baseChat);
  });

  describe("access by Telegram id", () => {
    const defaultChat = { ...baseChat, id: undefined };
    const groupChat = { ...baseChat, id: -100, name: "group" };

    function ctxFor(id: number, username?: string) {
      const chat = { id, type: "private", username };
      return createCtx({ message: { chat, from: { id, username }, text: "hi" } as Message });
    }

    it.each([
      ["global privateUsers", { privateUsers: [111] }, {}],
      ["chat privateUsers", { privateUsers: [] }, { privateUsers: ["111"] }],
      ["adminUsers", { privateUsers: [], adminUsers: [111] }, {}],
    ])("checks %s", (_name, root, chatLevel) => {
      mockUseConfig.mockReturnValue({ ...root, chats: [{ ...defaultChat, ...chatLevel }] });
      expect(getCtxChatMsg(ctxFor(111, "renamed")).chat?.name).toBe("default");
      expect(getCtxChatMsg(ctxFor(111)).chat?.name).toBe("default");
      expect(getCtxChatMsg(ctxFor(222, "other")).chat).toBeUndefined();
      expect(getCtxChatMsg(ctxFor(222)).chat).toBeUndefined();
    });

    it("does not give a user without username a chat config without username", () => {
      mockUseConfig.mockReturnValue({ privateUsers: [111], chats: [groupChat, defaultChat] });
      expect(getCtxChatMsg(ctxFor(111)).chat?.name).toBe("default");
    });
  });
});

describe("createNewContext", () => {
  it("creates new context with new message", () => {
    const oldMsg = createMsg("u");
    const newMsg = createMsg("new");
    const ctx = {
      update: { update_id: 1, message: oldMsg },
      api: {},
      me: { username: "test_bot" },
      secondTry: true,
    } as unknown as BotContext;
    const newCtx = createNewContext(ctx, newMsg);
    expect(newCtx.message).toBe(newMsg); // getter over the substituted update
    expect(newCtx.update.message).toBe(newMsg);
    expect((newCtx as { secondTry?: boolean }).secondTry).toBe(true); // flavor re-attached
  });
});
