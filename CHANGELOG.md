# Changelog

All notable changes to **FMMascot Studio & Unity Hub** are documented in this file.
Versioning follows [Semantic Versioning](https://semver.org/) (`VERSION` is the single source of truth read by `studio_server.py` and surfaced in `/api/health` and the Studio Hub UI).

## [1.1.0] — 2026-12-18
### Danish Mascot Pack Studio (31 Clubs + HB Køge = 32 Total) & One-Shot Unity Batch Pipeline
- **Added 31-Club Danish Mascot Studio (`Denmark_Mascots_FM27.html`, `dk_clubs.js`, `dk_mascot_builder.js`)**:
  - Covers the full Danish Superliga, 1st Division, and 2nd Division lineup (`FC København`, `FC Midtjylland`, `AGF`, `AaB`, `FC Nordsjælland`, `OB`, `Randers`, `Viborg`, `Silkeborg`, `Vejle`, `Lyngby`, `SønderjyskE`, `AC Horsens`, `Esbjerg`, `Kolding IF`, `Hobro`, `FC Fredericia`, `Hillerød`, `B.93`, `Næstved`, `Vendsyssel`, `Fremad Amager`, `FC Helsingør`, `AB`, `Brønshøj`, `BK Frem`, `Nykøbing`, `Skive`, `Holstebro`, `FA 2000`, `Taars-Ugilt`).
  - 14 bespoke sculpted species modules, 2K club kits, `16/16 Rig_*`, `MinY = 0.0000m`, verified FM Team IDs, and matched `SignaturePoseType` poses (`LionRoarClaws`, `WolfHowlGladiator`, `FoalGallopPrance`, `CrocSnapChomp`, `MascotBirdWingFlap`, `BullChargeHorns`, `MuscleFlex`, `RoyalBow`).
- **Added One-Shot Unity Batch Compiler & Previewer**:
  - Added `BuildBatchCLI` (`BuildMascotBundle.cs`) and `PreviewBatchCLI` (`PreviewMascotBundle.cs`) to compile & 4-angle preview an entire pack of `.glb` / `.bundle` files in a single Unity Editor launch (`31/31 PASS`, `Forward+/EnvProbe: OK`).
  - Added `POST /api/save-glb` (`studio_server.py`) and `window.getActiveBundleName()` hook (`bundle_bridge.js`) for multi-club studio support.
- **Updated Studio Hub (`index.html`)**:
  - Added the **🇩🇰 Danish Mascot Pack Studio** card, **Core / 🇩🇰 Denmark (31) / All** bundle library filter, and **⬇ Denmark Pack (.zip)** download button.
- **GitHub Release Asset**: Attached `Denmark_FM27_Mascot_Pack.zip` (all 32 compiled Win64 Forward+ `.bundle`s + `denmark_mascot_mappings.json` + `INSTALL_DENMARK_PACK.txt` + `Denmark_FM27_Mascot_Pack_Showcase.png`).

## [1.0.1] — 2026-12-18
### FM27 Stadium Forward+ & Shadow Lighting Calibration Fix
- **Fixed dark/shaded in-game mascot lighting** (`BuildMascotBundle.cs`, `FM27_URP_Asset`, `FM27_URP_Renderer`):
  - Upgraded `FM27_URP_Renderer` to `RenderingMode.ForwardPlus` and enabled Reflection Probe Blending, Box Projection, Soft Shadows, and Additional Light Shadows on `FM27_URP_Asset` so Unity compiles `FORWARD_PLUS` and `_GlossyEnvironmentCubeMap` shader variants needed by FM27's stadium lighting.
  - Matched official `FMMascotMod` plush material calibration (`Metallic = 0.0`, `Smoothness = 0.12`, `_SpecularHighlights = OFF` / `_SPECULARHIGHLIGHTS_OFF`, `_Cull = 0` / `_DOUBLESIDED_ON`, plus subtle 18% self-lit ambient fill via `_EmissionColor = baseColor * 0.18`, `_EmissionMap = _BaseMap`, and `_EMISSION`) so mascots stay bright and readable in overcast or shadowed stadium corners.
- **Enhanced Binary & Runtime Inspection** (`verify_bundle.py`, `PreviewMascotBundle.cs`):
  - Added `Forward+/EnvProbe` variant check to `verify_bundle.py`.
  - Added `InspectBundleCLI` method to `PreviewMascotBundle.cs` for auditing material properties, shader keywords, and renderer settings inside any compiled `.bundle`.
- **Rebuilt & Verified Bundles**: Recompiled Zef le Pirate, Svanen Svante, Rocksea the Seal, and Kiwi Kickers with `Forward+/EnvProbe: OK` (`VERDICT: PASS`).

## [1.0.0] — 2026-12-17
### Complete End-to-End FM27 Mascot Authoring, Unity Compiler & Mapping Suite
- **Added `Svanen_Svante_FM27.html` (HB Køge • Club ID `27035536`)**:
  - Black & sky-blue vertical striped `KØGE·LIV` kit, diamond HB Køge swan crest, `SVANTE 09` / `SVANER FLYER I FLOK` back, tall seamless swan neck, velvety black mute-swan lore mask, bright orange bill, splayed 5-feather swan wing-hands (`MascotBirdWingFlap`), tail tuft on `Rig_Tail`, and 3-toed webbed orange feet (`MinY = 0.0000m`, `16/16 Rig_*`).
  - Verified full browser `.GLB` → Unity `6000.0.51f1` Win64 URP `.bundle` (`1.20 MB`) → 4-angle URP preview → FM27 Mapping Manager → live in-game FM27 touchline spawn (`PASS`, `0` console errors).
- **Added FM27 Mascot Mapping Manager (`studio_server.py`, `index.html`, `bundle_bridge.js`)**:
  - New REST endpoints: `GET /api/mappings`, `POST /api/mappings/save`, `POST /api/mappings/delete`, `POST /api/bundles/install`.
  - Authoritative dropdown for all **20 `SignaturePoseType` poses** extracted from `FMMascotMod.dll`, automatic `HasFlagProp` hint for `FlagWave*` poses, `CustomBones` (`CustomPose*`) controls, unmapped `.bundle` quick-pick banner, one-click local `.bundle` copy to `FMMascotMod/Mascots/`, atomic `mascot_mappings.json` writes with automatic `.bak` backup & compact single-line 3-float arrays, searchable mappings table, and **Copy JSON Snippet** for Discord sharing.
  - Added **Map in FM27 →** deep-link (`/?map=<bundleFile>#mapping-manager`) inside every studio's Unity `.bundle` modal and **Hub & FM27 Mapper** header button.
- **Versioned Release & Full Technical Documentation**:
  - Added `VERSION` (`1.0.0`), `CHANGELOG.md`, `/api/health` `"version"` field, Studio Hub version badge, and comprehensive `README.md`.

## [0.4.0] — 2026-12-16
### Local Unity `6000.0.51f1` URP Compiler, 4-Angle Previewer & Browser Bridge
- Built headless Unity `6000.0.51f1` URP project (`UnityMascotBuilder/`) with pure C# glTF 2.0 `.glb` → Win64 LZ4HC `.bundle` compiler (`BuildMascotBundle.cs`) and `AssetBundle.LoadFromFile()` 4-angle URP contact sheet renderer (`PreviewMascotBundle.cs`).
- Fixed in-game magenta shader stripping by enforcing an active `UniversalRenderPipelineAsset` (`FM27_URP_Asset`, `ColorSpace.Linear`) and `ForwardLit`/`UniversalForward` (`DXBC >= 2`) verification in `verify_bundle.py`.
- Added Linux `compat_lib/libxml2.so.2` shim in `build_bundle.sh` / `preview_bundle.sh` and Win64 DXBC → Linux preview shader rebind.
- Built `studio_server.py`, `index.html`, and `bundle_bridge.js` for in-browser `.bundle` compilation, external `.glb` / `.bundle` support (tested with community `kiwikickers_mascot_kiwi_fm27_zeropose.bundle`), 4-angle previews, and downloads.

## [0.3.0] — 2026-12-10
### Stade Brestois 29 — Zef le Pirate (`Zef_Le_Pirate_FM27.html`)
- Built **Zef le Pirate** (Club ID `2061`) with Breton striped marinière, over-the-bandana chunky braids, two-sheet closed `Prop_SB29_Flag` on `Rig_Hand_L`, `FlagWaveLeft` + `HasFlagProp: true`. Verified in-game in FM27.

## [0.2.0] — 2026-12-10
### Southend United Women — Rocksea the Seal (`Rocksea_The_Seal_FM27.html`)
- Built **Rocksea the Seal** (Club ID `2000370335`) with flush spherical-normal projected eyes, rounded pink nose, knitted blue/yellow scarf, headband bow, and pink trainers with ellipsoid-projected stripes. Verified in-game in FM27.

## [0.1.0] — 2026-12-09
### Southend United FC — Sammy the Shrimp (`Sammy_The_Shrimp_FM27.html`)
- Built **Sammy the Shrimp** (Club ID `714`) with 2026/27 Erreà `c2c` navy kit, D2 sleeve patch, upturned rostrum, `16/16` `FMMascotMod.dll` rig, and Zero-Pose `.GLB` exporter. Verified in-game in FM27.
