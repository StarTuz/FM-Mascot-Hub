#!/usr/bin/env python3
"""Verify a compiled FMMascotMod .bundle against the verified FM27 UnityFS contract."""
import os
import re
import struct
import sys


REQUIRED_RIG = [
    "Rig_Pelvis", "Rig_Torso", "Rig_Head",
    "Rig_Shoulder_L", "Rig_Elbow_L", "Rig_Hand_L",
    "Rig_Shoulder_R", "Rig_Elbow_R", "Rig_Hand_R",
    "Rig_Hip_L", "Rig_Knee_L", "Rig_Ankle_L",
    "Rig_Hip_R", "Rig_Knee_R", "Rig_Ankle_R",
    "Rig_Tail",
]


def lz4_decompress(src: bytes) -> bytes:
    out = bytearray()
    i = 0
    n = len(src)
    while i < n:
        token = src[i]
        i += 1
        lit_len = token >> 4
        if lit_len == 15:
            while True:
                b = src[i]
                i += 1
                lit_len += b
                if b != 255:
                    break
        out.extend(src[i:i + lit_len])
        i += lit_len
        if i >= n:
            break
        offset = src[i] | (src[i + 1] << 8)
        i += 2
        match_len = (token & 0x0F) + 4
        if match_len == 19:
            while True:
                b = src[i]
                i += 1
                match_len += b
                if b != 255:
                    break
        start = len(out) - offset
        for k in range(match_len):
            out.append(out[start + k])
    return bytes(out)


def read_cstr(buf: bytes, off: int):
    end = buf.index(b"\x00", off)
    return buf[off:end].decode("utf-8", errors="replace"), end + 1


def verify_bundle(path: str) -> int:
    with open(path, "rb") as f:
        data = f.read()

    pos = 0
    sig, pos = read_cstr(data, pos)
    ver, = struct.unpack_from(">I", data, pos); pos += 4
    ver_player, pos = read_cstr(data, pos)
    ver_engine, pos = read_cstr(data, pos)
    size, c_blocks, u_blocks, flags = struct.unpack_from(">QIII", data, pos); pos += 20

    if ver >= 7:
        pos = (pos + 15) & ~15
    bi_raw = data[pos:pos + c_blocks] if not (flags & 0x80) else data[-c_blocks:]
    if not (flags & 0x80):
        pos += c_blocks
    if flags & 0x200:
        pos = (pos + 15) & ~15

    bi = lz4_decompress(bi_raw)
    bp = 16
    block_count, = struct.unpack_from(">I", bi, bp); bp += 4
    blocks = [struct.unpack_from(">IIH", bi, bp + i * 10) for i in range(block_count)]
    bp += block_count * 10
    node_count, = struct.unpack_from(">I", bi, bp); bp += 4
    nodes = []
    for _ in range(node_count):
        n_off, n_sz, n_flags = struct.unpack_from(">QQI", bi, bp); bp += 20
        n_path, bp = read_cstr(bi, bp)
        nodes.append((n_off, n_sz, n_flags, n_path))

    cab = bytearray()
    cur = pos
    for u_sz, c_sz, b_flags in blocks:
        chunk = data[cur:cur + c_sz]
        cur += c_sz
        ct = b_flags & 0x3F
        cab.extend(chunk if ct == 0 else lz4_decompress(chunk))
        if len(cab) >= nodes[0][1]:
            break

    cab = bytes(cab[:nodes[0][1]])
    sf_ver, = struct.unpack_from(">I", cab, 8)
    sf_engine, p2 = read_cstr(cab, 48)
    target_plat, = struct.unpack_from("<i", cab, p2)

    strs = set(m.group(0).decode("ascii") for m in re.finditer(rb"[A-Za-z0-9_./ :-]{4,140}", cab))
    prefabs = sorted(s for s in strs if ".prefab" in s.lower())
    has_urp_lit = any("Universal Render Pipeline/Lit" in s for s in strs)
    has_forward_pass = (b"UniversalForward" in cab) and (b"ForwardLit" in cab)
    has_forward_plus = cab.count(b"FORWARD_PLUS") >= 2
    has_env_cubemap = b"_GlossyEnvironmentCubeMap" in cab
    dxbc_count = cab.count(b"DXBC")
    found_rig = [r for r in REQUIRED_RIG if r in strs]
    missing_rig = [r for r in REQUIRED_RIG if r not in strs]
    flag_props = sorted(s for s in strs if s.startswith("Prop_") and "flag" in s.lower())

    print(f"Bundle: {os.path.basename(path)} ({len(data):,} bytes)")
    print(f"  Header: sig={sig} fmt={ver} engine={ver_engine} compType={flags & 0x3F} (expect 3=LZ4HC)")
    print(f"  SerializedFile: sf_ver={sf_ver} engine={sf_engine} targetPlatform={target_plat} (expect 19=Win64)")
    print(f"  URP/Lit shader: {'OK' if has_urp_lit else 'MISSING'} | ForwardLit/UniversalForward: {'OK' if has_forward_pass else 'STRIPPED (WILL RENDER PINK!)'} | Forward+/EnvProbe: {'OK' if (has_forward_plus and has_env_cubemap) else 'PARTIAL'} | DXBC chunks: {dxbc_count}")
    print(f"  Prefabs: {prefabs}")
    print(f"  Rig joints: {len(found_rig)}/{len(REQUIRED_RIG)} (missing: {missing_rig})")
    if flag_props:
        print(f"  Flag props: {flag_props}")

    ok = (
        sig == "UnityFS"
        and (flags & 0x3F) in (2, 3)
        and target_plat == 19
        and has_urp_lit
        and has_forward_pass
        and dxbc_count >= 2
        and len(prefabs) >= 1
        and len(missing_rig) == 0
    )
    print(f"  VERDICT: {'PASS' if ok else 'FAIL'}")
    return 0 if ok else 1


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: verify_bundle.py <path/to/mascot.bundle> [...]")
        sys.exit(2)
    rc = 0
    for arg in sys.argv[1:]:
        rc |= verify_bundle(arg)
    sys.exit(rc)
