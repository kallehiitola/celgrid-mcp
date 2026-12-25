// node test_mcp_smoke.mjs         against a small stand-in server, no network
// node test_mcp_smoke.mjs live    also asks https://celgrid.ai/mcp, free tools only
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";

const bridge = fileURLToPath(new URL("./bin/celgrid-mcp.mjs", import.meta.url));

// Sends the messages at once and collects the answers by id. The bridge has to end by itself when its input ends.
function ask(env, messages) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [bridge], { env: { PATH: process.env.PATH, ...env }, stdio: ["pipe", "pipe", "inherit"] });
    let out = "";
    const timer = setTimeout(() => { child.kill(); reject(Error("The bridge did not finish in 60 s")); }, 60_000);
    child.stdout.on("data", (chunk) => { out += chunk; });
    child.on("close", () => { clearTimeout(timer); resolve(new Map(out.split("\n").filter(Boolean).map((line) => JSON.parse(line)).map((answer) => [answer.id, answer]))); });
    child.stdin.end(messages.map((message) => (typeof message === "string" ? message : JSON.stringify({ jsonrpc: "2.0", ...message }))).join("\n") + "\n");
  });
}
const call = (id, name, args = {}) => ({ id, method: "tools/call", params: { name, arguments: args } });

const seen = [];
const server = createServer(async (request, response) => {
  let body = "";
  for await (const chunk of request) body += chunk;
  const message = JSON.parse(body);
  seen.push({ message, headers: request.headers });
  const name = message.params?.name;
  if (message.id === undefined) return response.writeHead(202).end();
  if (name === "celgrid_rename") return response.writeHead(401, { "content-type": "application/json" }).end(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "Sign in." } }));
  if (name === "celgrid_spin") return response.writeHead(502).end("<html>Bad gateway</html>");
  response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ jsonrpc: "2.0", id: message.id, result: { echo: name || message.method } }));
});
await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
const address = `http://127.0.0.1:${server.address().port}`;

const answers = await ask({ CELGRID_URL: address + "/", CELGRID_API_KEY: "test-celgrid", ANTHROPIC_API_KEY: "test-anthropic" }, [
  { id: 1, method: "initialize", params: {} }, { method: "notifications/initialized" }, { id: "two", method: "tools/list" },
  call(3, "celgrid_library", { q: "knight" }), call(4, "celgrid_generate", { prompt: "a chest" }), call(5, "celgrid_rename"), call(6, "celgrid_spin"), "not json",
]);
server.close();
assert.equal(answers.get(1).result.echo, "initialize");
assert.equal(answers.get("two").result.echo, "tools/list");
assert.equal(answers.get(4).result.echo, "celgrid_generate");
assert.match(answers.get(5).error.message, /Sign in\. Set the key as CELGRID_API_KEY/);
assert.match(answers.get(6).error.message, /HTTP 502/);
assert.equal(answers.get(null).error.code, -32700);
assert.equal(answers.size, 7, "a notification gets no answer");
assert.ok(seen.every(({ headers }) => headers["x-celgrid-api-key"] === "test-celgrid"));
assert.deepEqual(seen.filter(({ headers }) => headers["x-anthropic-key"]).map(({ message }) => message.params.name), ["celgrid_generate"], "the Anthropic key goes only with tools that draw with AI");
assert.deepEqual(seen.find(({ message }) => message.id === 3).message.params.arguments, { q: "knight" });
assert.match((await ask({ CELGRID_URL: address }, [{ id: 1, method: "ping" }])).get(1).error.message, /Could not reach/);

if (process.argv.includes("live")) {
  const live = await ask({}, [
    { id: 1, method: "initialize", params: { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "smoke", version: "1" } } },
    { id: 2, method: "tools/list" }, call(3, "celgrid_guide"), call(4, "celgrid_library", { q: "knight" }), call(5, "celgrid_create_blank", { width: 8, height: 8 }),
  ]);
  assert.equal(live.get(1).result.serverInfo.name, "celgrid");
  const tools = live.get(2).result.tools.map(({ name }) => name);
  assert.ok(["celgrid_generate", "celgrid_auto_slice", "celgrid_spin", "celgrid_turnaround", "celgrid_generate_level", "celgrid_export"].every((name) => tools.includes(name)), tools.join(", "));
  assert.match(live.get(3).result.content[0].text, /Celgrid/);
  assert.ok(!live.get(4).result.isError);
  assert.match(live.get(5).error.message, /CELGRID_API_KEY/);
  console.log("live server: " + tools.length + " tools");
}
console.log("CELGRID_MCP_SMOKE_OK");
