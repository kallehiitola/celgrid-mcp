# Celgrid: pixel art MCP server for Claude Code, Cursor and Codex

[![kallehiitola/celgrid-mcp MCP server](https://glama.ai/mcp/servers/kallehiitola/celgrid-mcp/badges/score.svg)](https://glama.ai/mcp/servers/kallehiitola/celgrid-mcp)
[![Official MCP Registry](https://img.shields.io/badge/MCP%20Registry-ai.celgrid%2Fcelgrid-blue)](https://registry.modelcontextprotocol.io/v0/servers?search=ai.celgrid%2Fcelgrid)

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-kallehiitola-celgrid-mcp-27c3fa77/badge.svg)](https://www.tensorblock.co/mcp/servers/github-kallehiitola-celgrid-mcp-27c3fa77)

A pixel art **MCP (Model Context Protocol)** server that generates sprites, animations and tilesets for **Claude Code, Cursor, OpenAI Codex, Windsurf, and Cline** backed by [Celgrid](https://celgrid.ai).

Built for both human game developers and AI coding agents making 2D games: Celgrid returns every sprite on a **true pixel grid with solid edges (sprites up to 128x128, isometric buildings up to 256x256, full-level scenes up to 640x360 / 360x640)** on locked color palettes, paired with **layer isolation**, **0-credit Auto-Slice**, **grounded 0px-gap pivots**, a **$0 browser pixel editor**, **AI Ripple Edit**, and lossless engine packs for **Godot 4, Unity, Phaser 3, and Aseprite**.

**See it in a real project:** [Letta Corporation builds a 2.5D samurai game with Claude, Godot and Celgrid](https://www.youtube.com/watch?v=qAkIZTOPLcA) (YouTube, 9 min 33 s, sponsored by us).

## Live 1:1 Indexed Pixel Worlds

Generated on exact 180x320 integer pixel grids (28 to 29 locked colors, 0 semi-transparent alpha halos, free Godot 4, Unity, and Phaser exports). Try the interactive showcase and 25 free AI credits at [celgrid.ai](https://celgrid.ai/#worlds).

| Sky Harbour | Floating Tea | Winter Mine | Tea Shrine |
| :---: | :---: | :---: | :---: |
| ![Sky Harbour](https://celgrid.ai/web/showcase/worlds/sky-harbour.png) | ![Floating Tea](https://celgrid.ai/web/showcase/worlds/floating-tea.png) | ![Winter Mine](https://celgrid.ai/web/showcase/worlds/winter-mine.png) | ![Tea Shrine](https://celgrid.ai/web/showcase/worlds/tea-shrine.png) |

## Why Celgrid MCP?

- **Exact 1:1 Indexed Pixel Grids:** Zero mixels, zero blurry anti-aliasing, zero semi-transparent alpha fringe.
- **Locked Game Palettes:** Built-in `apollo`, `sweetie16`, `endesga16`, `pico8`, `slso8`, `gameboy`, existing-asset palette locking, or custom hex ramps.
- **Turnkey Engine Packs (`pack.zip`):** Ready-to-drop Godot 4 (`animation.tres` + `sprite.tscn` with Nearest filter), Unity C# (`UnityCelgridImporter.cs.txt`), Phaser 3 (`atlas.json` + `phaser-animations.json`), and Aseprite JSON.
- **Hybrid Human + AI Control:** Open any generated sprite in the $0 browser Studio (`https://celgrid.ai/studio`), edit one frame by hand, and run `celgrid_propagate_edit` (AI Ripple Edit) to apply that edit across every frame and linked animation.
- **Zero Dependencies:** The stdio package is 60 lines of plain Node.js (`>= 18`) that you can read in a minute.

## Connect Celgrid MCP

### 2-Command Claude Code Plugin Install

```text
/plugin marketplace add kallehiitola/celgrid-mcp
/plugin install celgrid@celgrid
```

Or connect directly to the hosted Streamable HTTP server:

```sh
claude mcp add celgrid --transport http https://celgrid.ai/mcp
```

Generating needs a Celgrid account. The guide and the public starter library work without one.

1. Sign up at https://celgrid.ai and verify your email.
2. Create a key in Settings > API keys (https://celgrid.ai/settings#api-keys). Verified Starter, Indie, and Studio accounts can create keys, including customers using only a prepaid credit pack or BYOK wallet.
3. Claude Code: run `claude mcp add-json celgrid-key '{"type":"http","url":"https://celgrid.ai/mcp","headers":{"X-Celgrid-API-Key":"<your key>"},"timeout":600000}'`, then restart `claude`. Claude Code then uses this keyed connection in place of the plugin's own, and the plugin's skill keeps working. Signing in through `/mcp` > `plugin:celgrid:celgrid` > Authenticate is the other route.
4. Other clients: send the key as `Authorization: Bearer <key>` or `X-API-Key: <key>`, stored in the client's secret settings.

For BYOK generation, use your saved Anthropic key from Settings or pass `X-Anthropic-Key` alongside the Celgrid key. Anthropic bills your account directly. Celgrid deducts a 15% orchestration fee from your prepaid fee wallet.

### Stdio fallback

Use Node.js 18 or later. Claude Code can install the public GitHub package directly.

```sh
claude mcp add celgrid -- npx -y github:kallehiitola/celgrid-mcp
```

For other stdio clients, use command `npx` with arguments `-y` and `github:kallehiitola/celgrid-mcp`. Pass `CELGRID_API_KEY` and optionally `ANTHROPIC_API_KEY` through the client's environment. `CELGRID_URL` defaults to `https://celgrid.ai`. The Anthropic key leaves your computer only with the tools that draw with AI.

## Available MCP Tools (18)

Both ways of connecting give you all 18: the stdio package forwards every message to the hosted server at `https://celgrid.ai/mcp`, so its tools and prices are always the live ones.

| Tool | Cost | Description |
| :--- | :--- | :--- |
| `celgrid_guide` | Free | Read the live Celgrid agent guide and exact schema rules |
| `celgrid_library` | Free | Search and list public starter packs and your saved library sprites |
| `celgrid_create_blank` | 0 cr | Create a clean transparent 4x4 to 64x64 pixel canvas (1 to 16 frames) |
| `celgrid_generate` | Credits / BYOK | Generate a sprite/animation (up to 128x128), isometric building (up to 256x256), or full level concept / layer isolation (`generation_mode="scene"`, up to 640x360 or 360x640; `scene_edit="clear_background"` or `"isolate_props"`, up to 320px) |
| `celgrid_generate_level` | 1851 cr / BYOK | A whole pixel-native level (180x320 or 320x180) as a 15 to 45 minute background job: level, clean background and every sprite saved as separate grounded assets. Without `confirm` it only quotes the price |
| `celgrid_job_status` | 0 cr | Poll a background job (a level) for its stage, progress and finished asset ids |
| `celgrid_auto_slice` | 0 cr | Extract separate grounded indexed sprites from an isolated prop sheet or multi-item asset |
| `celgrid_spin` | 0 cr | Turn a saved sprite about its centre into a seamless looping spin (windmill sails, wheels, coins, fans) |
| `celgrid_turnaround` | Credits / BYOK | Generate a consistent 4-direction or 8-direction character turnaround sheet |
| `celgrid_revise` | Credits / BYOK | Surgical AI repair on 1 frame (or draw next frame) with optional Allow/Lock pixel mask |
| `celgrid_propagate_edit` | Credits / BYOK | AI Ripple Edit: propagate a single-frame manual edit across all frames and up to 6 linked animations |
| `celgrid_edit_pixels` | 0 cr | Patch exact integer pixel rows on a frame as a new immutable version |
| `celgrid_rename` | 0 cr | Update sprite display title |
| `celgrid_timing` | 0 cr | Change playback and export FPS (0.5 to 60) without redrawing |
| `celgrid_export` | 0 cr | Get validated metadata and lossless `pack.zip`, `spritesheet.png`, and `frame.png` URLs |
| `celgrid_palette_dither` | 0 cr | Lock a saved sprite to a smaller palette (OkLab) with optional ordered dithering |
| `celgrid_parallax_layer` | 0 cr | Generate a horizontally seamless procedural parallax layer locked to an asset palette or retro preset |
| `celgrid_lit_export` | 0 cr | Get stepped 2D lighting maps (normal, emission, lit preview) and a Godot/Unity/WebGL2 shader pack |

## Free Browser Tools

Art that did not come from Celgrid can be made ready for a game first. The [free pixel art tools](https://celgrid.ai/tools) repair the uneven pixels of AI pictures, cut a sprite sheet into frames, and turn a GIF into a sprite sheet with Godot, Unity, and Phaser files. No sign-in, and your files are not uploaded.

## Pricing & Free Tier
- **Manual Browser Editor & Lossless Exports:** $0 forever at `https://celgrid.ai/studio`
- **Starter:** 25 one-time AI credits and $0.50 BYOK fee credit for eligible verified accounts. 2 personal keys and 20 hosted MCP requests per minute. Free managed AI usage is subject to the Starter cap.
- **Indie:** $19/mo, 750 credits per month, 5 personal keys, and 60 hosted MCP requests per minute.
- **Studio:** $49/mo, 2,200 credits per month, 90-day rollover, priority jobs, pipeline cost telemetry, 20 personal keys, and 120 hosted MCP requests per minute.
- **One-time packs and BYOK:** Use a personal key on your verified account. A subscription is optional.

## License
MIT License - Ludoitte Oy. See [LICENSE](./LICENSE).
