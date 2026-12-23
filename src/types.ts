import { Message } from "grammy/types";
import OpenAI from "openai";
import { GoogleAuth, OAuth2Client } from "google-auth-library";
import type { CredentialBody } from "google-auth-library";

export type ConfigType = {
  bot_name: string;
  auth: {
    bot_token: string;
    chatgpt_api_key: string;
    google_service_account?: CredentialBody;
    oauth_google?: {
      client_id: string;
      client_secret: string;
      redirect_uri: string;
    };
    proxy_url?: string;
  };
  adminUsers?: (string | number)[]; // usernames or numeric Telegram user ids
  privateUsers: (string | number)[];
  mcpServers?: Record<string, McpToolConfig>;
  local_models: {
    name: string;
    url: string;
    model: string;
  }[];
  http: HttpConfigType;
  mqtt?: MqttConfigType;
  stt?: {
    whisperBaseUrl?: string;
  };
  vision?: {
    model: string;
  };
  logLevel?: "debug" | "info" | "warn" | "error";
  langfuse?: {
    secretKey: string;
    publicKey: string;
    baseUrl: string;
  };
  useChatsDir?: boolean;
  chatsDir?: string;
  skillsDir?: string;
  inlineMode?: InlineModeConfigType;
  guestMode?: GuestModeConfigType;
  chats: ConfigChatType[];
};

export type InlineModeConfigType = {
  buttons?: { name: string; prompt: string }[];
  live_answer?: boolean;
  debounce_ms?: number;
};

// Guest mode configuration: process bot mentions in replies to other users
export type GuestModeConfigType = {
  prompt: string; // system instruction applied for guest-mode turns
};

export type ConfigChatType = {
  name: string;
  description?: string;
  bot_token?: string;
  bot_name?: string; // deprecated
  agent_name?: string;
  privateUsers?: (string | number)[];
  id?: number;
  ids?: number[];
  username?: string;
  prefix?: string;
  completionParams: CompletionParamsType;
  local_model?: string;
  response_format?: OpenAI.Chat.Completions.ChatCompletionCreateParams["response_format"];
  systemMessage?: string;
  buttons?: ConfigChatButtonType[];
  buttonsSync?: ButtonsSyncConfigType;
  buttonsSynced?: ConfigChatButtonType[];
  deeplinks?: { name: string }[];
  user_vars?: { username: string; vars: Record<string, string> }[];
  http_token?: string;
  tools?: (string | ToolBotType)[];
  mcpServers?: Record<string, McpToolConfig>;
  evaluators?: ChatEvaluatorType[];
  responsesParams?: ResponsesParamsType;
  chatParams: ChatParamsType;
  toolParams: ToolParamsType;
};

export type ResponsesReasoningEffort =
  | "minimal"
  | Exclude<OpenAI.ReasoningEffort, null | undefined>;

export type ResponsesVerbosity = "low" | "medium" | "high";

export type ResponsesParamsType = {
  reasoning?: {
    effort?: ResponsesReasoningEffort;
  };
  text?: {
    verbosity?: ResponsesVerbosity;
  };
};

export type ToolBotType = {
  agent_name?: string;
  bot_name?: string; // deprecated
  name: string;
  description?: string;
  tool_use_behavior?: "run_llm_again" | "stop_on_first_tool";
  prompt_append?: string;
};

export type ChatEvaluatorType = {
  agent_name: string;
  threshold?: number;
  maxIterations?: number;
};

// Form field types for structured data collection
export type FormFieldType = {
  type: "text" | "button";
  name: string;
  placeholder?: string;
  options?: { label: string }[];
};

// Form configuration
export type FormConfigType = {
  intro: string;
  end: string;
  message_template: string;
  send_to: (string | number)[];
  items: FormFieldType[];
};

// Relay configuration: forward every incoming message to other chats as-is
// Optional step after relaying: ask an external agent and send back a non-empty
// answer. An empty answer is a legitimate result and means stay silent.
export type RelayAnswerConfigType = {
  url: string;
  token: string;
  // Target chat id, or "author" to answer the author privately. A list sends the
  // same answer to every target: the author gets it in private and the group keeps
  // a copy for review.
  send_to: number | string | (number | string)[];
  timeout?: number; // seconds, defaults to 120
};

export type RelayConfigType = {
  send_to: (string | number)[]; // chat ids, or name/username of a chat from config.chats
  types?: RelayMessageType[]; // limit to these message types; omitted = relay everything
  header?: string; // template sent before the copied message, placeholders: {name} {username} {date} {time}
  reply?: string; // confirmation sent back to the author, omitted = stay silent
  answer?: RelayAnswerConfigType; // omitted = no agent step
};

export type RelayMessageType =
  | "text"
  | "voice"
  | "audio"
  | "photo"
  | "video"
  | "video_note"
  | "document"
  | "sticker"
  | "animation"
  | "location"
  | "contact"
  | "poll"
  | "other";

// Form state stored in thread
export type FormStateType = {
  active: boolean;
  formIndex: number;
  collectedData: Record<string, string>;
};

