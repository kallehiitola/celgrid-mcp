#!/usr/bin/env node
/**
 * Celgrid MCP for clients that only speak stdio (Node 18+, no dependencies).
 * Every message goes to the hosted server at https://celgrid.ai/mcp and its answer comes back unchanged, so the tools,
 * their options and their prices are always the live ones.
 *
 * CELGRID_API_KEY    your personal key from https://celgrid.ai/settings#api-keys (the guide and the library work without)
 * ANTHROPIC_API_KEY  optional, for generating on your own Anthropic account; sent only with the tools that draw with AI
 */
import readline from "node:readline";

const env = (...names) => names.map((name) => (process.env[name] || "").trim()).find(Boolean) || "";
const SERVER = (env("CELGRID_URL", "SPRITEFORGE_URL") || "https://celgrid.ai").replace(/\/+$/, "") + "/mcp";
const API_KEY = env("CELGRID_API_KEY");
const ANTHROPIC_KEY = env("ANTHROPIC_API_KEY", "CELGRID_BYOK_KEY");
const DRAWS_WITH_AI = new Set([
  "celgrid_generate", "celgrid_generate_level", "celgrid_turnaround", "celgrid_revise", "celgrid_propagate_edit",
]);

async function forward(message) {
  const headers = {
    Accept: "application/json, text/event-stream",
    "Content-Type": "application/json",
    "User-Agent": "celgrid-mcp/1.1.0",
  };
  if (API_KEY) headers["X-Celgrid-API-Key"] = API_KEY;
  if (ANTHROPIC_KEY && message.method === "tools/call" && DRAWS_WITH_AI.has(message.params?.name)) {
    headers["X-Anthropic-Key"] = ANTHROPIC_KEY;
  }
  const fail = (text) => ({ jsonrpc: "2.0", id: message.id, error: { code: -32000, message: text } });
  let response;
  try {
    response = await fetch(SERVER, { method: "POST", headers, body: JSON.stringify(message) });
  } catch (error) {
    return fail(`Could not reach ${SERVER}: ${error.cause?.message || error.message}`);
  }
  const text = await response.text();
  if (message.id === undefined) return null; // a notification has no answer
  let answer;
  try {
    answer = JSON.parse(text);
  } catch {
    return fail(`${SERVER} answered HTTP ${response.status} without a readable message. Try again in a minute.`);
  }
  if (answer.error?.code === -32001) answer.error.message += " Set the key as CELGRID_API_KEY in this server's environment.";
  return { ...answer, id: message.id };
}

readline.createInterface({ input: process.stdin, terminal: false }).on("line", async (line) => {
  if (!line.trim()) return;
  let message;
  try {
    message = JSON.parse(line);
  } catch {
    message = null;
  }
  const answer = message && typeof message === "object" && !Array.isArray(message)
    ? await forward(message)
    : { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Send one JSON-RPC message per line." } };
  if (answer) process.stdout.write(JSON.stringify(answer) + "\n");
});
