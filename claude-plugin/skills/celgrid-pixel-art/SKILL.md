---
name: celgrid-pixel-art
description: Use Celgrid MCP tools to generate full pixel-art game level concepts, separate clean backgrounds and props, auto-slice sprite sheets, animate heroes and environmental props (waterfalls, torches, banners, crystals, chests), and assemble playable Godot 4, Unity, or Phaser 3 levels with grounded 0px-gap pivots.
---

# Celgrid Pixel Art & Full-Level Pipeline

Use the connected `celgrid` MCP server (`https://celgrid.ai/mcp`) to turn a prompt into a complete, playable pixel-art level with crisp 1:1 square pixels, locked palettes, seamless looping animations, and exact grounded engine pivots.

## Full-Level Workflow (Concept to Playable Godot 4 Level)

1. **Generate the full-bleed level concept (`celgrid_generate`)**
   - Call `celgrid_generate` with `generation_mode: "scene"`, `quality: "studio"`, `max_colors: 48`, and native pixel resolution (`width: 320, height: 180` for widescreen 16:9 or `width: 180, height: 320` for vertical 9:16).
   - Describe walkable horizontal stone ledges, atmospheric backdrop, waterfalls, torches, banners, crystals, chest, and hero with clear silhouettes.

2. **Clear hero and movable props for the clean background (`celgrid_generate`)**
   - Call `celgrid_generate` with `source_asset: "<concept_id>"`, `generation_mode: "scene"`, `scene_edit: "clear_background"`, `frames: 1`.
   - Prompt: list the hero and props to remove while keeping all walls, arches, ledges, and stairs locked in place.

3. **Isolate the hero and props onto transparent (`celgrid_generate`)**
   - Call `celgrid_generate` with `source_asset: "<concept_id>"`, `generation_mode: "scene"`, `scene_edit: "isolate_props"`, `frames: 1`.
   - Prompt: keep only the hero and props spaced cleanly apart on a pure transparent background.

4. **Auto-slice into individual grounded sprites (`celgrid_auto_slice`, 0 credits)**
   - Call `celgrid_auto_slice` with `id: "<isolated_sheet_id>"`, `min_pixels: 12`, `save: true`.
   - Each extracted sprite gets its own saved asset ID, locked palette, grounded foot-baseline pivot (`pivot.y = lowest_opaque_row + 1`), and lossless `pack.zip`.

5. **Animate characters and environmental props (`celgrid_generate`)**
   - For each character or prop that should move (hero idle, walk, jump, attack; waterfalls, torches, banners, crystals, chest), call `celgrid_generate` with `source_asset: "<slice_id>"`, `frames: 6` or `8`, `fps: 8` to `10`, `movement: "in_place"`, `quality: "studio"`, and a clear `animation` or `custom_motion` description.
   - Static parts (torch pedestals, stone basins, banner rods) stay locked while fire, water, and cloth animate cleanly.

6. **Export and assemble in Godot 4 / Unity / Phaser 3 (`celgrid_export`)**
   - Download each asset's `pack.zip` (Godot 4 `animation.tres` + `sprite.tscn` with `texture_filter = 1`, `centered = false`, and exact grounded `offset = Vector2(-px, -py)`; Unity `CelgridImporter.cs`; Phaser 3 `atlas.json` + `phaser-animations.json`).
   - Place grounded nodes directly on platform surface Y coordinates so boots and prop bases sit flush with 0px gap and 0px sink.
   - Verify jump reachability across every platform gap; if a ledge or chest is out of jump height, add a stepping ledge and verify visually.
