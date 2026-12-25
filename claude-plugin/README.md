# Celgrid Plugin for Claude Code

Turn a single prompt into a playable, pixel-perfect 2D game level in Godot 4, Unity, or Phaser 3 directly from Claude Code.

## Install in 2 Commands

Inside Claude Code:

```text
/plugin marketplace add kallehiitola/celgrid-mcp
/plugin install celgrid@celgrid
```

Generating needs a Celgrid account (https://celgrid.ai, verify your email). Connect it one of two ways:

- Create a key at https://celgrid.ai/settings#api-keys, run `claude mcp add-json celgrid-key '{"type":"http","url":"https://celgrid.ai/mcp","headers":{"X-Celgrid-API-Key":"<your key>"},"timeout":600000}'` and restart `claude`. Claude Code then uses the keyed connection in place of the plugin's own.
- Or run `/mcp`, choose `plugin:celgrid:celgrid` and pick Authenticate to sign in through the browser.

Without either, Claude Code still shows the server as connected, but every generate call answers that it needs you to sign in.

A full level (concept, clean background, isolated props, hero and prop animations) costs roughly 500 credits. The free 25 Starter credits do not cover the first 30-credit scene step.

## What You Get

- **Hosted Streamable HTTP MCP** wired straight to `https://celgrid.ai/mcp` (zero local Node setup)
- **Full-level generation & decomposition:** `celgrid_generate` (`generation_mode: "scene"`, `scene_edit: "clear_background"`, `scene_edit: "isolate_props"`) up to `640x360` / `360x640` (edits up to 320 px per side)
- **0-credit Auto-Slice:** `celgrid_auto_slice` extracts every isolated prop and hero into separate indexed sprites with exact grounded foot-baseline pivots (0px floor gap)
- **Character & environment animations:** idle, walk, jump, attack, waterfalls, torches, banners, crystals, and chests
- **Lossless engine packs:** Godot 4 `animation.tres` + `sprite.tscn` (`texture_filter = 1`), Unity `CelgridImporter.cs`, Phaser 3 JSON, and Aseprite JSON
