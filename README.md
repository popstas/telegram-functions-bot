Telegram bot with functions tools.

[![Coverage Status](https://coveralls.io/repos/github/popstas/telegram-functions-bot/badge.svg?branch=master)](https://coveralls.io/github/popstas/telegram-functions-bot?branch=master)

[CHANGELOG.md](CHANGELOG.md)

## Features

- In comparison with [popstas/telegram-chatgpt-bot](https://github.com/popstas/telegram-chatgpt-bot)
- Single answer to several forwarded messages to bot
- Bot can use tools to get answer
- Better fallback answer when telegram markdown is wrong
- Agent-like pipelines: bot can use several tools to get answer
- MCP support: use external tools and services to get answer (global and per-chat)
- Langfuse support: track chat history and tool usage
- Use agents as tools
- Agents can be triggered by name via HTTP or MQTT
- Incoming audio transcription using Whisper service
- Prompt placeholders: `{url:...}` and `{tool:...}` for dynamic content
- Photo messages and image documents are processed with OCR to extract text
- Dedicated log files for HTTP and MQTT activity
- Desktop launcher with tray controls and live log viewer ([docs/desktop-launcher.md](docs/desktop-launcher.md))
- Docker healthcheck endpoint for container monitoring
- GET `/agent/:agent` returns agent status
- Per-chat `http_token` overrides the global HTTP token
- Mark known users in history using `markOurUsers`
- Automatic history cleanup with `forgetTimeout`
- Abort previous answer if user sends a new message
- Optional delay between split messages
- Vector memory with `memory_search` and `memory_delete` tools (confirmation required for delete, optional automatic search)
- Dynamic reply buttons returned from LLM responses (enable with `chatParams.responseButtons`)
- Treat Telegram reactions as short messages (toggle with `chatParams.answerReactions`)
- Enforce structured outputs by setting `response_format` in chat configuration
- Inline mode: invoke the bot from any chat with `@bot_name query` (enable with global `inlineMode`)
- Secretary mode: debounce and batch rapid messages into one reply (enable with `chatParams.secretary`)
- Guest mode: answer when mentioned in a reply to another user, with reply context (enable with global `guestMode`)
- Reply-to-message context is always added to history when the bot is mentioned (not gated on guest mode)
- Skills: Claude-Code-style `SKILL.md` directories exposed as runnable `skill_<name>` tools, attachable per chat with `/add_skill`
- Streaming: stream partial answers as an ephemeral Telegram rich-message draft via `sendRichMessageDraft` (enable with `chatParams.streaming`)

## Desktop launcher

The project ships with a lightweight Electron wrapper so you can monitor the bot from the system tray on macOS, Windows, or Linux.

- **Start the desktop shell:** `npm run desktop`. The command launches Electron with the existing Node runtime so the same configuration is reused.
- **Tray controls:** start or stop the bot, show or hide the window, and open the local `data/` directory where log files live.
- **Live log viewer:** the window streams new entries from the running bot in real time, mirroring what hits `data/messages.log`
  without replaying historical lines. You can pause the stream, clear the list, switch between message and **Desktop** channels,
  and toggle automatic scrolling.
- **Desktop log file:** Electron lifecycle activity is also persisted to `data/electron.log` so you can review startup issues even
  if the renderer fails to load.
- **Graceful shutdown:** quitting the app stops running bots and MQTT connections before exiting.

For distribution, run `npm run build:dist` to bundle the Electron entry points and generate a Windows `.exe` installer in the
`dist/` directory. If you only need the JavaScript bundles (for custom packaging workflows), use `npm run build:electron`.

### Native modules (better-sqlite3)

Vector memory features rely on the native `better-sqlite3` bindings. The CLI entry point bundles a binary compatible with your local Node.js runtime, but Electron ships with its own Node version. To avoid repeated `ERR_DLOPEN_FAILED` traces the desktop launcher skips loading `better-sqlite3` until you explicitly opt back in. When you are ready to enable vector memory inside Electron:

1. Rebuild the module for Electron:
   ```bash
   npx electron-rebuild --only better-sqlite3
   ```
2. Launch the desktop shell with the opt-in flag so the runtime will load the rebuilt binding:
   ```bash
   BETTER_SQLITE3_ALLOW_ELECTRON=1 npm run desktop
   ```

Until the rebuild succeeds (or the opt-in flag is omitted) the bot continues to run, vector memory tools stay disabled, and a warning is logged to both the desktop console and `data/electron.log`.

## Pipeline

- Receive question
- Use tool to get answer, send tool usage to user
- Read tool answer, answer user

## Tools

- `brainstorm` - Useful tool for brainstorming and planning task
- `change_chat_settings` - Change chat settings in config.yml
- `change_access_settings` - Add/remove users to admin and private user lists in config.yml
- `get_next_offday` - count 4-days cycle: day, night, sleep, offday
- `forget` - Forget chat history
- `javascript_interpreter` - exec JavaScript code
- `obsidian_read` - return the contents of an Obsidian file specified by `file_path`, list of files pass to the prompt
- `obsidian_write` - append text to a markdown file specified by `out_file`
- `powershell` - exec PowerShell command, single server from config
- `read_google_sheet` - read Google Sheet
- `read_knowledge_google_sheet` - questions and answers from Google Sheet
- `read_knowledge_json` - questions and answers from json file/url
- `memory_search` - search messages saved with vector memory
- `memory_add` - add/store text into vector memory
- `memory_delete` - delete messages from vector memory after confirmation
- `ssh_command` - exec ssh shell command, single server from config
- `web_search_preview` - use OpenAI internal web search tool (only for Responses API)
- `image_generation` - generate images using OpenAI image model (only for Responses API)
- ... and thousands of tools from MCP

## Skills

Skills are Claude-Code-style command bundles. Each skill is a folder containing a `SKILL.md`
descriptor and an optional `references/` subdirectory of scripts. The bot scans the skills
directory at startup and exposes every valid skill as a runnable tool named `skill_<name>`. When
the model invokes that tool it passes a `command` string, which is executed with the working
directory set to the skill folder so `references/*` scripts are reachable.

### Layout

```
skills/
  greet/
    SKILL.md
    references/
      hello.py
```

`SKILL.md` has YAML frontmatter (`name`, `description`) followed by usage instructions for the
model. The body is included in the tool description so the model knows which `references/*`
scripts exist and how to call them:

```markdown
---
name: greet
description: Greet a person by name
---

Run `python references/hello.py <name>` to print a greeting.
```

- The tool name is `skill_<name>`, with `name` sanitized to the `[a-z0-9_]` charset
  (e.g. a skill named `Greet Person` becomes `skill_greet_person`).
- The command runs via `child_process.exec` with `cwd` = the skill directory, a 60s timeout, and
  a capped output (stdout/stderr returned as a fenced code block; non-zero exits report
  `Exit code: N`). Commands run on the host with the bot user's privileges. A skill only runs in a
  chat that lists it in `tools[]`, and only admins can attach it (via `/add_skill` or by editing
  config) — the same trust model as the `powershell`/`ssh_command` tools.
- The skills directory defaults to `data/skills` and is configurable with the top-level `skillsDir`
  config option. A missing directory, a missing `SKILL.md`, or malformed frontmatter is skipped
  with a warning and never breaks startup.

### Attaching a skill to a chat (`/add_skill`)

Skills, like other tools, only run in a chat that lists them in its `tools[]`. Admins can attach a
discovered skill from Telegram with the admin-only `/add_skill` command (mirroring `/add_tool`):
it lists discovered skills as inline buttons, and tapping one adds `skill_<name>` to the chat's
`tools[]` and persists the config. Adding a skill that is already attached is a no-op, and if no
skills are discovered the command replies with a helpful message.

## Config

Empty `config.yml` should be generated. Fill it with your data:

- agent_name (optional, autogenerated from bot_name or chat name)
- bot_name (deprecated)
- auth.token
- auth.chatgpt_api_key
- auth.proxy_url (optional) – HTTP/HTTPS proxy for OpenAI and Telegram Bot API requests
- stt.whisperBaseUrl
- http.http_token (per-chat tokens use chat.http_token)
- useChatsDir (optional, default `false`) – when enabled, chat configs are loaded from separate files
  inside `chatsDir` instead of the `chats` section of `config.yml`.
- chatsDir (optional, default `data/chats`) – directory where per-chat YAML files are stored when
  `useChatsDir` is turned on. Private chats are saved as `private_<username>.yml`.

When `useChatsDir` is enabled, the bot watches both `config.yml` and each chat file for changes and
automatically reloads updated settings. New chat files placed in the directory are also watched
automatically. Configuration files are written only when their content changes to avoid unnecessary
reloads.

You can convert your configuration between a single `config.yml` and per-chat files:

```bash
npm run config:convert split   # save chats to data/chats and enable useChatsDir
npm run config:convert merge   # read chats from data/chats and merge into config.yml
```

### Multiple Bots / Secondary bot_token

You can run multiple Telegram bots from a single instance using the `bot_token` field in each chat config.

#### Use cases

- Run several bots with different tokens from the same codebase (e.g., main bot and test bot, or bots for different groups).
- Per-chat bot tokens: assign a unique bot token to a specific chat, while others use the global token.

#### How it works

- The bot will launch an instance for every unique `bot_token` found in `config.chats` and for the global `auth.bot_token`.
- If a chat does not specify its own `bot_token`, it will use the global `auth.bot_token`.
- Only one instance per unique token is launched (deduplicated automatically).

#### Example config

```yaml
auth:
  bot_token: "123456:main-token"
  chatgpt_api_key: "sk-..."
chats:
  - name: "Main Chat"
    id: 123456789
    # uses global auth.bot_token
  - name: "Secondary Bot Chat"
    id: 987654321
    bot_token: "987654:secondary-token"
    agent_name: "secondary_bot"
```

#### Notes

- If you launch two bots with the same token, Telegram will throw a 409 Conflict error. The bot automatically avoids this by deduplication.
- You must set `agent_name` (autogenerated if missing). `bot_name` is deprecated.
- You can set `privateUsers` in a chat config for extended access control.
- Entries of `adminUsers` / `privateUsers` are usernames (without `@`) or numeric Telegram user ids. An id keeps working after the user changes their username.

## Prompt placeholders

Prompt placeholders allow you to include dynamic content in your prompts by fetching data from external sources or executing tools.

### {url:...}

Fetches content from a URL and inserts it into the prompt.

- **Syntax**: `{url:https://example.com}`
- **Caching**: Results are cached for 1 hour (3600 seconds) by default, change with `placeholderCacheTime`
- **Example**: `Check this article: {url:https://example.com/latest-news}`

```yaml
# Example usage in a prompt
systemMessage: |
  Here's the latest news:
  {url:https://example.com/breaking-news}

  Summarize the key points above
chatParams:
  placeholderCacheTime: 60
```

### {tool:...}

Executes a tool and inserts its output into the prompt.

- **Syntax**: `{tool:toolName(arguments)}`
  - Arguments can be a JSON object or a string
  - If no arguments, use empty parentheses: `{tool:getTime()}`
- **Caching**: Results are not cached by default (set `placeholderCacheTime` to enable)
- **Example**: `Current weather: {tool:getWeather({"city": "New York"})}`

```yaml
# Example usage in a prompt
systemMessage: |
  Current weather:
  {tool:getWeather({"city": "London"})}

  Based on this weather, what should I wear today?
```

## Use Responses API

Responses API is a new feature of OpenAI that allows you to use tools and web search to get answers to user questions.

To use it, set `useResponsesApi` to `true` in the chat config.

You can tune reasoning effort and verbosity for the Responses API via the optional `responsesParams` section of the chat
configuration. Set `responsesParams.reasoning.effort` to control the model's planning depth and `responsesParams.text.verbosity`
to control how long the final answer should be:

```yaml
responsesParams:
  reasoning:
    effort: minimal # or low | medium | high
  text:
    verbosity: low # or medium | high
```

These values are passed to `client.responses.create` calls so you can balance speed, reasoning depth and verbosity depending on
the chat requirements.

Work only with OpenAI models.

When enabled, the bot can use the `web_search_preview` tool to get web search results.
It can also generate images using the `image_generation` tool.

## Streaming API responses

Learn how to stream model responses from the OpenAI API using server-sent events.

By default, when you make a request to the OpenAI API, we generate the model's entire output before sending it back in a single HTTP response. When generating long outputs, waiting for a response can take time. Streaming responses lets you start printing or processing the beginning of the model's output while it continues generating the full response.

### Enable streaming

To start streaming responses, set `stream=True` in your request to the Responses endpoint:

```javascript
import { OpenAI } from "openai";
const client = new OpenAI();

const stream = await client.responses.create({
  model: "gpt-5",
  input: [
    {
      role: "user",
      content: "Say 'double bubble bath' ten times fast.",
    },
  ],
  stream: true,
});

for await (const event of stream) {
  console.log(event);
}
```

The Responses API uses semantic events for streaming. Each event is typed with a predefined schema, so you can listen for events you care about.

For a full list of event types, see the [API reference for streaming](/docs/api-reference/responses-streaming). Here are a few examples:

```python
type StreamingEvent =
| ResponseCreatedEvent
| ResponseInProgressEvent
| ResponseFailedEvent
| ResponseCompletedEvent
| ResponseOutputItemAdded
| ResponseOutputItemDone
| ResponseContentPartAdded
| ResponseContentPartDone
| ResponseOutputTextDelta
| ResponseOutputTextAnnotationAdded
| ResponseTextDone
| ResponseRefusalDelta
| ResponseRefusalDone
| ResponseFunctionCallArgumentsDelta
| ResponseFunctionCallArgumentsDone
| ResponseFileSearchCallInProgress
| ResponseFileSearchCallSearching
| ResponseFileSearchCallCompleted
| ResponseCodeInterpreterInProgress
| ResponseCodeInterpreterCallCodeDelta
| ResponseCodeInterpreterCallCodeDone
| ResponseCodeInterpreterCallIntepreting
| ResponseCodeInterpreterCallCompleted
| Error
```

### Read the responses

If you're using our SDK, every event is a typed instance. You can also identity individual events using the `type` property of the event.

Some key lifecycle events are emitted only once, while others are emitted multiple times as the response is generated. Common events to listen for when streaming text are:

```text
- `response.created`
- `response.output_text.delta`
- `response.completed`
- `error`
```

For a full list of events you can listen for, see the [API reference for streaming](/docs/api-reference/responses-streaming).

### Advanced use cases

For more advanced use cases, like streaming tool calls, check out the following dedicated guides:

- [Streaming function calls](/docs/guides/function-calling#streaming)
- [Streaming structured output](/docs/guides/structured-outputs#streaming)

### Moderation risk

Note that streaming the model's output in a production application makes it more difficult to moderate the content of the completions, as partial completions may be more difficult to evaluate. This may have implications for approved usage.

## Use agents as tools

You can use one bot as a tool (agent) inside another bot. This allows you to compose complex workflows, delegate tasks, or chain multiple bots together.

### How it works

- In your chat config, add a tool entry with `agent_name`, `name`, and `description`.
- The main bot will expose this agent as a tool function. When called, it will internally send the request to the specified bot, as if a user messaged it.
- The agent bot processes the request and returns the result to the main bot, which includes it in the final answer.

### Example config

```yaml
chats:
  - name: Main Bot
    id: 10001
    tools:
      - agent_name: tool_bot
        name: add_task
        description: "Adds a task to the task list."
  - name: Bot as tool
    id: 10002
    agent_name: tool_bot
    bot_token: "987654:tool-token"
    systemMessage: "You accept a task text and return a structured task."
```

### Example usage

- The main bot exposes the `add_task` tool.
- When the tool is called (e.g., by function-calling or via a button), the main bot sends the input text to `tool_bot`.
- The result (e.g., task created or error) is sent back and included in the main bot’s response.

### Notes

- The agent bot must be configured in `config.yml` with a unique `agent_name`.
- The tool interface expects an `input` argument (the text to send to the agent).
- You can chain multiple agents and tools for advanced workflows.

## Trigger agents by name

You can run any configured agent outside Telegram.

### CLI

CLI isn't working at this time, use scripts that calling curl.

```
npm run agent <agent_name> "your text"
```

### HTTP endpoint

POST `/agent/:agentName` with JSON `{ "text": "hi", "webhook": "<url>" }`.
Use header `Authorization: Bearer <http_token>`.

GET `/agent/:agentName` returns current agent status.

You can set `http_token` per chat in `config.yml`; it overrides the global token.

Agents reached over HTTP (`/agent/:agentName`, `/agent/:agentName/tool/:toolName`) and over the
CLI inherit `completionParams` and `chatParams` from the chat named `default`, key by key, the
same way a Telegram chat does — an agent that declares no model runs the default chat's model,
not a hardcoded one. Only those two blocks are inherited: `tools` and everything else stay
exactly as the agent declares them.

When neither the agent nor the `default` chat sets a model, the fallback is `gpt-5.6-luna`.
That model rejects function tools with reasoning on `/v1/chat/completions`, so the bot handles it
automatically: a luna request with function tools goes through the Responses API when the chat
does not set `chatParams.useResponsesApi`. When the request stays on chat completions (the chat
sets `useResponsesApi: false`, or the turn contains an image) it is sent with
`reasoning_effort: "none"` instead.

### HTTP tool call

POST `/agent/:agentName/tool/:toolName` with JSON `{ "args": { ... } }`.
Authorization is the same as for `/agent`.

### MQTT

Publish text to `<base><agent_name>`.
Progress messages go to `<base><agent_name>_progress` and the final answer to `<base><agent_name>_answer`.

## ollama models

Add to config.yml local model, use ollama url and model name, then define `local_model` in the chat settings:

```
local_models:
  - name: qwen3:4b
    model: qwen3:4b
    url: http://192.168.1.1:11434
chats:
  - id: 123
    name: Chat with qwen
    local_model: qwen3:4b
```

`/info` should return actual using model.

## MCP Integration

MCP (Model Context Protocol) provides external tools and services to the bot. MCP servers are defined in the `config.mcpServers` file, which lists available MCP endpoints used by all chats.

### config.mcpServers Format

- The format of `config.mcpServers` matches the structure used in Claude Desktop.
- It is a list of MCP server configurations, each specifying the server address and connection details.
- For streamable HTTP MCP servers, use the `url` property (e.g. `url: "http://localhost:8000/mcp"`). The `serverUrl` property is deprecated in favor of `url`.
- For HTTP MCP servers with a static token, add `headers` (e.g. `headers: { Authorization: "Bearer <token>" }`). They are sent with every request to `url`.
- Example:
  ```yaml
  {
  "mcpServers": {
    "memory": {
      "command": "npx",
      "args": [
        "-y",
        "@modelcontextprotocol/server-memory"
      ]
    }
  }
  ```

### Global MCP Servers

- All MCP servers listed in `config.mcpServers` are shared between all chats.
- Each chat selects which global MCP tools to use via its `tools` list.

### Per-Chat MCP Servers

You can configure MCP servers at the chat level using `mcpServers` inside a chat config. Per-chat MCP servers are isolated to their chat and invisible to other chats.

```yaml
chats:
  - name: "My Chat"
    id: 123456789
    mcpServers:
      local-fetch:
        command: "uvx"
        args: ["mcp-server-fetch"]
      remote-api:
        url: "https://example.com/mcp"
        auth:
          callbackUrl: "https://bot.example.com/mcp-auth/callback"
    tools:
      - javascript_interpreter
```

Key behaviors:

- **Auto-included**: per-chat MCP tools are automatically available in their chat without listing them in `tools[]`.
- **Lazy initialization**: MCP connections are established on the first message in the chat, not at startup.
- **Override global tools**: if a per-chat MCP tool has the same name as a global MCP tool, the per-chat version replaces the global one for that chat.
- **Config change detection**: if `mcpServers` config changes, old connections are closed and new ones are created automatically.
- **OAuth support**: when a per-chat MCP server requires OAuth, the authorization URL is sent directly to the Telegram chat.

## Evaluators

Evaluators are special agents that assess the quality and completeness of the bot's responses. They help ensure that the bot provides useful and complete answers to user queries.

### How Evaluators Work

1. After generating a response, the bot can optionally send both the original user request and the generated response to an evaluator.
2. The evaluator rates the response on a scale from 0 to 5 based on completeness and usefulness.
3. The evaluator provides a justification for the score and determines if the response is considered complete.
4. If the response is incomplete (score < 4), the evaluator can suggest improvements or additional information to include.

### Evaluator Response Format

Evaluators return a JSON object with the following structure:

```json
{
  "score": 4,
  "justification": "The response addresses the main points but could provide more specific examples.",
  "is_complete": true
}
```

### Configuring Evaluators

To enable evaluators for a chat, add an `evaluators` array to your chat settings. Each evaluator is configured with the following properties:

```yaml
chats:
  - name: "Chat with Evaluators"
    id: 123456789
    evaluators:
      - agent_name: "url-checker" # Name of the agent to use for evaluation
        threshold: 4 # Optional: minimum score to consider the response complete (default: 4)
        maxIterations: 3 # Optional: maximum number of evaluation iterations (default: 3)
  - name: "URL evaluator agent"
    agent_name: "url-checker"
    systemMessage: "Check for url in answer."
    completionParams:
      model: "gpt-5-nano"
```

### How Evaluators Are Used

- The `agent_name` specifies which agent to use for the evaluation. This agent should be defined in your configuration.
- The `threshold` (default: 4) sets the minimum score required for a response to be considered complete.
- The `maxIterations` (default: 3) limits how many times the evaluator will attempt to improve a response.

### Disabling Evaluators

To disable evaluators for a specific chat, simply omit the `evaluators` array from the chat configuration.

### Chat Configuration (`tools`)

- Each chat's configuration should specify a `tools` list.
- The `tools` list should include the names of tools (from MCP) that are available to that chat.

Other useful chat parameters include:

- `markOurUsers` – suffix to append to known users in history
- `forgetTimeout` – auto-forget history after N seconds
- `historyLimit` – maximum number of recent messages to keep in history (default: 20)
- Example chat config snippet:
  ```yaml
  - name: Memory MCP agent
    id: -123123
    tools:
      - create_entities
      - create_relations
      - add_observations
      - delete_entities
      - delete_observations
      - delete_relations
      - read_graph
      - search_nodes
  - open_nodes
  ```

## Vector memory

Enable semantic memory with `chatParams.vector_memory`. Messages starting with `запомни` (any punctuation immediately after the keyword is ignored) are embedded and stored in a SQLite database using `sqlite-vec`. Use the `memory_add` tool to store entries programmatically, `memory_search` to find related snippets, or `memory_delete` to remove them after a preview and confirmation. Set `toolParams.vector_memory.alwaysSearch` to automatically search memory before answering. Adjust `toolParams.vector_memory.deleteMaxDistance` (default `1.1`) to limit how far results can be for deletions.

To prevent duplicates, each new entry is compared against existing memories; if the text is already present or the closest embedding is nearly identical, the save is skipped.

```yaml
chatParams:
  vector_memory: true
toolParams:
  vector_memory:
    dbPath: data/memory/default.sqlite
    dimension: 1536
    alwaysSearch: false
    deleteMaxDistance: 1.1
```

By default, databases are stored under `data/memory/`:

- private chats: `data/memory/private/{username}.sqlite`
- chats for specific bots: `data/memory/bots/{bot_name}.sqlite`
- group chats: `data/memory/groups/{chat_name_or_id_safe}.sqlite`

- The available tool names are fetched from the MCP servers listed in `config.mcpServers`.

Refer to the MCP and Claude Desktop documentation for further details on server configuration and tool discovery.

## Dynamic buttons

Enable the bot to return temporary reply buttons from the model's response. When `chatParams.responseButtons` is `true`, the model must return JSON with `message` and `buttons` fields (use an empty array if no buttons), which are shown to the user as a keyboard.

This feature works both with the OpenAI Responses API and with streaming mode; the JSON envelope is hidden from users.

```yaml
chatParams:
  responseButtons: true
```

Each button should contain `name` and `prompt`. When a user clicks a button, its `prompt` is sent as their next message.

To generate buttons automatically from the assistant's reply, enable `chatParams.responseButtonsAgent`. The bot will run the built-in `buttons` agent (defined in `internal-agents/buttons.yml`) with the final answer text and use the returned button list as the response keyboard. By default (`chatParams.responseButtonsMessage: true`), the bot sends a separate message with a Markdown list (`- button: prompt`) and attaches the buttons there, so the original answer formatting stays intact.

```yaml
chatParams:
  responseButtonsAgent: true
  responseButtonsMessage: true
```

## Telegram reactions

Reactions are treated as short messages that carry the reaction icon (custom emoji IDs are shown as `:id:`), so quick emoji fe
edback can steer the assistant without typing.

Disable reaction handling per chat when you don't want emoji inputs to start a new answer:

```yaml
chatParams:
  answerReactions: false
```

## Inline mode

Inline mode lets users invoke the bot from any chat by typing `@your_bot_name your query`.
Configured buttons appear as inline results; selecting one runs that button's prompt against
the typed query and posts the LLM answer in place.

Enable inline queries for your bot in [BotFather](https://core.telegram.org/bots/features) first
(`/setinline`). The answer is computed when a result is chosen, so you must also set inline
feedback in BotFather (`/setinlinefeedback`) to **100%** — otherwise Telegram delivers the
`chosen_inline_result` update for only that fraction of selections (or never, at 0%), and the
picked result silently keeps showing the `⏳` placeholder. Then add a global `inlineMode` block to
`config.yml`:

```yaml
inlineMode:
  buttons:
    - name: Ask
      prompt: You are a helpful assistant. Answer the question.
    - name: Summarize
      prompt: Summarize the following text concisely.
  live_answer: false # optional, off by default
  debounce_ms: 1000 # debounce window for live answers
```

- A default `Ask` button is always added when not present; its prompt defaults to the
  `default` chat's `systemMessage`.
- When `live_answer` is enabled, the bot additionally computes a debounced answer for the
  typed query in the background. Because the computation is asynchronous, the extra "Live answer"
  result appears once it finishes — i.e. on a subsequent refresh of the same query, not on the
  first request.
- The inline handlers log each step to `data/messages.log`. If a picked result yields no answer,
  check the log: an `inline query: ...` line with no following `inline chosen result: ...` line
  means the `chosen_inline_result` update never arrived (inline feedback is not at 100%); a
  `no inline_message_id` warning points at the same cause.

## Relay mode

Relay mode turns a chat into a one-way mailbox: every incoming message is copied to the
configured targets as-is and never reaches the LLM. Built for collecting daily voice
"commits" from managers — each person writes the bot in a private chat, so nobody sees
anyone else's messages, and everything lands in one group.

Enable it via `chatParams.relay`:

```yaml
chats:
  - name: default
    chatParams:
      relay:
        send_to: [-1001234567890]
        reply: "Принял"
```

| Field     | Required | Meaning                                                                                                            |
| --------- | -------- | ------------------------------------------------------------------------------------------------------------------ |
| `send_to` | yes      | Where to copy. A chat id, a numeric string, or the `name`/`username` of a chat from `config.chats`.                |
| `types`   | no       | Limit to these message types. Omitted = relay everything.                                                          |
| `header`  | no       | Text sent before each copied message. Default `{name} (@{username}), {date} {time}`. Empty string sends no header. |
| `reply`   | no       | Confirmation sent back to the author. Omitted = stay silent.                                                       |

Header placeholders: `{name}`, `{username}`, `{date}`, `{time}`. When the author has no
username the template's empty `(@)` is dropped. `{name}` is always the person who wrote
the bot, so a manager forwarding a client's message is still credited by name.

Known `types` values: `text`, `voice`, `audio`, `photo`, `video`, `video_note`,
`document`, `sticker`, `animation`, `location`, `contact`, `poll`, and `other` for
anything else. Relay a voice-only mailbox with `types: [voice]`.

Notes:

- Access uses the normal whitelist: the global `privateUsers` / `adminUsers`, or a
  per-chat `privateUsers`. Someone outside it never reaches the relay.
- Messages are sent with `copyMessage`, so the group sees the content without a
  "forwarded from" link back to the author's account.
- A target equal to the source chat is dropped, so a config matched by the group it posts
  into cannot relay its own copies in a loop. If that leaves no targets, the message falls
  through to the normal handlers.
- An album (`media_group_id`) gets one header, then every part is copied under it.
- Commands registered before the relay middleware (`/help` and friends) still work.
- If every target fails or cannot be resolved, the author is told the message did not go
  through instead of getting a silent success.

## Secretary mode

Secretary mode debounces answers per chat: after the first incoming message the bot waits
`firstAnswerDelay` seconds, batching any rapid follow-ups into the thread history, then answers
once. This is useful for chats where users send several short messages in a row and you want a
single consolidated reply.

Enable it via `chatParams.secretary`:

```yaml
chatParams:
  secretary:
    firstAnswerDelay: 15 # seconds to wait after the first message before answering
    sessionDurationSeconds: 600 # inactivity window (s) that keeps a session alive; default 600
    markAsReaded: false # mark the answered message as read after replying (Telegram Business chats only)
    prompt: "You are a secretary, answer once after collecting the user's messages." # optional system message override
```

- The delay applies only to the **first message of a session**: that message starts the timer,
  rapid follow-ups within the window are batched into history, and the bot answers once when the
  timer expires using the latest message context.
- While a session is **active**, follow-up messages are answered **immediately** (no delay). A
  session stays alive as long as messages keep arriving and expires after
  `sessionDurationSeconds` of inactivity (sliding window, default 600); the next message after a
  quiet gap starts a new session and is debounced again.
- When `prompt` is set, it overrides the system message for that answer (via
  `thread.nextSystemMessage`), for both the opening and in-session answers.
- `usernames` adds per-customer prompts. When the customer's username matches an entry
  (case-insensitive, no `@`), its `prompt` is **appended** to `secretary.prompt`, or
  **replaces** it when `override: true`. Non-matching customers get the base prompt:

  ```yaml
  chatParams:
    secretary:
      prompt: "You are a secretary, answer once after collecting the user's messages."
      usernames:
        - username: vip_client
          prompt: "Be extra concise and proactive."
          override: false # append to secretary.prompt (default)
        - username: boss
          prompt: "Reply only: 'forwarded to Stas'."
          override: true # replace secretary.prompt entirely
  ```

- **Manual takeover (Telegram Business):** if the connection owner replies to a customer
  manually, the bot pauses auto-answers in that chat for the rest of the session and resumes
  in the next session (after `sessionDurationSeconds` of inactivity). The bot's own sent
  messages are ignored for this detection (via `sender_business_bot`), so its replies never
  count as a takeover. This is detectable only for Business chats.
- **Mark as read (Telegram Business):** set `markAsReaded: true` to mark the customer's
  message as read once the bot answers (via the `readBusinessMessage` Bot API method). This
  works only in Business chats — the Bot API has no mark-as-read for regular chats, so the
  option is a no-op elsewhere.
- Set `firstAnswerDelay` to `0` (or omit `secretary`) to answer immediately as usual.

### Telegram Business ("Chat automation")

Secretary mode also works when the bot is connected to a **Telegram Business** account via
**Settings → Business → Chat automation** (the account owner picks which chats the bot manages
under "included chats"). In that mode Telegram delivers customers' messages to the bot as
`business_message` updates (not regular `message` updates), and replies must be tagged with the
connection id so they are sent as the business account.

The bot handles this automatically:

- It subscribes to `business_connection` and `business_message` updates.
- For each business message it resolves the **connection owner** (from the `business_connection`
  update, or lazily via `getBusinessConnection`) and applies the chat config whose `username`
  matches that owner — e.g. a config with `username: popstas` and `chatParams.secretary` handles
  business messages for the popstas Business account.
- The answer is sent into the customer's chat as the business account (`business_connection_id`
  is threaded to `sendMessage`). The per-chat secretary debounce applies per customer chat.

Set up: enable Business → Chat automation for your account, connect the bot, grant it permission
to reply, and add a chat config with `username: <owner>` plus the desired `chatParams.secretary`.

Current limitations: text messages only (business voice/photo/documents are ignored); streaming
is disabled for business turns (a single consolidated reply is sent); button/form replies are not
tagged with `business_connection_id`.

## Guest mode

Guest mode lets the bot respond when it is explicitly mentioned (by `@bot_name` or the chat
`prefix`) in a **reply to another user's message** in a group chat. The replied-to message is
added to the thread history alongside the user's message so the model keeps the conversational
context, and the configured `prompt` is applied as the system instruction for that turn.

Enable it via the global `guestMode` block in `config.yml`:

```yaml
guestMode:
  prompt: "You are answering in a group chat. The user replied to another person's message, which is included for context."
```

- Guest mode only triggers on replies to other (non-bot) users when the bot is explicitly
  mentioned; replies to the bot itself and ordinary messages are unaffected.
- The replied-to message text is inserted into history as a user message before the user's own
  message.
- Omit the `guestMode` block to disable the feature.

### Reply context in history (always on)

Independent of guest mode, whenever the bot is mentioned in a **reply to another user's message**
(in private chats and groups alike), the replied-to message is added to the thread history so the
model keeps the conversational context. This used to require an enabled `guestMode.prompt`; it now
always happens when the bot is mentioned. The `guestMode` block still controls the guest-mode
_system prompt_, but no longer gates reply-context inclusion. Replies to the bot's own prior
message (already in history) and to one's own message are skipped to avoid duplication.

## Message formatting

Final answers are sent as Telegram **rich messages** via the Bot API 10.1 `sendRichMessage`
method: raw markdown goes in, and Telegram renders headings, code blocks, tables, and other
markdown natively — the message is sent in one piece, with no 4096-character splitting.

- A tool/answer response can opt out with `plainText: true` in its extra message params, which
  sends the text as-is with no `parse_mode` (useful for URLs containing `%` encoding). Plain-text
  sends always use the legacy path below; rich rendering is skipped for them.
- If `sendRichMessage` fails (unsupported Bot API version, malformed markdown, etc.), the bot logs
  a warning and falls back to the legacy send path: auto-detected `parse_mode` (`HTML` or
  `MarkdownV2`), markdown escaping via `telegramify-markdown`, and splitting into ≤4096-character
  chunks.

## Telegram streaming mode

Enable live streaming of the model's answer into Telegram with `chatParams.streaming: true`:

```yaml
chatParams:
  streaming: true
```

The bot streams the answer as a Telegram **rich-message draft** via the Bot API 10.1
`sendRichMessageDraft` method, updating it roughly every 2 seconds as new text arrives. The draft
is cleared once generation finishes and the final answer is sent through the normal send path.

`sendRichMessageDraft` requires a Telegram Bot API backend on **Bot API 10.1** or newer. The old
`streamMode` option (which selected between edit-in-place and draft streaming) has been removed —
edit-mode streaming no longer exists. Existing configs that still set `streamMode` will log a
`checkConfigSchema` unknown-field warning; this is expected and the field can be deleted. Streaming
is disabled for image answers and for turns that do not send a Telegram message (inline queries and
form-flow turns). Streaming status is shown in `/info` next to "Streaming".

## Default response format

Set `response_format` in a chat configuration to force the model to reply in a specific structure.

```yaml
response_format:
  type: json_object
```

You can also provide a JSON Schema:

```yaml
response_format:
  type: json_schema
  json_schema:
    name: response
    schema:
      type: object
      properties:
        message: { type: string }
      required: [message]
```

## Langfuse Setup

This bot supports [Langfuse](https://langfuse.com/) for tracing, analytics, and observability of chat and tool usage.

Add your Langfuse credentials to your config (e.g., `config.yml`):

```yaml
langfuse:
  secretKey: <your_secret_key>
  publicKey: <your_public_key>
  baseUrl: https://cloud.langfuse.com
```

## Running Tests

To run the tests, use the following command:

```bash
npm test
```

This will execute all unit and integration tests in the `tests` directory using the `jest` framework.

## Development

The project uses a TypeScript configuration optimized for fast type checking:

- **NodeNext modules** – `module` and `moduleResolution` are set to `NodeNext`.
  All relative imports therefore require explicit file extensions (e.g. `import { x } from "./file.ts"`).
- **allowImportingTsExtensions** – enables importing `.ts` files directly during development.
- **incremental** and **assumeChangesOnlyAffectDirectDependencies** – cache build info in
  `node_modules/.cache/tsconfig.tsbuildinfo` and speed up subsequent runs of `tsc --noEmit`.
- **skipLibCheck** – skips type checking of declaration files.

Run `npm run typecheck` to perform a fast type-only build using these settings.
Run `npm run typecheck:native` to experiment with the TypeScript Native preview (`tsgo`) compiler.

## Telegram utilities

### telegramConfirm

Helper to ask a user for confirmation with inline Yes/No buttons.

```ts
import { telegramConfirm } from "./telegram/confirm";

await telegramConfirm({
  chatId,
  msg: message,
  chatConfig,
  text: "Are you sure?",
  onConfirm: async () => {
    /* confirmed */
  },
  onCancel: async () => {
    /* canceled */
  },
});
```
