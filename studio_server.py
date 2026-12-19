#!/usr/bin/env python3
"""
FMMascot Studio Local Server (http://localhost:8765)
Serves the Three.js mascot studios, exposes local Unity 6000.0.51f1
.GLB -> .bundle build & 4-angle URP preview endpoints, and manages
FM27 FMMascotMod/mascot_mappings.json + Mascots/ bundle installation.
"""
import json
import os
import re
import shutil
import subprocess
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
VERSION_FILE = os.path.join(ROOT_DIR, "VERSION")
try:
    with open(VERSION_FILE, "r", encoding="utf-8") as _vf:
        APP_VERSION = _vf.read().strip() or "1.0.0"
except OSError:
    APP_VERSION = "1.0.0"
BUNDLES_DIR = os.path.join(ROOT_DIR, "bundles")
EXPORTS_DIR = os.path.join(ROOT_DIR, "exports")
BUILD_SCRIPT = os.path.join(ROOT_DIR, "build_bundle.sh")
PREVIEW_SCRIPT = os.path.join(ROOT_DIR, "preview_bundle.sh")
UNITY_BIN = os.environ.get(
    "UNITY_BIN",
    os.path.expanduser("~/Unity/Hub/Editor/6000.0.51f1/Editor/Unity"),
)
FM_MOD_DIR = os.environ.get(
    "FM_MASCOT_MOD_DIR",
    os.path.expanduser(
        "~/.steam/steam/steamapps/common/Football Manager 27/BepInEx/plugins/FMMascotMod"
    ),
)
FM_MASCOTS_DIR = os.path.join(FM_MOD_DIR, "Mascots")
FM_MAPPINGS_PATH = os.path.join(FM_MOD_DIR, "mascot_mappings.json")
IGNORE_BUNDLES = {"default.bundle"}

# Authoritative SignaturePoseType values extracted from FMMascotMod.dll
SIGNATURE_POSES = [
    {"value": "None", "label": "None (Default / Auto)", "hint": "No forced signature pose; mod uses standard animations or club-name auto-match.", "flagHint": False},
    {"value": "MascotBirdWingFlap", "label": "MascotBirdWingFlap", "hint": "Flapping wings pose for birds, eagles, kiwis, magpies, and winged mascots.", "flagHint": False},
    {"value": "FlagWave", "label": "FlagWave", "hint": "General flag-waving celebration pose (use with HasFlagProp).", "flagHint": True},
    {"value": "FlagWaveLeft", "label": "FlagWaveLeft", "hint": "Left-hand flag-waving pose (for Prop_*Flag* attached to Rig_Hand_L).", "flagHint": True},
    {"value": "FlagWaveRight", "label": "FlagWaveRight", "hint": "Right-hand flag-waving pose (for Prop_*Flag* attached to Rig_Hand_R).", "flagHint": True},
    {"value": "FlagWaveBoth", "label": "FlagWaveBoth", "hint": "Two-handed flag-waving pose (use with HasFlagProp).", "flagHint": True},
    {"value": "MuscleFlex", "label": "MuscleFlex", "hint": "Double biceps flex celebration pose.", "flagHint": False},
    {"value": "LionRoarClaws", "label": "LionRoarClaws", "hint": "Fierce lion roar with raised claws.", "flagHint": False},
    {"value": "WolfHowlGladiator", "label": "WolfHowlGladiator", "hint": "Howling wolf / gladiator salute pose.", "flagHint": False},
    {"value": "BullChargeHorns", "label": "BullChargeHorns", "hint": "Head-down bull charge / horns pose.", "flagHint": False},
    {"value": "CrocSnapChomp", "label": "CrocSnapChomp", "hint": "Crocodile snapping / chomping pose (e.g. Fritzle).", "flagHint": False},
    {"value": "DinoStompRoar", "label": "DinoStompRoar", "hint": "Heavy dinosaur stomp & roar (e.g. Gunnersaurus, Dino Hermann).", "flagHint": False},
    {"value": "FoalGallopPrance", "label": "FoalGallopPrance", "hint": "Prancing foal / horse gallop (e.g. Jünter, Jay).", "flagHint": False},
    {"value": "CrossedHammers", "label": "CrossedHammers", "hint": "Crossed arms / hammers salute (e.g. Hammerhead).", "flagHint": False},
    {"value": "RoyalBow", "label": "RoyalBow", "hint": "Theatrical royal bow to the crowd.", "flagHint": False},
    {"value": "LocomotiveChug", "label": "LocomotiveChug", "hint": "Train-arm locomotive chug pump (e.g. Lokki).", "flagHint": False},
    {"value": "SubmarinePeriscope", "label": "SubmarinePeriscope", "hint": "Hand-shielded periscope scan (e.g. Groguet).", "flagHint": False},
    {"value": "HaalandZenHover", "label": "HaalandZenHover", "hint": "Meditating zen hover pose (e.g. Moonchester).", "flagHint": False},
    {"value": "HorrorSunFreakout", "label": "HorrorSunFreakout", "hint": "Chaotic frantic arm-flail freakout (e.g. Kingsley).", "flagHint": False},
    {"value": "CustomBones", "label": "CustomBones", "hint": "Custom procedural pose driven by CustomPose* bone angle & wave fields.", "flagHint": False},
]
VALID_POSE_VALUES = {p["value"] for p in SIGNATURE_POSES}

