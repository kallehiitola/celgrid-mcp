---
name: celgrid-pixel-art
description: Use Celgrid MCP tools to generate full pixel-art game level concepts, separate clean backgrounds and props, auto-slice sprite sheets, animate heroes and environmental props (waterfalls, torches, banners, crystals, chests), and assemble Godot 4, Unity, or Phaser 3 levels with grounded 0px-gap pivots.
---

# Celgrid Pixel Art & Full-Level Pipeline

Use the connected `celgrid` MCP server (`https://celgrid.ai/mcp`) to turn a prompt into a pixel-art level with crisp 1:1 square pixels, locked palettes, looping animations, and grounded engine pivots. The art comes from Celgrid. Do not replace it with art you draw yourself in code unless the user agrees to that.

## Before you start: sign-in and credits

- `celgrid_guide` and `celgrid_library` work without an account. Every other tool needs one.
- If a tool answers that the server "needs you to sign in" (or returns HTTP 401), stop and give the user these steps, then wait:
  1. Sign up at https://celgrid.ai and verify the email.
  2. Create a key at https://celgrid.ai/settings#api-keys.
  3. Quit Claude Code, run `claude mcp add-json celgrid-key '{"type":"http","url":"https://celgrid.ai/mcp","headers":{"X-Celgrid-API-Key":"<your key>"},"timeout":600000}'` with their key in place of `<your key>`, and start `claude` again. Claude Code then uses that keyed connection in place of the plugin's own. (Signing in through `/mcp` > `plugin:celgrid:celgrid` > Authenticate is the other route.)
