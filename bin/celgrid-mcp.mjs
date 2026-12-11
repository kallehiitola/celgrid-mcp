#!/usr/bin/env node
/**
 * Celgrid MCP Server (Zero-dependency stdio JSON-RPC 2.0 adapter)
 * Connects Claude Code, Cursor, Codex, Windsurf, and Cline to Celgrid (https://celgrid.ai)
 * for exact 1:1 indexed pixel sprites, animations, AI Ripple Edit propagation, and lossless
 * Godot 4 / Unity / Phaser 3 / Aseprite export packs.
 */

import readline from "node:readline";

const BASE_URL = (process.env.CELGRID_URL || process.env.SPRITEFORGE_URL || "https://celgrid.ai").replace(/\/+$/, "");
const CELGRID_API_KEY = (process.env.CELGRID_API_KEY || "").trim();
const ANTHROPIC_API_KEY = (process.env.ANTHROPIC_API_KEY || process.env.CELGRID_BYOK_KEY || "").trim();

const INSTRUCTIONS =
  "Start with celgrid_guide to learn Celgrid's exact-grid pipeline, locked palettes, and export pack structure. " +
  "Generate full pixel-art level concepts with generation_mode='scene' (up to 320px per side, e.g. 320x180 or 180x320), " +
  "clear hero/props for a clean background with scene_edit='clear_background', isolate hero/props on transparent with scene_edit='isolate_props', " +
  "extract individual grounded sprites at 0 credits with celgrid_auto_slice, and animate characters or environment props (waterfalls, torches, banners, crystals, chests) " +
  "using source_asset + frames=4..8. Reuse source_asset and 1-based source_frame so silhouettes and palettes stay locked.";

const ID_SCHEMA = { type: "string", pattern: "^[0-9a-f]{12}$" };
const FRAME_SCHEMA = { type: "integer", minimum: 1, maximum: 64 };
const MASK_SCHEMA = {
  type: "array",
  items: { type: "string", pattern: "^[.AL]{4,64}$" },
  minItems: 4,
  maxItems: 64,
};
const PALETTE_LOCK_SCHEMA = {
  oneOf: [
    { type: "string", enum: ["auto", "pico8", "sweetie16", "endesga16", "gameboy", "apollo", "slso8"] },
    { type: "object", properties: { asset_id: ID_SCHEMA }, required: ["asset_id"] },
    { type: "object", properties: { colors: { type: "array", items: { type: "string" } } }, required: ["colors"] },
  ],
};
const REF_IMAGE_SCHEMA = {
  oneOf: [
    {
      type: "object",
      properties: {
        media_type: { type: "string", enum: ["image/png", "image/jpeg", "image/webp", "image/gif"] },
        data: { type: "string", description: "Base64 encoded image bytes" },
      },
      required: ["media_type", "data"],
    },
    {
      type: "object",
      properties: { asset_id: ID_SCHEMA, frame: FRAME_SCHEMA },
      required: ["asset_id"],
    },
  ],
};
const REFERENCES_SCHEMA = {
  type: "object",
  properties: {
    style: { type: "array", items: REF_IMAGE_SCHEMA, maxItems: 12 },
    subject: { type: "array", items: REF_IMAGE_SCHEMA, maxItems: 12 },
  },
  additionalProperties: false,
};
const GENERATION_MODE_ENUM = [
  "sprite",
  "tileset",
  "autotile_16",
  "isometric_tile",
  "isometric_building",
  "icon_sheet",
  "vfx",
  "ui_panel",
  "scene",
  "level_concept",
];
const SCENE_EDIT_ENUM = ["clear_background", "isolate_props", "edit"];
const MODEL_ENUM = ["auto", "claude-fable-5-2", "claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"];

