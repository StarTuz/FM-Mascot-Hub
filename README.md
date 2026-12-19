# FMMascot — Custom 3D Club Mascots & Local Unity Pipeline for FM26 / FM27 (`FMMascotMod`)

**Version:** `v1.1.0` (see [`VERSION`](./VERSION) and [`CHANGELOG.md`](./CHANGELOG.md))

End-to-end 3D mascot authoring, local Unity `6000.0.51f1` URP `.bundle` compilation, 4-angle runtime visual verification, and FM27 `mascot_mappings.json` management toolkit built for the Football Manager (`FM26` / `FM27`) **[FMMascotMod – Over 50 Living 3D Club Mascots for FM27 & FM26!](https://sortitoutsi.net/content/78459/fmmascotmod-over-50-living-3d-club-mascots)** BepInEx plugin (by Joni9).

### Built-In 3D Mascot Studios
- **Southend United FC** (Club ID `714`): **Sammy the Shrimp** — verified in-game in FM27
- **Southend United Women** (Club ID `2000370335`): **Rocksea the Seal** — verified in-game in FM27
- **Stade Brestois 29** (Club ID `2061`): **Zef le Pirate** (with double-sided `SB29` flag prop & `FlagWaveLeft`) — verified in-game in FM27
- **HB Køge** (Club ID `27035536`): **Svanen Svante** (black & sky-blue striped `KØGE·LIV` kit, tall swan neck, splayed 5-feather wing-hands, `MascotBirdWingFlap`) — verified in-game in FM27
- **🇩🇰 Danish Mascot Pack (31 Additional Clubs — 32 Danish Clubs Total)**: Interactive multi-club studio ([`Denmark_Mascots_FM27.html`](./Denmark_Mascots_FM27.html)) covering Superliga, 1st & 2nd Division clubs (`FCK`, `FCM`, `AGF`, `AaB`, `FCN`, `OB`, `Randers`, `Viborg`, `Silkeborg`, `Vejle`, `Lyngby`, `SønderjyskE`, `Horsens`, `Esbjerg`, `Kolding`, `Hobro`, `Fredericia`, `Hillerød`, `B.93`, `Næstved`, `Vendsyssel`, `Fremad Amager`, `Helsingør`, `AB`, `Brønshøj`, `BK Frem`, `Nykøbing`, `Skive`, `Holstebro`, `FA 2000`, `Taars-Ugilt`) — all 31 compiled & verified in Unity `6000.0.51f1` Forward+ URP. Pre-compiled **`Denmark_FM27_Mascot_Pack.zip`** is available on the [Releases](https://github.com/StarTuz/FM-Mascot-Hub/releases) page!
- **External Community `.glb` Support**: Build, verify, preview, download, and map any community `.glb` directly in the browser or CLI (e.g. `kiwikickers_mascot_kiwi_fm27_zeropose.bundle`).

---

## Requirements

| Component | Required For | Exact Requirement |
| :--- | :--- | :--- |
| **Python** | Web Hub (`studio_server.py`) & Binary Verifier (`verify_bundle.py`) | **Python 3.8+** — **standard library only** (zero `pip` packages required; `verify_bundle.py` includes a built-in pure-Python LZ4 decompressor). |
| **Web Browser** | 3D Mascot Studios & Hub UI | Any modern WebGL browser (Chrome, Firefox, Edge, Brave). Internet access on page load for CDN scripts (Tailwind CSS, Google Fonts, Three.js `r128`). |
| **Unity Editor** | Compiling `.GLB` → `.bundle` & 4-Angle URP Preview *(optional if only exporting `.GLB`)* | **Unity `6000.0.51f1`** (LTS Archive via Unity Hub, Free/Personal license works) + **Windows Build Support (Mono)** module (for Win64 `DXBC` AssetBundles). URP `17.0.4` and built-in modules resolve automatically from `UnityMascotBuilder/Packages/manifest.json`. |
| **OS & Shell** | `build_bundle.sh` & `preview_bundle.sh` | **Linux (`bash`, `realpath`, `grep`)** out of the box. For 4-angle GPU preview (`preview_bundle.sh`), an active `$DISPLAY` (X11/Wayland) or `xvfb-run` is required.<br>**Arch / Rolling Linux note**: Unity `6000.0.51f1` links against `libxml2.so.2` — install `libxml2-legacy` (or place `libxml2.so.2` in `UnityMascotBuilder/compat_lib/`; the scripts auto-detect Android NDK's `libxml2.so.2` if installed).<br>**Windows / macOS**: `studio_server.py`, `verify_bundle.py`, and the Unity C# Editor scripts (`BuildMascotBundle.cs`, `PreviewMascotBundle.cs`) are cross-platform; set `UNITY_BIN` & `FM_MASCOT_MOD_DIR` and invoke Unity CLI or **Tools → FMMascotMod** directly. |
| **Football Manager Mod** | In-Game Spawning & FM27 Mapping Manager *(optional for build-only use)* | **Football Manager 26 or 27** with **BepInEx (IL2CPP)**, **[FMMascotMod – Over 50 Living 3D Club Mascots for FM27 & FM26!](https://sortitoutsi.net/content/78459/fmmascotmod-over-50-living-3d-club-mascots)** (`v2.1.0+`, by Joni9), and a match ID-provider plugin such as **BassyBoy's `StadiumInjection`** (or `FMActionLink` — required so `FMMascotMod` receives live `HomeTeamId` / `AwayTeamId` / `StadiumId` instead of `-1`). Set `FM_MASCOT_MOD_DIR` if not using the default Steam Linux path. |

---

## 1. End-to-End Pipeline Architecture

```text
Three.js 3D Studio (*.html)  ──┐
  (Zero-Pose GLB Exporter)     ├──► studio_server.py (http://127.0.0.1:8765)
External Community .glb ───────┘         │
                                         ├──► build_bundle.sh
                                         │       └─ Unity 6000.0.51f1 Headless (BuildMascotBundle.cs)
                                         │            • Pure C# glTF 2.0 parser → URP/Lit Prefab
                                         │            • Win64 LZ4HC AssetBundle (.bundle)
                                         │            • verify_bundle.py (DXBC/URP/16-Rig binary check)
                                         │
                                         ├──► preview_bundle.sh
                                         │       └─ Unity 6000.0.51f1 Headless (PreviewMascotBundle.cs)
                                         │            • AssetBundle.LoadFromFile() runtime audit
                                         │            • 1536×1536 4-angle URP contact sheet PNG
                                         │
                                         └──► FM27 Mascot Mapping Manager (index.html + /api/mappings*)
                                                 • Copies .bundle → FMMascotMod/Mascots/
                                                 • Atomic save + .bak backup of mascot_mappings.json
                                                 • All 20 FMMascotMod.dll SignaturePoseType poses
                                                 • Discord-ready JSON snippet copy
```

---

## 2. Workspace Inventory

| File / Folder | Size | Club & ID | Purpose |
| :--- | :--- | :--- | :--- |
| [`Sammy_The_Shrimp_FM27.html`](./Sammy_The_Shrimp_FM27.html) | 105 KB | Southend United FC (`714`) | 3D studio & `.GLB`/`.OBJ`/`.bundle` exporter for **Sammy the Shrimp** (`36,496` verts, `59,004` tris, height `2.02m`). |
| [`Rocksea_The_Seal_FM27.html`](./Rocksea_The_Seal_FM27.html) | 128 KB | Southend United Women (`2000370335`) | 3D studio & `.GLB`/`.OBJ`/`.bundle` exporter for **Rocksea the Seal** (`45,320` verts, `72,588` tris, height `1.97m`). |
| [`Zef_Le_Pirate_FM27.html`](./Zef_Le_Pirate_FM27.html) | 123 KB | Stade Brestois 29 (`2061`) | 3D studio & `.GLB`/`.OBJ`/`.bundle` exporter for **Zef le Pirate** + `Prop_SB29_Flag` (`48,401` verts, `79,620` tris, body `1.94m`). |
| [`Svanen_Svante_FM27.html`](./Svanen_Svante_FM27.html) | 91 KB | HB Køge (`27035536`) | 3D studio & `.GLB`/`.OBJ`/`.bundle` exporter for **Svanen Svante** (`45,734` verts, `50,380` tris, height `1.98m`, `MascotBirdWingFlap`). |
| [`Denmark_Mascots_FM27.html`](./Denmark_Mascots_FM27.html), [`dk_clubs.js`](./dk_clubs.js) & [`dk_mascot_builder.js`](./dk_mascot_builder.js) | 71 KB | 31 Danish Clubs | Modular 31-club Danish Mascot Pack studio with 14 bespoke sculpted species, 2K club kits, and 1-click batch Zero-Pose `.GLB` exporter. |
| [`Mascot-Prompt-File.html`](./Mascot-Prompt-File.html) | 113 KB | Chemnitzer FC (Template) | Original "Malik" reference studio establishing the CDN setup, 2K canvas textures, `Rig_*` hierarchy, and Unity-clean `exportGLB()` pattern. |
| [`studio_server.py`](./studio_server.py) | 25 KB | All Clubs | Local HTTP server (`127.0.0.1:8765`) serving studios + Unity build/preview APIs + FM27 `mascot_mappings.json` read/write/install APIs. |
| [`index.html`](./index.html) | 62 KB | All Clubs | **FMMascot Studio & Unity Hub**: links all 4 studios, `.bundle` library with 4-angle thumbnails, external `.glb` builder, and full **FM27 Mascot Mapping Manager**. |
| [`bundle_bridge.js`](./bundle_bridge.js) | 24 KB | All Clubs | Shared browser bridge loaded in every mascot studio; injects **Build & Preview Unity .bundle**, **Unity .bundle Previewer**, **Build External .glb...**, **Inspect External .bundle...**, **⬇ Download .bundle**, and **Map in FM27 →** deep-link. |
| [`build_bundle.sh`](./build_bundle.sh) | 1.9 KB | CLI | One-command `.GLB` → Unity `6000.0.51f1` Win64 LZ4HC URP `.bundle` compiler + binary audit (`verify_bundle.py`). |
| [`preview_bundle.sh`](./preview_bundle.sh) | 2.0 KB | CLI | Runs `verify_bundle.py` + headless Unity `AssetBundle.LoadFromFile()` runtime audit + `1536×1536` 4-angle URP preview PNG renderer. |
| [`verify_bundle.py`](./verify_bundle.py) | 4.7 KB | CLI | Binary `UnityFS` / `SerializedFile` inspector asserting `6000.0.51f1`, `LZ4HC`, `Win64`, `URP/Lit`, `ForwardLit`/`UniversalForward` (`DXBC >= 2`), and `16/16 Rig_*`. |
| [`UnityMascotBuilder/`](./UnityMascotBuilder/Assets/Editor/) | Unity 6 URP | All Clubs | Headless Unity `6000.0.51f1` project (`com.unity.render-pipelines.universal: 17.0.4`) containing `BuildMascotBundle.cs` (37 KB), `PreviewMascotBundle.cs` (17 KB), and `compat_lib/libxml2.so.2`. |
| [`bundles/`](./bundles/) | 18 MB | Output | Compiled `.bundle` files, `.manifest` files, Unity build/preview logs, and `*_unity_preview.png` 4-angle sheets. |
| [`exports/`](./exports/) | Staging | Output | Intermediate Zero-Pose `.glb` files uploaded from browser studios or external uploads before Unity compilation. |
| [`VERSION`](./VERSION) & [`CHANGELOG.md`](./CHANGELOG.md) | Release | `v1.1.0` | Single-source-of-truth SemVer version read by `studio_server.py` (`/api/health` + Hub badge) and release history. |

All HTML studios are self-contained single-file apps loading **Tailwind CSS** (`cdn.tailwindcss.com`), **Google Fonts** (`Inter`, `Chakra Petch`), and **Three.js `r128`** (`three.min.js`, `OrbitControls.js`, `GLTFExporter.js`, `OBJExporter.js`), plus `<script src="bundle_bridge.js"></script>`.

---

## 3. `FMMascotMod.dll` Rig, `.GLB` & Unity `.bundle` Contract

### A. Coordinate System & Scene Isolation
- **Root Object**: `mascotRoot` (`THREE.Group`), oriented **`+Z` forward**, **`+Y` up**.
- **Environment Isolation**: Stadium pitch geometry (`environmentGroup`) is attached directly to `scene`, never to `mascotRoot`. `validateFM27Rig()` asserts `!mascotRoot.children.includes(environmentGroup)` so pitch meshes are never exported into `.GLB` or `.OBJ`.

### B. 16-Node Transform Hierarchy (`REQUIRED_RIG_NODES`)
Every mascot contains all 16 exact `Rig_*` node names under `mascotRoot` at export time:

```text
mascotRoot (+Z forward, +Y up)
└── Rig_Pelvis                  Sammy:(0,0.88,0)      | Rocksea:(0,0.84,0)      | Zef:(0,0.85,0)        | Svante:(0,0.80,0)
    ├── Rig_Torso               Sammy:(0,0.06,0)      | Rocksea:(0,0.055,0)     | Zef:(0,0.055,0)       | Svante:(0,0.05,0)
    │   ├── Rig_Head            Sammy:(0,0.72,0.02)   | Rocksea:(0,0.69,0.015)  | Zef:(0,0.68,0.015)    | Svante:(0,0.785,0.01)
    │   ├── Rig_Shoulder_L      Sammy:(0.242,0.48,0)  | Rocksea:(0.228,0.455,0) | Zef:(0.232,0.455,0)   | Svante:(0.275,0.415,0)
    │   │   └── Rig_Elbow_L     Sammy:(0,-0.27,0)     | Rocksea:(0,-0.25,0)     | Zef:(0,-0.255,0)      | Svante:(0,-0.22,0)
    │   │       └── Rig_Hand_L  Sammy:(0,-0.29,0)     | Rocksea:(0,-0.265,0)    | Zef:(0,-0.265,0) [+Flag] | Svante:(0,-0.215,0)
    │   └── Rig_Shoulder_R      Sammy:(-0.242,0.48,0) | Rocksea:(-0.228,0.455,0)| Zef:(-0.232,0.455,0)  | Svante:(-0.275,0.415,0)
    │       └── Rig_Elbow_R     Sammy:(0,-0.27,0)     | Rocksea:(0,-0.25,0)     | Zef:(0,-0.255,0)      | Svante:(0,-0.22,0)
    │           └── Rig_Hand_R  Sammy:(0,-0.29,0)     | Rocksea:(0,-0.265,0)    | Zef:(0,-0.265,0)      | Svante:(0,-0.215,0)
    ├── Rig_Hip_L               Sammy:(0.118,-0.08,0) | Rocksea:(0.114,-0.075,0)| Zef:(0.116,-0.075,0)  | Svante:(0.122,-0.085,0)
    │   └── Rig_Knee_L          Sammy:(0,-0.34,0)     | Rocksea:(0,-0.32,0)     | Zef:(0,-0.33,0)       | Svante:(0,-0.31,0)
    │       └── Rig_Ankle_L     Sammy:(0,-0.38,0)     | Rocksea:(0,-0.36,0)     | Zef:(0,-0.365,0)      | Svante:(0,-0.35,0)
    ├── Rig_Hip_R               Sammy:(-0.118,-0.08,0)| Rocksea:(-0.114,-0.075,0)| Zef:(-0.116,-0.075,0)| Svante:(-0.122,-0.085,0)
    │   └── Rig_Knee_R          Sammy:(0,-0.34,0)     | Rocksea:(0,-0.32,0)     | Zef:(0,-0.33,0)       | Svante:(0,-0.31,0)
    │       └── Rig_Ankle_R     Sammy:(0,-0.38,0)     | Rocksea:(0,-0.36,0)     | Zef:(0,-0.365,0)      | Svante:(0,-0.35,0)
    └── Rig_Tail                Sammy:(0,-0.06,-0.165)| Rocksea:(0,-0.06,-0.155)| Zef:(0,-0.06,-0.16)   | Svante:(0,-0.035,-0.235) [Tail Tuft]
```

### C. Ground Calibration & Clean `.GLB` Export
- **`calibrateFeetToGroundZero()`**: Resets via `applyZeroBindPose()` and shifts `shoeGroups` so soles rest strictly at `Y = 0.0000m` (`Math.abs(minY) < 0.001`).
- **`exportGLB()`**: Sets `isAnimating = false`, resets via `applyZeroBindPose()`, strips `mat.bumpMap` temporarily for clean Unity material slots, runs `THREE.GLTFExporter` with `{ binary: true }`, and restores bump maps and preview pose.

### D. Unity `.bundle` Binary Contract (Verified Against FM27 Runtime)
FM27 runs Unity `6000.3.18f1`; bundles built with Unity **`6000.0.51f1`** (with **Windows Build Support (Mono)** installed) are forward-compatible with both FM26 and FM27 when matching:
- **Container**: `UnityFS` format `8`, engine `6000.0.51f1`, `BuildAssetBundleOptions.ChunkBasedCompression` (`LZ4HC`, `compType = 3`)
- **SerializedFile**: `sf_ver = 22`, `BuildTarget.StandaloneWindows64` (`targetPlatform = 19`)
- **Asset Path**: `assets/importmascot/generated_<lowername>/<lowername>.prefab`
- **Shader & Pipeline**: Stock **`Universal Render Pipeline/Lit`** (`_BaseColor` in sRGB `.gamma`, `_BaseMap`, `_MainTex`) compiled with an active **`UniversalRenderPipelineAsset`** (`FM27_URP_Asset` + `FM27_URP_Renderer`, `ColorSpace.Linear`) so **`ForwardLit` / `UniversalForward`** DX11 passes (`DXBC chunks >= 2`) are retained in the bundle.

---

## 4. Mascot Architectures

### A. Sammy the Shrimp (`Sammy_The_Shrimp_FM27.html` — Southend United FC, ID `714`)
- **Kit & Plush**: 2K marbled navy Erreà front/back kit (`c2c`, SUFC crest, `SAMMY` / `1`, `EST. 1906`), 512px `D2 DESIGN & BUILD` sleeve patch, unified untinted salmon-pink `unifiedShrimpPlushMat` (`#f4bca8`, `#e3a28c`, `#fce0d6`).
- **Sculpting**: Compact teardrop cranium with rounded rear dome (`pearWidthFactor`, `crownShiftZ`, `backZScale`, piecewise `mapHeadY`/`invertHeadY0`), upturned rostrum (`noseOffsetAt`) with dorsal flaps, analytical `getHeadFrontZ()` surface-projected V-mouth & bilobed red tongue, bulging dome eyes, low-swept crown antennae, closed teardrop pincer mittens, blue/white striped trainers, and empty `Rig_Tail`.

### B. Rocksea the Seal (`Rocksea_The_Seal_FM27.html` — Southend United Women, ID `2000370335`)
- **Kit & Plush**: 2K Southend home kit (`ROCKSEA` / `1`), transparent shorts crest & Erreà badges, knitted royal blue & yellow striped scarf textures (`scarfCollarMat`, `scarfTailMat`), unified silver-grey `unifiedSealPlushMat` (`#9da5b0`, `#8b939f`, `#b2bac5`).
- **Sculpting**: Harbour-seal ovoid head with seamless Gaussian front muzzle & whisker pads (`deformHeadPoint`, `muzzleOffsetAt`), flush spherical-normal projected eyes (`headSurfPointWithNormal()` / `buildFlushHeadOval()`) with winged lashes & arched brows, rounded bubblegum-pink button nose, whisker dots + 3 curved whiskers per pad, tapered royal blue headband with off-center plush bow, chunky striped scarf + 9 fringe tassels (clear of `c2c`), 4-finger mittens, rolled royal blue socks, hot-pink trainers with forward black laces and flush ellipsoid-projected blue/yellow side stripes, and empty `Rig_Tail`.

### C. Zef le Pirate (`Zef_Le_Pirate_FM27.html` — Stade Brestois 29, ID `2061`)
- **Kit & Plush**: 2K Stade Brestois crimson (`#b91220`) & white Breton striped marinière (`ZEF` / `29` + SB29 crest), matched-scale 3/4 striped sleeves, `1024×256` crimson bandana with white `SB29` shield + crossed cutlasses (`drawBandanaPirateEmblem()`), `1024×1024` `SB29` flag texture (`generateSB29FlagTexture()`), unified peach `unifiedSkinPlushMat` (`#f0cfb8`), and black plush `unifiedHairMat`.
- **Sculpting**: Friendly wide head with flush superellipse cartoon eyes + pie-cut pupils (`buildFlushSuperellipse()`), cheek freckles, wide grin with white teeth and red tongue, full rounded black hair dome, gently sloping thick crimson bandana with flush rear knot/flaps, **chunky side braids originating over the outside of the bandana** (5 weave puffs + crimson tie + fanned tassels), continuous red baldric sash, cream-white knee-length shorts tucked inside the marinière hem, plump crimson slipper-boots, and empty `Rig_Tail`.
- **Flag Prop (`Prop_SB29_Flag` on `Rig_Hand_L`)**: Wooden pole angled cleanly above ground in Zero-Bind-Pose + **two-sheet closed rippling flag cloth** (reversed back winding & mirrored back UVs so text reads left-to-right on both sides in Unity) + live wind-flutter preview. Maps with `"SignaturePoseType": "FlagWaveLeft"` and `"HasFlagProp": true`.

### D. Svanen Svante (`Svanen_Svante_FM27.html` — HB Køge, ID `27035536`)
- **Kit & Plush**: 2K HB Køge alternating jet-black (`#10141c`) & sky-blue (`#0d91dc`) vertical striped kit (`KØGE·LIV` sponsor, black-bordered diamond HB Køge soaring-swan crest, `SVANTE` / `09` + `SVANER FLYER I FLOK` on back), matching striped short sleeves, and unified warm-cream `unifiedSwanPlushMat` (`#f3f1ea`).
- **Sculpting**: Tall seamless white swan neck (open-ended matching collar join + subtle front breathable costume mesh detail), smooth ovoid swan cranium, velvety black mute-swan forehead knob + winged eye lores + sleek lower-jaw rim, bright orange-red parametric spatula swan bill with dark nostrils, flush glossy black eyes with white rims & twin catchlights, **splayed 5-feather plush swan wing-hands** (paired with live `Bird Wing Flap` studio preview), plump white swan underbelly & upturned 3-lobe tail tuft on `Rig_Tail`, loose white plush legs, and bright orange 3-toed webbed swan feet (`ExtrudeGeometry` scalloped webbing + sculpted toe ridges). Maps with `"SignaturePoseType": "MascotBirdWingFlap"`.

---

## 5. Local Web Hub, Unity Bridge & REST API

Start the local server (bound strictly to `127.0.0.1`):
```bash
python3 studio_server.py
```

### Environment Variables
| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `PORT` | `8765` | Local HTTP listening port. |
| `UNITY_BIN` | `~/Unity/Hub/Editor/6000.0.51f1/Editor/Unity` | Path to Unity `6000.0.51f1` Editor binary. |
| `FM_MASCOT_MOD_DIR` | `~/.steam/steam/steamapps/common/Football Manager 27/BepInEx/plugins/FMMascotMod` | Path to FM27's `FMMascotMod` plugin directory (`Mascots/` + `mascot_mappings.json`). |

### REST Endpoints (`studio_server.py`)
| Method & Route | Purpose |
| :--- | :--- |
| `GET /api/health` | Returns Unity binary readiness, FM27 mod directory status, busy lock state, and compiled local `.bundle` list (with `installed` & `mapped` status). |
| `GET /api/bundles` | Returns local compiled bundles in `bundles/` with preview URLs and FM27 installation/mapping metadata. |
| `POST /api/build-bundle?name=<stem>` | Accepts raw binary `.glb` body, saves to `exports/<stem>.glb`, compiles via `build_bundle.sh`, runs `preview_bundle.sh`, and returns audit logs + bundle/preview URLs. |
| `POST /api/preview-bundle?name=<stem>` | Accepts either an uploaded `.bundle` body or empty body (re-rendering an existing `bundles/<stem>.bundle`), runs `preview_bundle.sh`, and returns audit log + preview PNG URL. |
| `GET /api/mappings` | Reads FM27 `mascot_mappings.json`, lists `FMMascotMod/Mascots/` + local `bundles/`, identifies unmapped bundles, and returns all 20 `SignaturePoseType` definitions. |
| `POST /api/mappings/save` | Validates and saves (insert or update by `index`) a mapping entry into `mascot_mappings.json` (creating `.bak` backup + atomic rename + compact 3-float arrays), optionally copying the local `.bundle` into `FMMascotMod/Mascots/`. |
| `POST /api/mappings/delete` | Removes a mapping entry by `index` from `mascot_mappings.json` (with `.bak` backup; never deletes `.bundle` files). |
| `POST /api/bundles/install` | Copies a single locally compiled `.bundle` from `bundles/` into `FMMascotMod/Mascots/`. |

### Web UI Workflow (`http://localhost:8765/`)
- **Studio Hub (`index.html`)**: Launch any of the 4 studios, upload external community `.glb` files via **Build External .glb → .bundle...**, inspect 4-angle URP preview cards (`✓ Installed` / `Local Only` & `Mapped` / `Unmapped` badges), download `.bundle` files, or click **Map in FM27** / **Edit Mapping**.
- **In-Studio Unity Modal (`bundle_bridge.js`)**: Every studio includes **Build & Preview Unity .bundle** and **Unity .bundle Previewer** buttons, plus **Build External .glb...**, **Inspect External .bundle...**, **⬇ Download .bundle**, and **Map in FM27 →** (deep-links to `/?map=<bundleFile>#mapping-manager`).
- **FM27 Mascot Mapping Manager (`http://localhost:8765/#mapping-manager`)**:
  - **Unmapped Quick-Pick Strip**: Replaces CLI `MASCOTMAPPING.py` visually — lists every unmapped `.bundle` from both `bundles/` and `FMMascotMod/Mascots/`.
  - **All 20 `SignaturePoseType` Poses** with hints, smart `HasFlagProp` auto-toggle for `FlagWave*`, `CustomBones` angle controls, collapsible pitch coordinates/scale, live **Discord-ready JSON preview + Copy JSON Snippet**, and searchable/filterable table of all installed FM27 mappings.

---

## 6. `FMMascotMod.dll` `mascot_mappings.json` Schema & All 20 `SignaturePoseType` Poses

### Entry Schema (Compact Single-Line Coordinate Format)
```json
{
  "TeamName": "HB Køge (Svanen Svante)",
  "TeamId": 27035536,
  "StadiumId": 0,
  "BundleFile": "hbkoge_svanen_svante_fm27_zeropose.bundle",
  "PrefabName": "",
  "Scale": 1.05,
  "SidelinePos": [ -36.5, 0.0, -20.0 ],
  "PatrolTargetPos": [ -35.0, 0.0, -5.0 ],
  "CenterShowPos": [ -6.0, 0.0, 0.0 ],
  "RotationOffsetY": 0.0,
  "SignaturePoseType": "MascotBirdWingFlap",
  "HasFlagProp": false
}
```
*(Optional fields also parsed by `FMMascotMod.dll` and preserved/supported by `studio_server.py`: `TribunePos`, plus `CustomPoseWaveSpeed`, `CustomPoseTorso`, `CustomPoseHead`, `CustomPoseShoulderL`, `CustomPoseElbowL`, `CustomPoseShoulderR`, `CustomPoseElbowR`, `CustomPoseWaveAmpL`, `CustomPoseWaveAmpR` when `SignaturePoseType` is `"CustomBones"`.)*

### Authoritative `SignaturePoseType` Values (Extracted from `FMMascotMod.dll`)
| `SignaturePoseType` | Description / Typical Use |
| :--- | :--- |
| `None` | Default animations (or built-in club-name auto-match). |
| `MascotBirdWingFlap` | Bird wing-flapping pose (eagles, swans, kiwis, magpies, bees). |
| `FlagWave` | General flag-waving pose (use with `HasFlagProp: true`). |
| `FlagWaveLeft` | Left-hand flag wave (`Prop_*Flag*` on `Rig_Hand_L`, e.g. Zef le Pirate). |
| `FlagWaveRight` | Right-hand flag wave (`Prop_*Flag*` on `Rig_Hand_R`, e.g. Erwin, Nettuno). |
| `FlagWaveBoth` | Two-handed flag wave (`HasFlagProp: true`). |
| `MuscleFlex` | Double biceps flex celebration. |
| `LionRoarClaws` | Fierce lion roar with raised claws. |
| `WolfHowlGladiator` | Wolf howl / gladiator salute. |
| `BullChargeHorns` | Head-down bull charge / horns pose. |
| `CrocSnapChomp` | Crocodile snapping / chomping pose (e.g. Fritzle). |
| `DinoStompRoar` | Heavy dinosaur stomp & roar (e.g. Gunnersaurus, Dino Hermann). |
| `FoalGallopPrance` | Prancing foal / horse gallop (e.g. Jünter, Jay). |
| `CrossedHammers` | Crossed arms / hammers salute (e.g. Hammerhead). |
| `RoyalBow` | Theatrical royal bow to the crowd. |
| `LocomotiveChug` | Train-arm locomotive chug pump (e.g. Lokki). |
| `SubmarinePeriscope` | Hand-shielded periscope scan (e.g. Groguet). |
| `HaalandZenHover` | Meditating zen hover pose (e.g. Moonchester). |
| `HorrorSunFreakout` | Chaotic frantic arm-flail freakout (e.g. Kingsley). |
| `CustomBones` | Custom procedural pose driven by `CustomPose*` bone angle & wave fields. |

---

## 7. CLI Reference (Headless Unity Compiler & Verifier)

```bash
# 1. Compile any Zero-Pose .GLB into a verified Win64 URP .bundle (~25s warm)
./build_bundle.sh /path/to/Mascot_ZeroPose.glb [optional_bundle_name]

# 2. Verify binary contract + render 1536x1536 4-angle Unity URP contact sheet PNG (~13s)
./preview_bundle.sh ./bundles/<name>.bundle

# 3. Fast binary-only contract check (<1s, no Unity launch)
python3 verify_bundle.py ./bundles/<name>.bundle
```
*(Interactive Unity Editor option: open `UnityMascotBuilder/` in Unity Hub `6000.0.51f1` and run **Tools → FMMascotMod → Preview .bundle in Scene...** to orbit any `.bundle` interactively inside Unity.)*

---

## 8. Engineering Lessons Learned & Troubleshooting

1. **Three.js `r128` sRGB vs. Linear Colors**: With `renderer.outputEncoding = THREE.sRGBEncoding`, wrap every solid hex color on `MeshStandardMaterial` in `srgbColor(hex)` (`.convertSRGBToLinear()`) so viewport colors and exported glTF `baseColorFactor` values aren't washed out.
2. **Never Tint on Top of Colored Plush Textures**: Share a single untinted `MeshStandardMaterial` (`color: 0xffffff`, canvas map provides the base color) across matching head, neck, snout/muzzle, and limb parts for seamless shading.
3. **Active URP Pipeline Asset Prevents Bright-Pink (Magenta) Mascots in FM27**: If `GraphicsSettings.defaultRenderPipeline` is unset when Unity builds an AssetBundle, Unity strips `UniversalForward` / `ForwardLit` shader passes (`DXBC chunks: 1`), causing mascots to render bright magenta in FM27. `BuildMascotBundle.cs` automatically creates/assigns `FM27_URP_Asset` + `FM27_URP_Renderer` (`ColorSpace.Linear`), forces rebuild (`ForceRebuildAssetBundle`), and `verify_bundle.py` asserts `ForwardLit`/`UniversalForward` + `DXBC >= 2`.
4. **Win64 DXBC Shaders During Linux Unity 4-Angle Preview**: Win64 `.bundle` files embed DX11 `DXBC` bytecode, which Linux Unity Vulkan cannot render directly even when `shader.isSupported` reports `true`. `PreviewMascotBundle.cs` checks `origMat.shader.name == "Universal Render Pipeline/Lit"` first, rebinds the in-memory Linux preview clone to local `Universal Render Pipeline/Lit`, and runs a 1-frame warm-up `cam.Render()`.
5. **Arch / Rolling Linux `libxml2.so.2` Compatibility**: Unity `6000.0.51f1` links against `libxml2.so.2`, whereas modern Arch ships `libxml2.so.16`. `build_bundle.sh` and `preview_bundle.sh` automatically prepend `UnityMascotBuilder/compat_lib/` (containing an isolated `libxml2.so.2` symlink) to `LD_LIBRARY_PATH`.
6. **Guard `animate()` Against Overwriting `Zero-Bind-Pose` During `.GLB` Export**: Always write `if (isAnimating) applyPoseAtTime(t);` inside `animate()`. Calling `applyPoseAtTime(t)` unconditionally causes `requestAnimationFrame` to overwrite `applyZeroBindPose()` back to the active preview pose during the 60ms `exportGLB()` / `bundle_bridge.js` timeout.
7. **Clamp Fractional `Math.pow()` Bases in Procedural Geometry**: Floating-point rounding on `SphereGeometry` poles (e.g. `sz = -1.0000001`) yields `t < 0`, causing `Math.pow(t, 1.35)` to produce `NaN` vertices and Three.js `computeBoundingSphere` warnings. Always clamp `t = Math.max(0, Math.min(1, ...))`.
8. **Avoid Mid-Neck Dark Seams Between `Rig_Torso` and `Rig_Head`**: Use `openEnded = true` on meeting neck cylinders with matched join radii and an internal spherical pivot blend cap (`neckPivotCap`) tucked strictly inside.
9. **Prevent Torso & Shorts Waistband Z-Fighting**: Keep inner torso core cylinders strictly smaller than outer jersey shells, and tuck top shorts waistbands inside draped shirt hems.
10. **Flush Surface-Projected Facial Features & Shoe Stripes**: Use exact spherical surface-normal radial discs (`headSurfPointWithNormal()`) for flush felt/glossy mascot eyes, brows, and lores, and ellipsoid-projected subdivided planes (checking `(dP/du) × (dP/dv)` triangle winding per side) for shoe accent stripes.
11. **Two-Sheet Closed Cloth Meshes for Handheld Flags**: Build flags as front + back sheets (`±halfThick`) with reversed back triangle winding and mirrored back UVs so flag text reads cleanly on both sides under single-sided Unity shaders.
12. **Keep All 16 `Rig_*` Nodes Present**: Even when a mascot has no visible tail, retain an empty `THREE.Group()` named `Rig_Tail` under `Rig_Pelvis` so `FMMascotMod.dll` passes `16/16` rig validation cleanly.
13. **`HomeTeamId=-1, AwayTeamId=-1, StadiumId=-1` in `BepInEx/LogOutput.log`**: Note that `-1, -1, -1` always prints once on the pre-match menu/dressing room. If it *stays* `-1` during a live 3D match (preventing spawns under `StrictIdMatchOnly = true`), install **BassyBoy's `StadiumInjection`** (even without custom stadiums) or `FMActionLink` — `FMMascotMod` v2.1.0 reads live match IDs via `TryDetectMatchIdsFromScene()` from those companion plugins.
14. **Preventing Dark / Shadowed Mascots in FM27 Stadiums (`v1.0.1`)**: FM27 renders stadiums in **URP Forward+ with Reflection Probes**. Building with legacy `Forward` strips `FORWARD_PLUS` & `_GlossyEnvironmentCubeMap` shader variants, causing mascots to crush dark in stadium shade. `BuildMascotBundle.cs` enforces `RenderingMode.ForwardPlus` + Reflection Probe Blending/Box Projection + Soft/Additional Shadows on `FM27_URP_Asset`, and matches official `FMMascotMod` plush lighting (`Metallic=0`, `Smoothness=0.12`, `_SPECULARHIGHLIGHTS_OFF`, `_DOUBLESIDED_ON`, and `_EmissionColor = baseColor * 0.18` with `_EmissionMap = _BaseMap`).

---

## 9. Verified Custom Mappings in FM27

Verified in-game in Football Manager 27 (`FMMascotMod v2.1.0`):
- **`714`** — *Southend (Sammy the Shrimp)* → `southend_sammy_the_shrimp_fm27_zeropose.bundle` (`SignaturePoseType: "None"`)
- **`2000370335`** — *Southend Women (Rocksea the Seal)* → `southend_rocksea_the_seal_fm27_zeropose.bundle` (`SignaturePoseType: "None"`)
- **`2061`** — *Stade Brestois 29 (Zef le Pirate)* → `brest_zef_le_pirate_fm27_zeropose.bundle` (`SignaturePoseType: "FlagWaveLeft"`, `HasFlagProp: true`)
- **`27035536`** — *HB Køge (Svanen Svante)* → `hbkoge_svanen_svante_fm27_zeropose.bundle` (`SignaturePoseType: "MascotBirdWingFlap"`)

Additional community `.glb` verified through the Unity compiler & 4-angle previewer:
- **`91148598`** — *Kiwi Kickers (Kiwi)* → `kiwikickers_mascot_kiwi_fm27_zeropose.bundle` (`SignaturePoseType: "MascotBirdWingFlap"`)

Verify after launching Football Manager in `BepInEx/LogOutput.log`:
```text
[Info   :FMMascotMod] Loaded 58 mascot mapping(s) from mascot_mappings.json.
```

---

## 10. License, Credits & Disclaimer

- **Software License**: The code and tooling in this repository are released under the **[MIT License](./LICENSE)**.
- **Credits**: Built as a community companion to **[FMMascotMod – Over 50 Living 3D Club Mascots for FM27 & FM26!](https://sortitoutsi.net/content/78459/fmmascotmod-over-50-living-3d-club-mascots)** by **Joni9**. `Mascot-Prompt-File.html` is derived from Joni9's original `Make-your-own-Mascot` rig template.
- **Trademarks & Fan-Content Disclaimer**: This is an unofficial, non-commercial fan modding toolkit. All football club names, crests, kits, sponsors, and real-world mascot likenesses (including Southend United FC, Stade Brestois 29, HB Køge, and Football Manager / Sports Interactive) remain the trademarks and intellectual property of their respective owners. The MIT License applies solely to the software/code in this repository and does not grant rights to any third-party trademarks or club branding.
