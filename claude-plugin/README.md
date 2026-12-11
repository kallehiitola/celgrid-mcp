# Celgrid Plugin for Claude Code

Turn a single prompt into a playable, pixel-perfect 2D game level in Godot 4, Unity, or Phaser 3 directly from Claude Code.

## Install in 2 Commands

Inside Claude Code:

```text
/plugin marketplace add kallehiitola/celgrid-mcp
/plugin install celgrid@celgrid
```

When prompted, sign in with your Celgrid account at https://celgrid.ai (or set `CELGRID_API_KEY`).

## What You Get

- **Hosted Streamable HTTP MCP** wired straight to `https://celgrid.ai/mcp` (zero local Node setup)
- **Full-level generation & decomposition:** `celgrid_generate` (`generation_mode: "scene"`, `scene_edit: "clear_background"`, `scene_edit: "isolate_props"`) up to `320x180` / `180x320`
- **0-credit Auto-Slice:** `celgrid_auto_slice` extracts every isolated prop and hero into separate indexed sprites with exact grounded foot-baseline pivots (0px floor gap)
- **Character & environment animations:** idle, walk, jump, attack, waterfalls, torches, banners, crystals, and chests
- **Lossless engine packs:** Godot 4 `animation.tres` + `sprite.tscn` (`texture_filter = 1`), Unity `CelgridImporter.cs`, Phaser 3 JSON, and Aseprite JSON