const TOOLS = [
  {
    name: "celgrid_guide",
    title: "Read Celgrid Guide",
    description: "Read the live Celgrid agent guide: exact pixel-grid rules, locked palettes, animation guidelines, BYOK headers, and engine export formats.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { title: "Read Celgrid Guide", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "celgrid_library",
    title: "Browse Sprite Library",
    description: "List available sprites and animations (including the 4 built-in free starter packs and your saved library sprites) with optional filters.",
    inputSchema: {
      type: "object",
      properties: {
        q: { type: "string", description: "Search query for title, prompt, or tag" },
        project_id: { type: "string", description: "Filter by project ID" },
        animation: { type: "string", enum: ["still", "idle", "walk", "run", "attack", "hurt", "cast", "custom"] },
        size: { type: "string", description: "Canvas size filter such as 16x16 or 24x24" },
        type: { type: "string", enum: ["all", "animations", "stills", "starred"] },
      },
      additionalProperties: false,
    },
    annotations: { title: "Browse Sprite Library", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "celgrid_create_blank",
    title: "Create Blank Pixel Canvas",
    description: "Create a clean transparent indexed pixel canvas (4x4 to 64x64, 1 to 16 frames, curated or custom hex palette) at 0 credits.",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string", minLength: 1, maxLength: 120 },
        width: { type: "integer", minimum: 4, maximum: 64, default: 24 },
        height: { type: "integer", minimum: 4, maximum: 64, default: 24 },
        frames: { type: "integer", minimum: 1, maximum: 16, default: 1 },
        palette_lock: { type: "string", enum: ["sweetie16", "apollo", "endesga16", "pico8", "slso8", "gameboy"] },
        colors: { type: "array", items: { type: "string", pattern: "^#[0-9a-fA-F]{6}$" }, minItems: 1, maxItems: 32 },
        project_id: { type: "string" },
        fps: { type: "number", minimum: 0.5, maximum: 60 },
      },
      additionalProperties: false,
    },
    annotations: { title: "Create Blank Pixel Canvas", readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "celgrid_generate",
    title: "Generate Pixel Art, Scene, or Animation",
    description:
      "Generate an exact 1:1 indexed pixel sprite or multi-frame animation (up to 128x128), an isometric building (generation_mode='isometric_building' up to 256x256), " +
      "or a full-bleed level concept / layer decomposition edit (generation_mode='scene' up to 320px per side, with scene_edit='clear_background' or 'isolate_props'). " +
      "Reuse source_asset when animating a character or environmental prop.",
    inputSchema: {
      type: "object",
      properties: {
        prompt: { type: "string", minLength: 1, maxLength: 2000 },
        title: { type: "string", maxLength: 120 },
        width: { type: "integer", minimum: 4, maximum: 320 },
        height: { type: "integer", minimum: 4, maximum: 320 },
        max_colors: { type: "integer", minimum: 1, maximum: 64 },
        frames: { type: "integer", minimum: 1, maximum: 64 },
        fps: { type: "number", minimum: 0.5, maximum: 60 },
        view: { type: "string", enum: ["auto", "front", "side", "back", "top", "three_quarter"] },
        animation: { type: "string", enum: ["auto", "idle", "walk", "run", "attack", "hurt", "cast", "custom"] },
        custom_motion: { type: "string", maxLength: 2000 },
        outline: { type: "string", enum: ["auto", "dark", "colored", "none"] },
        movement: { type: "string", enum: ["in_place", "travel"] },
        motion_strength: { type: "string", enum: ["subtle", "normal", "strong"] },
        quality: { type: "string", enum: ["fast", "balanced", "studio"] },
        generation_mode: { type: "string", enum: GENERATION_MODE_ENUM },
        scene_edit: { type: "string", enum: SCENE_EDIT_ENUM },
        edit_source: { type: "boolean" },
        dither: { type: "string", enum: ["none", "bayer4"] },
        dither_strength: { type: "number", minimum: 0.0, maximum: 1.0 },
        model: { type: "string", enum: MODEL_ENUM },
        palette_lock: PALETTE_LOCK_SCHEMA,
        source_asset: ID_SCHEMA,
        source_frame: FRAME_SCHEMA,
        references: REFERENCES_SCHEMA,
        pixel_mask: MASK_SCHEMA,
        project_id: { type: "string" },
        maps: { type: "array", items: { type: "string", enum: ["diffuse", "light"] } },
      },
      required: ["prompt"],
      additionalProperties: false,
    },
    annotations: { title: "Generate Pixel Art, Scene, or Animation", readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  },
  {
    name: "celgrid_auto_slice",
    title: "Auto-Slice Multi-Sprite Sheet",
    description: "0-credit Auto-Slice: extract separate grounded indexed sprites from an isolated prop sheet or multi-item asset by connected components or fixed grid.",
    inputSchema: {
      type: "object",
      properties: {
        id: ID_SCHEMA,
        frame: FRAME_SCHEMA,
        min_pixels: { type: "integer", minimum: 1, maximum: 4096 },
        max_slices: { type: "integer", minimum: 1, maximum: 64 },
        grid_cols: { type: "integer", minimum: 1, maximum: 16 },
        grid_rows: { type: "integer", minimum: 1, maximum: 16 },
        pad: { type: "integer", minimum: 0, maximum: 32, description: "Transparent margin on the left, right and top of each slice so it has room to animate (bottom stays flush)." },
        save: { type: "boolean", default: true },
      },
      required: ["id"],
      additionalProperties: false,
    },
    annotations: { title: "Auto-Slice Multi-Sprite Sheet", readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "celgrid_spin",
    title: "Spin Sprite (RotSprite Loop)",
    description: "0-credit spin: turn a saved sprite about its own centre into a seamless looping RotSprite animation (windmill sails, wheels, coins, fans). degrees is the turn over the whole loop (360 by default; 90 for a four-blade wheel, negative for counter-clockwise).",
    inputSchema: {
      type: "object",
      properties: {
        id: ID_SCHEMA,
        frame: FRAME_SCHEMA,
        frames: { type: "integer", minimum: 2, maximum: 32, default: 8 },
        degrees: { type: "number", minimum: -360, maximum: 360, default: 360 },
      },
      required: ["id"],
      additionalProperties: false,
    },
    annotations: { title: "Spin Sprite (RotSprite Loop)", readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "celgrid_turnaround",
    title: "Generate Character Turnaround",
    description: "Generate a consistent 4-direction or 8-direction pixel-art character turnaround sheet locked to the source sprite's palette, scale, and ground baseline.",
    inputSchema: {
      type: "object",
      properties: {
        id: ID_SCHEMA,
        directions: { type: "integer", enum: [4, 8] },
        anchor_view: { type: "string", enum: ["front", "right", "back", "left", "S", "SE", "E", "NE", "N", "NW", "W", "SW"] },
        camera: { type: "string", enum: ["auto", "three_quarter", "side", "top"] },
        mirror: { type: "boolean" },
        source_frame: FRAME_SCHEMA,
        instruction: { type: "string", maxLength: 1000 },
      },
      required: ["id"],
      additionalProperties: false,
    },
    annotations: { title: "Generate Character Turnaround", readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  },
  {
    name: "celgrid_revise",
    title: "Revise Sprite Frame",
    description: "Surgical AI repair on one frame (or draw and insert the next animation pose) with optional green Allow / coral Lock pixel mask.",
    inputSchema: {
      type: "object",
      properties: {
        id: ID_SCHEMA,
        frame: FRAME_SCHEMA,
        operation: { type: "string", enum: ["repair", "next"] },
        instruction: { type: "string", minLength: 1, maxLength: 2000 },
        model: { type: "string", enum: MODEL_ENUM },
        pixel_mask: MASK_SCHEMA,
        references: REFERENCES_SCHEMA,
      },
      required: ["id", "frame", "operation", "instruction"],
      additionalProperties: false,
    },
    annotations: { title: "Revise Sprite Frame", readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  },
  {
    name: "celgrid_propagate_edit",
    title: "Propagate Pixel Edit (AI Ripple Edit)",
    description: "AI Ripple Edit: diff an edited frame against its original and semantically apply that exact visual change across remaining frames and up to 6 same-size linked animations.",
    inputSchema: {
      type: "object",
      properties: {
        id: ID_SCHEMA,
        source_frame: FRAME_SCHEMA,
        instruction: { type: "string", maxLength: 1200 },
        include_current_frames: { type: "boolean", default: true },
        linked_asset_ids: { type: "array", items: ID_SCHEMA, maxItems: 6 },
        model: { type: "string", enum: MODEL_ENUM },
      },
      required: ["id"],
      additionalProperties: false,
    },
    annotations: { title: "Propagate Pixel Edit (AI Ripple Edit)", readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  },
  {
    name: "celgrid_edit_pixels",
    title: "Edit Frame Pixels",
    description: "Save direct indexed integer pixel edits on one frame at 0 credits as a new immutable version.",
    inputSchema: {
      type: "object",
      properties: {
        id: ID_SCHEMA,
        frame: FRAME_SCHEMA,
        grid: { type: "array", items: { type: "array", items: { type: "integer", minimum: 0 } } },
        note: { type: "string", maxLength: 240 },
      },
      required: ["id", "frame", "grid"],
      additionalProperties: false,
    },
    annotations: { title: "Edit Frame Pixels", readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "celgrid_rename",
    title: "Rename Sprite Asset",
    description: "Rename a saved sprite asset.",
    inputSchema: {
      type: "object",
      properties: {
        id: ID_SCHEMA,
        title: { type: "string", minLength: 1, maxLength: 120 },
      },
      required: ["id", "title"],
      additionalProperties: false,
    },
    annotations: { title: "Rename Sprite Asset", readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "celgrid_timing",
    title: "Update Animation FPS Timing",
    description: "Update playback and export FPS (0.5 to 60) on an existing animation without regenerating pixels (0 credits).",
    inputSchema: {
      type: "object",
      properties: {
        id: ID_SCHEMA,
        fps: { type: "number", minimum: 0.5, maximum: 60 },
      },
      required: ["id", "fps"],
      additionalProperties: false,
    },
    annotations: { title: "Update Animation FPS Timing", readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "celgrid_export",
    title: "Export Sprite Pack",
    description: "Fetch validated sprite metadata, palette hexes, spritesheet geometry, and lossless download URLs for Godot 4, Unity C#, Phaser 3, and Aseprite packs.",
    inputSchema: {
      type: "object",
      properties: { id: ID_SCHEMA },
      required: ["id"],
      additionalProperties: false,
    },
    annotations: { title: "Export Sprite Pack", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
];

function buildHeaders(hasBody) {
  const headers = {
    Accept: "application/json, text/markdown;q=0.9, text/plain;q=0.8",
    "User-Agent": "celgrid-mcp/1.0.0",
  };
  if (hasBody) headers["Content-Type"] = "application/json";
  if (CELGRID_API_KEY) headers["X-Celgrid-Api-Key"] = CELGRID_API_KEY;
  if (ANTHROPIC_API_KEY) headers["X-Anthropic-Key"] = ANTHROPIC_API_KEY;
  return headers;
}

async function apiRequest(route, payload = undefined, method = undefined) {
  const hasBody = payload !== undefined;
  const res = await fetch(`${BASE_URL}${route}`, {
    method: method || (hasBody ? "POST" : "GET"),
    headers: buildHeaders(hasBody),
    body: hasBody ? JSON.stringify(payload) : undefined,
  });
  const text = await res.text();
  const ct = (res.headers.get("content-type") || "").toLowerCase();
  if (!res.ok) {
    let msg = text || `HTTP ${res.status}`;
    if (ct.includes("application/json")) {
      try {
        const parsed = JSON.parse(text);
        msg = parsed.error || parsed.detail?.error || parsed.detail || msg;
      } catch {}
    }
    throw new Error(`Celgrid API ${res.status}: ${msg}`);
  }
  if (ct.includes("application/json")) {
    return JSON.parse(text);
  }
  return text;
}

function assertId(id) {
  if (typeof id !== "string" || !/^[0-9a-f]{12}$/.test(id)) {
    throw new Error("Invalid asset ID: expected a 12-character lowercase hex string.");
  }
  return id;
}

function summarizeAsset(data) {
  const clean = { ...data };
  delete clean.grid;
  const base = `${BASE_URL}/v1/pixel-assets/${clean.id}`;
  const tags = clean.spritesheet?.tags;
  return {
    asset: clean,
    studio_url: `${BASE_URL}/studio?asset=${clean.id}`,
    pack_zip: `${base}/pack.zip`,
    spritesheet_png: `${base}/spritesheet.png`,
    frame0_png: `${base}/frame.png?index=0`,
    metadata_json: `${base}/json`,
    // A jump's engine states (crouch, rise, apex, fall, land) as Aseprite-style frame ranges.
    ...(Array.isArray(tags) && tags.length ? { phase_tags: tags } : {}),
  };
}

async function callTool(name, args = {}) {
  if (name === "celgrid_guide") {
    return await apiRequest("/v1/guide");
  }
  if (name === "celgrid_library") {
    const params = new URLSearchParams();
    for (const k of ["q", "project_id", "animation", "size", "type"]) {
      if (args[k]) params.set(k, String(args[k]));
    }
    const qs = params.toString();
    return await apiRequest(`/v1/pixel-assets${qs ? `?${qs}` : ""}`);
  }
  if (name === "celgrid_create_blank") {
    return summarizeAsset(await apiRequest("/v1/pixel-assets/blank", args, "POST"));
  }
  if (name === "celgrid_generate") {
    return summarizeAsset(await apiRequest("/v1/pixel-assets", args, "POST"));
  }
  if (name === "celgrid_auto_slice") {
    const id = assertId(args.id);
    const body = { save: true, ...args };
    delete body.id;
    const out = await apiRequest(`/v1/pixel-assets/${id}/slice`, body, "POST");
    if (Array.isArray(out.assets)) {
      return { ...out, assets: out.assets.map(summarizeAsset) };
    }
    return out;
  }
  if (name === "celgrid_spin") {
    const id = assertId(args.id);
    const body = { ...args };
    delete body.id;
    return summarizeAsset(await apiRequest(`/v1/pixel-assets/${id}/spin`, body, "POST"));
  }
  if (name === "celgrid_turnaround") {
    const id = assertId(args.id);
    const body = { ...args };
    delete body.id;
    return summarizeAsset(await apiRequest(`/v1/pixel-assets/${id}/turnaround`, body, "POST"));
  }
  if (name === "celgrid_revise") {
    const id = assertId(args.id);
    const body = { ...args };
    delete body.id;
    return summarizeAsset(await apiRequest(`/v1/pixel-assets/${id}/frames`, body, "POST"));
  }
  if (name === "celgrid_propagate_edit") {
    const id = assertId(args.id);
    const body = { ...args };
    delete body.id;
    const out = await apiRequest(`/v1/pixel-assets/${id}/propagate`, body, "POST");
    const summary = summarizeAsset(out);
    if (Array.isArray(out.propagated_assets)) {
      summary.propagated_assets = out.propagated_assets.map(summarizeAsset);
    }
    return summary;
  }
  if (name === "celgrid_edit_pixels") {
    const id = assertId(args.id);
    const body = { ...args };
    delete body.id;
    return summarizeAsset(await apiRequest(`/v1/pixel-assets/${id}/pixels`, body, "POST"));
  }
  if (name === "celgrid_rename") {
    const id = assertId(args.id);
    return await apiRequest(`/v1/pixel-assets/${id}`, { title: args.title }, "PATCH");
  }
  if (name === "celgrid_timing") {
    const id = assertId(args.id);
    return await apiRequest(`/v1/pixel-assets/${id}/timing`, { fps: args.fps }, "POST");
  }
  if (name === "celgrid_export") {
    const id = assertId(args.id);
    return summarizeAsset(await apiRequest(`/v1/pixel-assets/${id}/json`));
  }
  throw new Error(`Unknown tool: ${name}`);
}

async function handleMessage(msg) {
  if (!msg || typeof msg !== "object") {
    return { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid request" } };
  }
  if (!("id" in msg)) {
    return null; // Notification (e.g., notifications/initialized)
  }
  const out = { jsonrpc: "2.0", id: msg.id };
  const method = msg.method;
  if (method === "initialize") {
    const requested = msg.params?.protocolVersion;
    const supported = ["2024-11-05", "2025-03-26", "2025-06-18", "2025-11-25"];
    out.result = {
      protocolVersion: supported.includes(requested) ? requested : supported[supported.length - 1],
      serverInfo: { name: "celgrid", version: "1.0.0" },
      capabilities: { tools: {} },
      instructions: INSTRUCTIONS,
    };
    return out;
  }
  if (method === "ping") {
    out.result = {};
    return out;
  }
  if (method === "tools/list") {
    out.result = { tools: TOOLS };
    return out;
  }
  if (method === "tools/call") {
    try {
      const toolName = msg.params?.name;
      const toolArgs = msg.params?.arguments || {};
      const result = await callTool(toolName, toolArgs);
      const text = typeof result === "string" ? result : JSON.stringify(result, null, 2);
      out.result = { content: [{ type: "text", text }] };
    } catch (err) {
      out.result = {
        content: [{ type: "text", text: err?.message || String(err) }],
        isError: true,
      };
    }
    return out;
  }
  out.error = { code: -32601, message: `Method not found: ${method}` };
  return out;
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });
rl.on("line", async (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let resp;
  try {
    resp = await handleMessage(JSON.parse(trimmed));
  } catch {
    resp = { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } };
  }
  if (resp !== null) {
    process.stdout.write(`${JSON.stringify(resp)}\n`);
  }
});