CUSTOM_POSE_VEC3_KEYS = [
    "CustomPoseTorso",
    "CustomPoseHead",
    "CustomPoseShoulderL",
    "CustomPoseElbowL",
    "CustomPoseShoulderR",
    "CustomPoseElbowR",
    "CustomPoseWaveAmpL",
    "CustomPoseWaveAmpR",
]

DEFAULT_SIDELINE_POS = [-36.5, 0.0, -20.0]
DEFAULT_PATROL_POS = [-35.0, 0.0, -5.0]
DEFAULT_CENTER_POS = [-6.0, 0.0, 0.0]

UNITY_LOCK = threading.Lock()
MAPPING_LOCK = threading.Lock()


def sanitize_name(raw: str) -> str:
    raw = (raw or "").strip().lower()
    raw = re.sub(r"\.(glb|bundle)$", "", raw)
    safe = re.sub(r"[^a-z0-9_]+", "_", raw).strip("_")
    return safe or f"mascot_{int(time.time())}"


def safe_bundle_filename(raw: str) -> str:
    fn = (raw or "").strip()
    if not fn or "/" in fn or "\\" in fn or ".." in fn:
        raise ValueError("Invalid bundle filename.")
    if not fn.lower().endswith(".bundle"):
        raise ValueError("BundleFile must end with .bundle")
    return os.path.basename(fn)


def parse_vec3(val, default):
    if isinstance(val, (list, tuple)) and len(val) == 3:
        try:
            return [round(float(x), 4) for x in val]
        except (TypeError, ValueError):
            pass
    return list(default)


def parse_int(val, default=0):
    if val is None or val == "":
        return default
    try:
        return int(val)
    except (TypeError, ValueError):
        return default


def parse_float(val, default=0.0):
    if val is None or val == "":
        return default
    try:
        return round(float(val), 4)
    except (TypeError, ValueError):
        return default


def load_mappings_file():
    """Loads mascot_mappings.json using the same sanitizer as MASCOTMAPPING.py."""
    if not os.path.isfile(FM_MAPPINGS_PATH):
        return []
    with open(FM_MAPPINGS_PATH, "r", encoding="utf-8") as f:
        raw = f.read().strip()
    if not raw:
        return []
    sanitized = re.sub(r":\s*,", ": 0,", raw)
    sanitized = re.sub(r",\s*([\]\}])", r"\1", sanitized)
    data = json.loads(sanitized)
    return data if isinstance(data, list) else []


def format_mappings_json(mappings) -> str:
    """Formats JSON with compact single-line 3-float arrays matching MASCOTMAPPING.py."""
    raw_json = json.dumps(mappings, indent=2, ensure_ascii=False)

    def compact_array(match):
        nums = [x.strip() for x in match.group(1).split(",")]
        return f"[ {', '.join(nums)} ]"

    compact_json = re.sub(
        r"\[\s*\n\s*(-?[0-9.]+,\s*\n\s*-?[0-9.]+,\s*\n\s*-?[0-9.]+)\s*\n\s*\]",
        compact_array,
        raw_json,
    )
    return compact_json + "\n"