- A full level costs roughly 500 credits before retries: 30 for each of the three scene steps, about 75 to 105 per animation of an 80 px hero, and 45 to 90 per prop animation. Tell the user this in your first reply, before the first paid call, even in a non-interactive session.
- If a call fails with HTTP 402 (for example "exceeds your remaining free Starter AI budget"), stop. Quote the error to the user and say the free 25 credits cannot pay for a 30-credit scene step; a credit pack, the Indie plan (https://celgrid.ai/#pricing) or a BYOK key is needed. Do not switch to `provider: "deterministic"` and do not draw the art yourself unless the user asks for that.

## Calls that outlive the client timeout

Scene steps can take a few minutes. The plugin allows 10 minutes per call, but other setups (or `claude mcp add` without a timeout) cut a call off after 60 seconds. The tool then reports "The operation timed out." while Celgrid finishes the job and charges for it. Do not run the step again. Call `celgrid_library` (newest assets come first), pick the asset whose title matches the one you sent, and continue with its id. Give every generate call a distinct `title` so you can find it. Run the scene steps one at a time.

## Full-Level Workflow (Concept to Godot 4 Level)

0. **Quote the cost first (no paid call before this).** Before the first `celgrid_generate`, tell the user what the plan costs in credits (see "Before you start") and what each step is. In an interactive session, wait for a yes. In a non-interactive one, write the quote as the first line of your reply and in the project's README, then continue. Never skip this step.

1. **Generate the full-bleed level concept (`celgrid_generate`)**
   - `generation_mode: "scene"`, `quality: "studio"`, `max_colors: 48`, `frames: 1`, and native pixel resolution (`width: 320, height: 180` for 16:9, or `width: 180, height: 320` for 9:16).
   - Keep it calm: name a few landmarks and the props that move, not piles of crates or clutter. Describe walkable horizontal ledges, the atmospheric backdrop, the animated props (water, torches, banners, lanterns, crystals, chests), and the hero with clear silhouettes.
   - The hero: use the user's description if they gave one. If they did not, derive one from the setting (a tea-house porter, a lighthouse keeper, a harbour engineer, a miner) with its own clothes, colours and tool. Do not default to a hooded traveller with a long scarf or cloak: that is a stock look every level would share. Ask for heroic proportions (head about a quarter of the height, no chibi or anime face) and clothes in a bright colour that stands out from the decks and walls around the hero, never brown on brown planks.
   - Place the hero on open floor, clear of every prop: never on top of or overlapping a stove, chest, lantern post, pole or railing, with at least a hero's width of empty floor between them. Props that share pixels with the hero cannot be cut out cleanly and read as clipping in the game.

2. **Clear the hero and movable props for a clean background (`celgrid_generate`)**
   - `source_asset: "<concept_id>"`, `generation_mode: "scene"`, `scene_edit: "clear_background"`, `frames: 1`, and the same `width`, `height` and `max_colors` as the concept. Without `width` and `height` the call fails with "width and height must be between 64 and 320".
   - Prompt: list the hero and props to remove, and keep every wall, arch, ledge, and stair in place.

3. **Isolate the hero and props onto transparency (`celgrid_generate`)**
   - Same as step 2 with `scene_edit: "isolate_props"`.
   - Prompt: name the hero and props to keep. They come back on transparency at their own place and size in the concept, so every slice has the same pixel scale as the clean background: use both at 1x, never scale one of them. Props that overlap in the concept come back as one slice; leave those together or isolate them in a second call.

4. **Auto-slice into separate grounded sprites (`celgrid_auto_slice`, 0 credits)**
   - `id: "<isolated_sheet_id>"`, `min_pixels: 12`, `pad: 12`, `save: true`. `pad` leaves transparent room on the sides and top of each slice (the bottom stays flush), so a walk can stride and a jump can raise its arms; without it the slice is cropped tight to the still.
   - Each sprite gets its own asset id, a palette of at most 32 colours (so AI animation accepts it), a foot-baseline pivot (`pivot.y = lowest_opaque_row + 1`), and a `pack.zip`.

5. **Animate the hero and the props (`celgrid_generate`)**
   - For each piece that moves: `source_asset: "<slice_id>"`, `frames: 6` or `8`, `fps: 8` to `10`, `movement: "in_place"`, `quality: "studio"`, and an `animation` (`idle`, `walk`, `run`, `attack`) or `animation: "custom"` with a `custom_motion` description. Animated pieces are limited to 128 px per side.
   - Say in the motion which parts stay locked (pedestals, poles, kettle bodies) and which move (fire, steam, water, cloth).
   - Rigid spinning parts (windmill sails, waterwheels, fans, coins) never go through `celgrid_generate`: a redrawn windmill barely moves or scrambles its tower. Do this instead: (1) `celgrid_generate` with `source_asset: "<windmill slice id>"`, `frames: 1` and a prompt to repaint the same tower without its sails, (2) `celgrid_generate` a sail cross alone, seen straight on, at the size the sails had, (3) `celgrid_spin` the cross (`frames: 8`, `degrees: 90` for four blades, 0 credits), and place it over the tower's hub in the engine.

6. **Download and assemble in Godot 4 (`celgrid_export`)**
   - `celgrid_export` returns `pack_zip`, `spritesheet_png` and `frame0_png` URLs signed for the signed-in user. Download them as they are, with no key or header, for example `curl -fsSL -o hero_walk.zip "<pack_zip url>"` (keep the quotes: the URL has `&` in it). They expire after an hour; a 403 means call `celgrid_export` again for fresh links.
   - Each Godot pack holds `animation.tres` (SpriteFrames) and `sprite.tscn` (an `AnimatedSprite2D` with `texture_filter = 1`, `centered = false` and a grounded `offset`).
   - A jump comes tagged by phase. The asset's `spritesheet.tags` (also returned as `phase_tags`) lists the whole clip, then `crouch`, `rise`, `apex`, `fall` and `land` as Aseprite-style frame ranges (`{"name": "rise", "from": 2, "to": 3}`), and `spritesheet.frame_durations_ms` holds the apex and the landing longer. The Godot pack adds the animations `jump_crouch`, `jump_rise`, `jump_apex`, `jump_fall` and `jump_land` (Unity and Phaser get matching clips). Play them by vertical speed: `jump_rise` while rising fast, `jump_apex` near the top, `jump_fall` while falling, `jump_land` for a moment on touchdown, then idle or walk. Do not step through the whole `jump` clip by frame number.
   - Keep clear spots: start the hero and end every scripted route on open floor with no prop drawn over or behind the body. Put prop nodes before the hero in the scene tree so the hero draws in front.
   - Build the level scene: the clean background as a `Sprite2D` at the origin with `centered = false`; a `StaticBody2D` with one `CollisionShape2D` per walkable ledge, traced from the clean background's ledge tops; the hero `CharacterBody2D` with its `AnimatedSprite2D`; the animated props placed with their base on a ledge top; and a `Camera2D`.
   - In `project.godot`, set the viewport to the scene size (for example 320x180), `window/stretch/mode="viewport"`, a window override of 4x to 6x, and `rendering/textures/canvas_textures/default_texture_filter=0` so pixels stay square.
   - No text over the art: do not paint titles, hints or labels over the level with a smooth system font. Put any on-screen text in a `CanvasLayer` HUD, in a pixel font at an integer scale, kept clear of the hero and the landmarks, and show hints for a few seconds at most.
   - Check every gap against the hero's jump height. If a ledge is out of reach, add a stepping ledge, and look at a screenshot before calling the level done.
