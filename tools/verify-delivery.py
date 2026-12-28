"""Validate packaged anatomy assets without the private Blender masters or Lens Studio.

Run: python tools/verify-delivery.py
This is a structural check, not a substitute for Lens Studio Preview / LEAF.
"""
import json
import re
import struct
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "Assets" / "ThirdParty_CC-BY-SA-4.0"
EXCLUDED = {f"{bone}.{side}" for bone in ("Malleus", "Incus", "Stapes") for side in "lr"}
REMOVED = {"grp_ear_ossicles_L", "grp_ear_ossicles_R"}

def read_glb(path):
    raw = path.read_bytes()
    magic, version, total, length, kind = struct.unpack_from("<4sIII4s", raw)
    assert (magic, version, total, kind) == (b"glTF", 2, len(raw), b"JSON")
    doc = json.loads(raw[20:20+length])
    nbin, kind = struct.unpack_from("<I4s", raw, 20+length)
    assert kind == b"BIN\0" and len(raw) == 28+length+nbin
    assert doc["buffers"] == [{"byteLength": nbin}]
    for v in doc["bufferViews"]:
        assert v["buffer"] == 0 and v.get("byteOffset", 0) + v["byteLength"] <= nbin
    return doc

cat = json.loads((ASSETS / "anatomy_catalog.json").read_text(encoding="utf8"))
groups = {g["groupId"]: g for g in cat["groups"]}
assert len(groups) == len(cat["groups"]) == 271
assert not groups.keys() & REMOVED
inventory = cat["sourceInventory"]
assert len(inventory) == len({r["source"] for r in inventory}) == 320
assert {r["source"] for r in inventory if r["groupId"] is None} == EXCLUDED
assert all(r.get("exclusionReason") == "ear_ossicle" if r["groupId"] is None else
           r["groupId"] in groups and "exclusionReason" not in r for r in inventory)
assigned = {r["source"]: r["groupId"] for r in inventory if r["groupId"] is not None}
assert len(assigned) == 314
assert Counter((s, g["groupId"]) for g in groups.values() for s in g["sourceMeshes"]) == Counter(assigned.items())
assert Counter(g for r in cat["regions"] for g in r["groupIds"]) == Counter(groups.keys())
assert len(cat["sets"]) == 27 and len(cat["pivots"]) == 137 and len(cat["joints"]) == 32 and len(cat["movements"]) == 51
assert all(set(r["unitIds"]) <= groups.keys() for r in cat["sets"])
assert all(set(r["movedGroupIds"]) <= groups.keys() for r in cat["joints"])
assert all(set(g["revealHides"]) <= groups.keys() for g in groups.values())

scene = (ROOT / "Assets" / "Scene.scene").read_text(encoding="utf8")
assert not any(g in scene for g in REMOVED)
scene_names = Counter(re.findall(r"(?m)^  Name: (grp_[^\n]+)$", scene))
# Two skeleton objects plus the visual for each named asset.
assert all(scene_names[g] == 2 and scene_names[g + "_mesh"] == 2 for g in groups)
for s in cat["skeletons"]:
    file = ASSETS / s["glb"]
    d = read_glb(file)
    nodes = d["nodes"]
    assert len(nodes) == 409 and len(d["meshes"]) == 271
    assert len({n["name"] for n in nodes}) == 409
    assert len(d["accessors"]) == len(d["bufferViews"]) == 1084
    used_accessors = {a for m in d["meshes"] for p in m["primitives"] for a in [p["indices"], *p["attributes"].values()]}
    assert used_accessors == set(range(1084))
    assert {a["bufferView"] for a in d["accessors"]} == set(range(1084))
    assert {n["mesh"] for n in nodes if "mesh" in n} == set(range(271))
    parents = {nodes[i]["name"]: n["name"] for n in nodes for i in n.get("children", [])}
    assert len(parents) == 408
    assert {n["name"] for n in nodes if "mesh" in n} == groups.keys()
    assert {n["name"] for n in nodes if n["name"].startswith("pivot_")} == {p["node"] for p in cat["pivots"]}
    assert all(parents[g] == (groups[g]["pivotNode"] or s["rootNode"]) for g in groups)
    assert all(parents[p["node"]] == (p["parent"] or s["rootNode"]) for p in cat["pivots"])
    triangles = 0
    for n in nodes:
        if "mesh" not in n:
            continue
        mesh = d["meshes"][n["mesh"]]
        assert mesh["name"] == n["name"] + "_mesh" and len(mesh["primitives"]) == 1
        count = d["accessors"][mesh["primitives"][0]["indices"]]["count"] // 3
        assert count == groups[n["name"]]["triangles"]
        triangles += count
    assert triangles == s["triangles"] == 47186
    meta = Path(str(file) + ".meta").read_text(encoding="utf8")
    assert not any(g in meta for g in REMOVED)
    mesh_assets = dict(re.findall(r"(?m)^    Meshes/(grp_.*?_mesh): !<reference> ([0-9a-f-]+)$", meta))
    assert set(mesh_assets) == {g + "_mesh" for g in groups}
    assert all(f"Mesh: !<reference> {asset_id}" in scene for asset_id in mesh_assets.values())
    print(f"PASS {s['sex']}: 271 units, 137 pivots, {triangles} triangles, scene references present")

generated = (ROOT / "Assets/Scripts/Data/AnatomyCatalogGenerated.ts").read_text(encoding="utf8")
assert not any(g in generated for g in REMOVED)
assert set(re.findall(r'"groupId":"(grp_[^"]+)"',generated)) == groups.keys()
print("PASS inventory: 314 of 320 source meshes, six explicit exclusions; runtime catalog matches")