def save_mappings_file(mappings):
    """Backs up mascot_mappings.json to .bak, writes atomically, and verifies JSON."""
    if not os.path.isdir(FM_MOD_DIR):
        raise FileNotFoundError(f"FMMascotMod folder not found: {FM_MOD_DIR}")
    formatted = format_mappings_json(mappings)
    # Verify serialized string parses cleanly before touching disk
    parsed = json.loads(formatted)
    if not isinstance(parsed, list):
        raise ValueError("Serialized mappings must be a JSON array.")

    if os.path.isfile(FM_MAPPINGS_PATH):
        shutil.copy2(FM_MAPPINGS_PATH, FM_MAPPINGS_PATH + ".bak")

    tmp_path = FM_MAPPINGS_PATH + ".tmp"
    with open(tmp_path, "w", encoding="utf-8") as f:
        f.write(formatted)
    os.replace(tmp_path, FM_MAPPINGS_PATH)


def normalize_mapping_entry(raw: dict, existing: dict = None) -> dict:
    if not isinstance(raw, dict):
        raise ValueError("Mapping entry must be a JSON object.")

    team_name = str(raw.get("TeamName", "")).strip()
    if not team_name:
        raise ValueError("TeamName is required.")

    bundle_file = safe_bundle_filename(raw.get("BundleFile", ""))
    pose = str(raw.get("SignaturePoseType") or "None").strip() or "None"
    if pose not in VALID_POSE_VALUES:
        raise ValueError(f"Unsupported SignaturePoseType: {pose}")

    entry = {
        "TeamName": team_name,
        "TeamId": parse_int(raw.get("TeamId"), 0),
        "StadiumId": parse_int(raw.get("StadiumId"), 0),
        "BundleFile": bundle_file,
        "PrefabName": str(raw.get("PrefabName") or "").strip(),
        "Scale": parse_float(raw.get("Scale"), 1.05),
        "SidelinePos": parse_vec3(raw.get("SidelinePos"), DEFAULT_SIDELINE_POS),
        "PatrolTargetPos": parse_vec3(raw.get("PatrolTargetPos"), DEFAULT_PATROL_POS),
        "CenterShowPos": parse_vec3(raw.get("CenterShowPos"), DEFAULT_CENTER_POS),
        "RotationOffsetY": parse_float(raw.get("RotationOffsetY"), 0.0),
        "SignaturePoseType": pose,
        "HasFlagProp": bool(raw.get("HasFlagProp", False)),
    }

    # Preserve TribunePos if present in either payload or existing entry
    if "TribunePos" in raw and raw["TribunePos"] is not None:
        entry["TribunePos"] = parse_vec3(raw["TribunePos"], [0.0, 0.0, 0.0])
    elif existing and "TribunePos" in existing:
        entry["TribunePos"] = existing["TribunePos"]

    # Include CustomPose* fields only when CustomBones is selected
    if pose == "CustomBones":
        entry["CustomPoseWaveSpeed"] = parse_float(raw.get("CustomPoseWaveSpeed"), 4.0)
        for k in CUSTOM_POSE_VEC3_KEYS:
            if k in raw and raw[k] is not None:
                entry[k] = parse_vec3(raw[k], [0.0, 0.0, 0.0])
            elif existing and k in existing:
                entry[k] = existing[k]

    # Preserve any other unrecognized keys from existing entry so we never drop mod data
    if existing:
        known = set(entry.keys()) | set(CUSTOM_POSE_VEC3_KEYS) | {"CustomPoseWaveSpeed"}
        for k, v in existing.items():
            if k not in known:
                entry[k] = v

    return entry


def list_installed_bundles():
    if not os.path.isdir(FM_MASCOTS_DIR):
        return []
    return sorted(
        [
            f
            for f in os.listdir(FM_MASCOTS_DIR)
            if f.lower().endswith(".bundle") and f.lower() not in IGNORE_BUNDLES
        ],
        key=lambda s: s.lower(),
    )