export type ChatParamsType = {
  confirmation?: boolean;
  deleteToolAnswers?: number;
  debug?: boolean; // TODO: impl
  memoryless?: boolean;
  forgetTimeout?: number; // in seconds
  historyLimit?: number;
  showToolMessages?: true | false | undefined | "headers";
  markOurUsers?: string;
  placeholderCacheTime?: number;
  useResponsesApi?: boolean;
  streaming?: boolean;
  answerReactions?: boolean;
  responseButtons?: boolean;
  responseButtonsAgent?: boolean;
  responseButtonsMessage?: boolean;
  vector_memory?: boolean;
  markReplyToMessage?: boolean;
  secretary?: SecretaryConfigType;
  form?: FormConfigType[];
  relay?: RelayConfigType;
};

// Secretary mode configuration (per-chat debounce)
export type SecretaryConfigType = {
  firstAnswerDelay: number; // seconds to wait after the first message before answering
  prompt?: string; // overrides the system message while in secretary mode
  sessionDurationSeconds?: number; // inactivity window (s) keeping a session alive; the delay applies only to the first message of a session. Default 600.
  markAsReaded?: boolean; // mark the answered message as read when the bot replies (Telegram Business chats only)
  usernames?: {
    username: string; // customer username to match (case-insensitive, no @)
    prompt: string; // per-user prompt
    override?: boolean; // true = replace secretary.prompt; false/omitted = append to it
  }[];
};

export type CompletionParamsType = {
  model: string;
  temperature?: number;
  top_p?: number;
  presence_penalty?: number;
  max_tokens?: number;
};

export type HttpConfigType = {
  port?: number;
  telegram_from_username?: string;
  http_token?: string;
  webhook?: string;
};

export type MqttConfigType = {
  host: string;
  port?: number;
  username?: string;
  password?: string;
  base: string;
};

export type ButtonsSyncConfigType = {
  sheetId: string;
  sheetName: string;
};

export type SshConfigType = {
  host: string;
  user: string;
  strictHostKeyChecking?: boolean;
};

export type ObsidianConfigType = {
  root_path: string;
  out_file: string;
};

export type ThreadStateType = {
  id: number;
  msgs: Message.TextMessage[];
  messages: OpenAI.ChatCompletionMessageParam[];
  completionParams?: CompletionParamsType;
  activeButton?: ConfigChatButtonType;
  nextSystemMessage?: string;
  authClient?: OAuth2Client | GoogleAuth;
  dynamicButtons?: ConfigChatButtonType[];
  formState?: FormStateType;
};

export type ConfigChatButtonType = {
  name: string;
  prompt: string;
  row?: number;
  waitMessage?: string;
};

export type SkillType = {
  name: string;
  description: string;
  instructions: string;
  dir: string;
};

export type ChatToolType = {
  name: string;
  module: {
    call: (chatConfig: ConfigChatType, thread: ThreadStateType) => ModuleType;
    defaultParams?: ToolParamsType;
    description?: string;
  };
};

export type ModuleType = {
  functions: {
    get: (name: string) => (args: string) => Promise<ToolResponse>;
    toolSpecs: OpenAI.ChatCompletionTool;
  };
  mcp?: boolean;
  agent?: boolean;
  options_string?: (args: string) => string;
  systemMessage?: () => string;
  prompt_append?: () => Promise<string | undefined>;
  thread?: ThreadStateType;
  configChat?: ConfigChatType;
};

export interface ToolResponse {
  content: string;
  buttons?: ConfigChatButtonType[];
}

export type BrainstormParamsType = {
  promptBefore?: string;
  promptAfter?: string;
};

export type VectorMemoryParamsType = {
  dbPath: string;
  dimension: number;
  alwaysSearch?: boolean;
  deleteMaxDistance?: number;
};

export type GptContextType = {
  thread: ThreadStateType;
  messages: OpenAI.ChatCompletionMessageParam[];
  systemMessage: string;
  chatTools: ChatToolType[];
  tools: OpenAI.ChatCompletionTool[] | undefined;
};

export type ToolParamsType = {
  brainstorm?: BrainstormParamsType;
  obsidian?: ObsidianConfigType;
  ssh_command?: SshConfigType;
  knowledge_google_sheet?: {
    sheetId: string;
    titleCol: string;
    textCol: string;
  };
  knowledge_json?: {
    jsonPath: string;
    jsonUrl: string;
    titleCol: string;
    textCol: string;
    cacheTime: number;
  };
  vector_memory?: VectorMemoryParamsType;
};

// MCP tool configuration
export interface McpToolConfig {
  command?: string;
  args?: string[];
  env?: Record<string, string>;
  /** Streamable HTTP endpoint for MCP server */
  url?: string;
  /** @deprecated Use `url` instead */
  serverUrl?: string;
  /** Static HTTP headers for `url`, e.g. `Authorization: Bearer <token>` */
  headers?: Record<string, string>;
  /** OAuth authentication config for HTTP MCP servers */
  auth?: {
    callbackUrl: string;
    storePath?: string;
  };
}
