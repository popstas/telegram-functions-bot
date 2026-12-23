import { aiFunction, AIFunctionsProvider } from "@agentic/core";
import { z } from "zod";
import { readConfig, writeConfig } from "../config.ts";
import { ConfigType, ToolResponse } from "../types.ts";

type ToolArgsType = {
  addAdmin?: string[];
  removeAdmin?: string[];
  addPrivate?: string[];
  removePrivate?: string[];
};

export const description =
  "Update adminUsers and privateUsers in config.yml, usernames must be without @";
export const details = `- Add or remove usernames from adminUsers and privateUsers`;

// Keys are strings so that "123" matches a numeric YAML entry 123; values keep their type.
function updateList(list: (string | number)[] = [], add: string[] = [], remove: string[] = []) {
  const users = new Map(list.map((u) => [String(u), u]));
  add.forEach((u) => users.has(u) || users.set(u, u));
  remove.forEach((u) => users.delete(u));
  return Array.from(users.values());
}

export class ChangeAccessSettingsClient extends AIFunctionsProvider {
  protected readonly config: ConfigType;
  protected readonly details: string;

  constructor() {
    super();
    this.config = readConfig();
    this.details = details;
  }

  @aiFunction({
    name: "change_access_settings",
    description,
    inputSchema: z.object({
      addAdmin: z
        .array(z.string())
        .optional()
        .describe(
          "Admin Usernames to add to adminUsers, use only when explicitly specified `admin`",
        ),
      removeAdmin: z
        .array(z.string())
        .optional()
        .describe(
          "Admin Usernames to remove from adminUsers, use only when explicitly specified `admin`",
        ),
      addPrivate: z.array(z.string()).optional().describe("User Usernames to add to privateUsers"),
      removePrivate: z
        .array(z.string())
        .optional()
        .describe("User Usernames to remove from privateUsers"),
    }),
  })
  async change_access_settings(options: ToolArgsType) {
    const config = readConfig();
    config.adminUsers = updateList(config.adminUsers, options.addAdmin, options.removeAdmin);
    config.privateUsers = updateList(
      config.privateUsers,
      options.addPrivate,
      options.removePrivate,
    );

    writeConfig("config.yml", config);

    return { content: "Access settings updated successfully" } as ToolResponse;
  }

  options_string(str: string) {
    const opts = JSON.parse(str) as ToolArgsType;
    if (!opts) return str;
    const parts: string[] = [];
    if (opts.addAdmin?.length) parts.push(`addAdmin: ${opts.addAdmin.join(", ")}`);
    if (opts.removeAdmin?.length) parts.push(`removeAdmin: ${opts.removeAdmin.join(", ")}`);
    if (opts.addPrivate?.length) parts.push(`addPrivate: ${opts.addPrivate.join(", ")}`);
    if (opts.removePrivate?.length) parts.push(`removePrivate: ${opts.removePrivate.join(", ")}`);
    if (!parts.length) return str;
    return `**Change access:** \`${parts.join("; ")}\``;
  }
}

export function call() {
  return new ChangeAccessSettingsClient();
}