def list_bundles():
    os.makedirs(BUNDLES_DIR, exist_ok=True)
    installed_set = {f.lower() for f in list_installed_bundles()}
    mapped_by_file = {}
    if os.path.isfile(FM_MAPPINGS_PATH):
        try:
            for idx, m in enumerate(load_mappings_file()):
                bf = str(m.get("BundleFile", "")).strip().lower()
                if bf:
                    mapped_by_file.setdefault(bf, []).append({
                        "index": idx,
                        "teamName": m.get("TeamName", ""),
                        "teamId": m.get("TeamId", 0),
                        "stadiumId": m.get("StadiumId", 0),
                        "pose": m.get("SignaturePoseType", "None"),
                    })
        except Exception:
            pass

    items = []
    for fn in sorted(os.listdir(BUNDLES_DIR)):
        if not fn.endswith(".bundle"):
            continue
        full = os.path.join(BUNDLES_DIR, fn)
        stem = fn[:-7]
        preview_fn = f"{stem}_unity_preview.png"
        preview_full = os.path.join(BUNDLES_DIR, preview_fn)
        st = os.stat(full)
        mapped_entries = mapped_by_file.get(fn.lower(), [])
        items.append({
            "name": stem,
            "file": fn,
            "size": st.st_size,
            "mtime": int(st.st_mtime),
            "bundleUrl": f"/bundles/{fn}",
            "hasPreview": os.path.isfile(preview_full),
            "previewUrl": f"/bundles/{preview_fn}?t={int(os.stat(preview_full).st_mtime)}"
            if os.path.isfile(preview_full)
            else None,
            "installed": fn.lower() in installed_set,
            "mapped": len(mapped_entries) > 0,
            "mappedEntries": mapped_entries,
        })
    return items


def get_mappings_payload():
    mod_dir_found = os.path.isdir(FM_MOD_DIR) and os.path.isdir(FM_MASCOTS_DIR)
    mappings = load_mappings_file() if mod_dir_found else []
    installed = list_installed_bundles() if mod_dir_found else []
    local_bundles = list_bundles()

    mapped_lower = {
        str(entry.get("BundleFile", "")).strip().lower()
        for entry in mappings
        if entry.get("BundleFile")
    }
    installed_lower = {f.lower() for f in installed}

    unmapped_installed = [f for f in installed if f.lower() not in mapped_lower]
    unmapped_local = [
        b["file"]
        for b in local_bundles
        if b["file"].lower() not in mapped_lower and b["file"].lower() not in installed_lower
    ]

    return {
        "ok": True,
        "version": APP_VERSION,
        "modDirFound": mod_dir_found,
        "modDir": FM_MOD_DIR,
        "mascotsDir": FM_MASCOTS_DIR,
        "mappingsPath": FM_MAPPINGS_PATH,
        "mappings": mappings,
        "installedBundles": installed,
        "unmappedInstalledBundles": unmapped_installed,
        "unmappedLocalBundles": unmapped_local,
        "localBundles": local_bundles,
        "signaturePoses": SIGNATURE_POSES,
    }


class StudioHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT_DIR, **kwargs)

    def log_message(self, fmt, *args):
        print(f"[StudioServer] {self.address_string()} - {fmt % args}", flush=True)

    def send_json(self, payload: dict, status: int = 200):
        body = json.dumps(payload, indent=2, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def end_headers(self):
        # Prevent stale caching on preview PNGs and HTML studios
        if self.path.startswith("/bundles/") or self.path.endswith(".html") or self.path.endswith(".js"):
            self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/health":
            return self.send_json({
                "ok": True,
                "version": APP_VERSION,
                "unityReady": os.path.isfile(UNITY_BIN) and os.access(UNITY_BIN, os.X_OK),
                "modDirFound": os.path.isdir(FM_MOD_DIR) and os.path.isdir(FM_MASCOTS_DIR),
                "busy": UNITY_LOCK.locked(),
                "bundles": list_bundles(),
            })
        if parsed.path == "/api/bundles":
            return self.send_json({"ok": True, "bundles": list_bundles()})
        if parsed.path == "/api/mappings":
            try:
                with MAPPING_LOCK:
                    return self.send_json(get_mappings_payload())
            except Exception as err:
                return self.send_json({"ok": False, "error": str(err)}, status=500)
        return super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)
        qs = parse_qs(parsed.query)
        content_len = int(self.headers.get("Content-Length", "0"))
        body = self.rfile.read(content_len) if content_len > 0 else b""

        if parsed.path == "/api/build-bundle":
            return self.handle_build_bundle(qs, body)
        if parsed.path == "/api/save-glb":
            return self.handle_save_glb(qs, body)
        if parsed.path == "/api/preview-bundle":
            return self.handle_preview_bundle(qs, body)
        if parsed.path == "/api/mappings/save":
            return self.handle_save_mapping(body)
        if parsed.path == "/api/mappings/delete":
            return self.handle_delete_mapping(body)
        if parsed.path == "/api/bundles/install":
            return self.handle_install_bundle(body)

        return self.send_json({"ok": False, "error": f"Unknown endpoint: {parsed.path}"}, status=404)

    def handle_save_mapping(self, body: bytes):
        try:
            payload = json.loads(body.decode("utf-8"))
        except Exception as err:
            return self.send_json({"ok": False, "error": f"Invalid JSON body: {err}"}, status=400)

        with MAPPING_LOCK:
            if not (os.path.isdir(FM_MOD_DIR) and os.path.isdir(FM_MASCOTS_DIR)):
                return self.send_json(
                    {"ok": False, "error": f"FM27 FMMascotMod folder not found at {FM_MOD_DIR}"},
                    status=404,
                )
            try:
                mappings = load_mappings_file()
                idx = payload.get("index")
                existing = None
                if isinstance(idx, int) and 0 <= idx < len(mappings):
                    existing = mappings[idx]
                else:
                    idx = None

                entry = normalize_mapping_entry(payload.get("entry"), existing=existing)

                install_from_local = bool(payload.get("installFromLocal", False))
                installed_copied = False
                local_src = os.path.join(BUNDLES_DIR, entry["BundleFile"])
                dst_path = os.path.join(FM_MASCOTS_DIR, entry["BundleFile"])
                if install_from_local and os.path.isfile(local_src):
                    shutil.copy2(local_src, dst_path)
                    installed_copied = True

                if idx is not None:
                    mappings[idx] = entry
                    saved_index = idx
                else:
                    mappings.append(entry)
                    saved_index = len(mappings) - 1

                save_mappings_file(mappings)
                resp = get_mappings_payload()
                resp.update({
                    "savedIndex": saved_index,
                    "installedCopied": installed_copied,
                    "entry": entry,
                })
                return self.send_json(resp)
            except ValueError as err:
                return self.send_json({"ok": False, "error": str(err)}, status=400)
            except Exception as err:
                return self.send_json({"ok": False, "error": str(err)}, status=500)

    def handle_delete_mapping(self, body: bytes):
        try:
            payload = json.loads(body.decode("utf-8"))
            idx = int(payload.get("index"))
        except Exception:
            return self.send_json({"ok": False, "error": "Valid integer 'index' is required."}, status=400)

        with MAPPING_LOCK:
            try:
                mappings = load_mappings_file()
                if not (0 <= idx < len(mappings)):
                    return self.send_json({"ok": False, "error": f"Mapping index out of range: {idx}"}, status=404)
                deleted = mappings.pop(idx)
                save_mappings_file(mappings)
                resp = get_mappings_payload()
                resp["deleted"] = deleted
                return self.send_json(resp)
            except Exception as err:
                return self.send_json({"ok": False, "error": str(err)}, status=500)

    def handle_install_bundle(self, body: bytes):
        try:
            payload = json.loads(body.decode("utf-8"))
            bundle_file = safe_bundle_filename(payload.get("bundleFile", ""))
        except Exception as err:
            return self.send_json({"ok": False, "error": str(err)}, status=400)

        with MAPPING_LOCK:
            if not os.path.isdir(FM_MASCOTS_DIR):
                return self.send_json(
                    {"ok": False, "error": f"FM27 Mascots folder not found: {FM_MASCOTS_DIR}"},
                    status=404,
                )
            src = os.path.join(BUNDLES_DIR, bundle_file)
            if not os.path.isfile(src):
                return self.send_json(
                    {"ok": False, "error": f"Local bundle not found: {bundle_file}"},
                    status=404,
                )
            dst = os.path.join(FM_MASCOTS_DIR, bundle_file)
            shutil.copy2(src, dst)
            resp = get_mappings_payload()
            resp["installedFile"] = bundle_file
            resp["installedPath"] = dst
            return self.send_json(resp)

    def handle_save_glb(self, qs: dict, glb_bytes: bytes):
        if len(glb_bytes) < 20 or glb_bytes[:4] != b"glTF":
            return self.send_json({"ok": False, "error": "Request body must be a valid binary .glb file."}, status=400)
        bundle_name = sanitize_name((qs.get("name") or [""])[0])
        os.makedirs(EXPORTS_DIR, exist_ok=True)
        glb_path = os.path.join(EXPORTS_DIR, f"{bundle_name}.glb")
        with open(glb_path, "wb") as f:
            f.write(glb_bytes)
        return self.send_json({
            "ok": True,
            "name": bundle_name,
            "file": f"{bundle_name}.glb",
            "size": len(glb_bytes),
            "path": glb_path,
        })

    def handle_build_bundle(self, qs: dict, glb_bytes: bytes):
        if len(glb_bytes) < 20 or glb_bytes[:4] != b"glTF":
            return self.send_json({"ok": False, "error": "Request body must be a valid binary .glb file."}, status=400)

        bundle_name = sanitize_name((qs.get("name") or [""])[0])
        os.makedirs(EXPORTS_DIR, exist_ok=True)
        os.makedirs(BUNDLES_DIR, exist_ok=True)

        glb_path = os.path.join(EXPORTS_DIR, f"{bundle_name}.glb")
        with open(glb_path, "wb") as f:
            f.write(glb_bytes)

        with UNITY_LOCK:
            t0 = time.time()
            build_proc = subprocess.run(
                [BUILD_SCRIPT, glb_path, bundle_name],
                cwd=ROOT_DIR,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                timeout=300,
            )
            if build_proc.returncode != 0:
                return self.send_json({
                    "ok": False,
                    "stage": "build",
                    "error": f"Unity bundle build failed (exit {build_proc.returncode})",
                    "log": build_proc.stdout[-4000:],
                }, status=500)

            bundle_file = f"{bundle_name}.bundle"
            bundle_path = os.path.join(BUNDLES_DIR, bundle_file)
            preview_proc = subprocess.run(
                [PREVIEW_SCRIPT, bundle_path],
                cwd=ROOT_DIR,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                timeout=240,
            )
            elapsed = round(time.time() - t0, 1)

            preview_file = f"{bundle_name}_unity_preview.png"
            preview_path = os.path.join(BUNDLES_DIR, preview_file)
            ts = int(time.time())

            return self.send_json({
                "ok": preview_proc.returncode == 0 and os.path.isfile(bundle_path),
                "bundleName": bundle_name,
                "bundleFile": bundle_file,
                "bundleSize": os.path.getsize(bundle_path) if os.path.isfile(bundle_path) else 0,
                "bundleUrl": f"/bundles/{bundle_file}?t={ts}",
                "previewUrl": f"/bundles/{preview_file}?t={ts}" if os.path.isfile(preview_path) else None,
                "elapsedSec": elapsed,
                "buildLog": build_proc.stdout[-3000:],
                "previewLog": preview_proc.stdout[-3000:],
                "bundles": list_bundles(),
            }, status=200 if preview_proc.returncode == 0 else 500)

    def handle_preview_bundle(self, qs: dict, bundle_bytes: bytes):
        bundle_name = sanitize_name((qs.get("name") or [""])[0])
        os.makedirs(BUNDLES_DIR, exist_ok=True)
        bundle_file = f"{bundle_name}.bundle"
        bundle_path = os.path.join(BUNDLES_DIR, bundle_file)

        if len(bundle_bytes) > 0:
            if not bundle_bytes.startswith(b"UnityFS"):
                return self.send_json({"ok": False, "error": "Uploaded file is not a UnityFS .bundle."}, status=400)
            with open(bundle_path, "wb") as f:
                f.write(bundle_bytes)
        elif not os.path.isfile(bundle_path):
            return self.send_json({"ok": False, "error": f"Bundle not found: {bundle_file}"}, status=404)

        with UNITY_LOCK:
            t0 = time.time()
            preview_proc = subprocess.run(
                [PREVIEW_SCRIPT, bundle_path],
                cwd=ROOT_DIR,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                timeout=240,
            )
            elapsed = round(time.time() - t0, 1)
            preview_file = f"{bundle_name}_unity_preview.png"
            preview_path = os.path.join(BUNDLES_DIR, preview_file)
            ts = int(time.time())

            return self.send_json({
                "ok": preview_proc.returncode == 0,
                "bundleName": bundle_name,
                "bundleFile": bundle_file,
                "bundleSize": os.path.getsize(bundle_path),
                "bundleUrl": f"/bundles/{bundle_file}?t={ts}",
                "previewUrl": f"/bundles/{preview_file}?t={ts}" if os.path.isfile(preview_path) else None,
                "elapsedSec": elapsed,
                "previewLog": preview_proc.stdout[-3000:],
                "bundles": list_bundles(),
            }, status=200 if preview_proc.returncode == 0 else 500)


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8765"))
    server = ThreadingHTTPServer(("127.0.0.1", port), StudioHandler)
    print(f"FMMascot Studio Server v{APP_VERSION} listening on http://127.0.0.1:{port} (root: {ROOT_DIR})", flush=True)
    server.serve_forever()
