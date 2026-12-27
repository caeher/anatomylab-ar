#!/usr/bin/env node
// Generates Assets/Scripts/Data/AnatomyCatalogGenerated.ts from
// Assets/ThirdParty_CC-BY-SA-4.0/anatomy_catalog.json, schema 2.0
// (docs/architecture.md §2.9, §5, §8.1, §8.8, §8.10).
//
// - Keeps every runtime field: 9 regions, 273 units (`groups`), 27 sets, 137 pivots, 32 joints,
//   49 movements + 2 hand macros, anchors, colliders, bilingual EN/ES text and motion metadata.
// - Drops the 320-record sourceInventory, per-unit sourceMeshes / triangle counts and the skeleton
//   measurement block (not needed at runtime).
// - Rounds coordinates to 0.01 cm (motion values to 0.001) so the module stays compact.
// - Clamps collider sides to COLLIDER_MIN_CM (§8.3: 1.2 cm).
// - Repairs known mis-encoded strings from the Blender pipeline (see TEXT_REPAIRS) and fails if
//   any other replacement character survives.
// - Types the literal with an explicit interface (no `as const`) to avoid huge literal types.
// - Preserves the CC BY-SA 4.0 attribution: the derived data stays under the same license.
//
// Usage: node tools/generate-catalog-ts.mjs

import {readFileSync, writeFileSync} from "node:fs"
import {dirname, resolve} from "node:path"
import {fileURLToPath} from "node:url"

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const srcPath = resolve(root, "Assets/ThirdParty_CC-BY-SA-4.0/anatomy_catalog.json")
// Note: Lens Studio's runtime module resolver cannot load dotted basenames such as
// "AnatomyCatalog.generated", so the generated module is named AnatomyCatalogGenerated.ts.
const outPath = resolve(root, "Assets/Scripts/Data/AnatomyCatalogGenerated.ts")

const raw = readFileSync(srcPath, "utf8").replace(/^\uFEFF/, "")
const cat = JSON.parse(raw)

const errors = []
const fail = (msg) => errors.push(msg)
const bail = () => {
  if (errors.length === 0) return
  for (const e of errors.slice(0, 40)) console.error(`generate-catalog-ts: ${e}`)
  if (errors.length > 40) console.error(`generate-catalog-ts: ... and ${errors.length - 40} more`)
  process.exit(1)
}

// ---- Expected counts (§8.0, §8.6, §8.12 cat_counts_v2) ---------------------------------------
const EXPECT = {regions: 9, groups: 273, sets: 27, pivots: 137, joints: 32, movements: 49, macros: 2, segments: 20}
const COLLIDER_MIN_CM = 1.2
const TEXT_MAX = 110

const REGION_IDS = [
  "region_01_head_neck",
  "region_02_spine",
  "region_03_thorax",
  "region_04_shoulder_arms",
  "region_05_hands",
  "region_06_pelvis",
  "region_07_thighs_legs",
  "region_08_feet",
  "region_09_cartilage_joints"
]
const LATERALITY = ["left", "right", "midline", "bilateral"]
const ACCESS = ["direct", "near", "list"]
const MOTION_ROLE = ["moving", "fixed"]
const MOTION_TYPE = ["rotation", "translation", "composite"]
const MOTION_UNIT = ["deg", "mm", "pct"]
const REF_STATUS = ["secondary_source", "sources_differ", "to_verify"]

// ---- Text repair ------------------------------------------------------------------------------
// The v2 Blender pipeline wrote two literals with a lost non-ASCII character
// (tools/blender/common.py: `' ? '` side separator; tools/blender/catalog.py: `uni?n`). Repair them
// here, count each repair, and fail on anything else that looks mis-encoded.
const TEXT_REPAIRS = [
  {id: "side_separator", from: /^(.+) \? (Left|Right)$/, to: "$1 \u00b7 $2"},
  {id: "es_union", from: /\buni\?n\b/g, to: "uni\u00f3n"}
]
const repairCounts = Object.fromEntries(TEXT_REPAIRS.map((r) => [r.id, 0]))
const fixText = (s) => {
  let out = s
  for (const r of TEXT_REPAIRS) {
    const next = out.replace(r.from, r.to)
    if (next !== out) repairCounts[r.id]++
    out = next
  }
  return out
}
const txt = (t, where) => {
  if (!t || typeof t.en !== "string" || typeof t.es !== "string" || !t.en || !t.es) {
    fail(`${where}: missing en/es text`)
    return {en: "", es: ""}
  }
  const out = {en: fixText(t.en), es: fixText(t.es)}
  for (const k of ["en", "es"]) {
    if (out[k].includes("\uFFFD") || / \? /.test(out[k]) || /[a-z]\?[a-z]/i.test(out[k])) {
      fail(`${where}.${k}: unrepaired mis-encoded text "${out[k]}"`)
    }
  }
  return out
}
const txtOrNull = (t, where) => (t ? txt(t, where) : null)

// The v2 pipeline names every left-side SET "<name> · Right" in English (the Spanish name and the
// `laterality` field are correct; units are unaffected). Repair the EN side suffix from `laterality`,
// count it, and fail if a unit or set name contradicts its laterality afterwards.
repairCounts.set_side_from_laterality = 0
const SIDE_EN = {left: "Left", right: "Right"}
const sideFixed = (t, laterality, where) => {
  const side = SIDE_EN[laterality]
  if (!side) return t
  const other = side === "Left" ? "Right" : "Left"
  if (t.en.endsWith(` \u00b7 ${other}`)) {
    repairCounts.set_side_from_laterality++
    return {...t, en: t.en.slice(0, -other.length) + side}
  }
  return t
}
const checkSide = (t, laterality, where) => {
  const side = SIDE_EN[laterality]
  if (!side) return
  const other = side === "Left" ? "Right" : "Left"
  if (t.en.endsWith(` \u00b7 ${other}`)) fail(`${where}: EN name "${t.en}" contradicts laterality ${laterality}`)
}

// ---- Number helpers ---------------------------------------------------------------------------
const r2 = (n) => Math.round(n * 100) / 100
const r3 = (n) => Math.round(n * 1000) / 1000
const v3 = (v, where) => {
  if (!Array.isArray(v) || v.length !== 3 || v.some((x) => typeof x !== "number" || !isFinite(x))) {
    fail(`${where}: expected vec3, got ${JSON.stringify(v)}`)
    return [0, 0, 0]
  }
  return v.map(r2)
}
const v3m = (v, where) => v3(v, where).map((x, i) => r3(v[i] ?? x))
const box = (b, where) => ({
  center: v3(b.center, `${where}.center`),
  size: v3(b.size, `${where}.size`).map((s) => Math.max(COLLIDER_MIN_CM, s))
})

// ---- Counts ------------------------------------------------------------------------------------
const movements = cat.movements ?? []
const macros = movements.filter((m) => m.jointId === null)
const jointMovements = movements.filter((m) => m.jointId !== null)
const count = (label, actual, expected) => {
  if (actual !== expected) fail(`expected ${expected} ${label}, got ${actual}`)
}
if (cat.schemaVersion !== "2.0") fail(`expected schemaVersion "2.0", got ${JSON.stringify(cat.schemaVersion)}`)
count("regions", cat.regions?.length, EXPECT.regions)
count("groups (units)", cat.groups?.length, EXPECT.groups)
count("sets", cat.sets?.length, EXPECT.sets)
count("pivots", cat.pivots?.length, EXPECT.pivots)
count("joints", cat.joints?.length, EXPECT.joints)
count("joint movements", jointMovements.length, EXPECT.movements)
count("macros", macros.length, EXPECT.macros)
count("skeletons", cat.skeletons?.length, 2)
bail()

// ---- Referential validation (§5.6, §8.10, §8.12 mov_schema / cat_text_v2) ---------------------
const groupIds = new Set()
const setIds = new Set(cat.sets.map((s) => s.setId))
const pivotIds = new Set(cat.pivots.map((p) => p.node))
const jointIds = new Set(cat.joints.map((j) => j.jointId))
const movementIds = new Set(movements.map((m) => m.movementId))
const segments = new Set()
const namesEn = new Set()

for (const r of cat.regions) {
  if (!REGION_IDS.includes(r.id)) fail(`unknown region ${r.id}`)
}
for (const g of cat.groups) {
  const id = g.groupId
  if (groupIds.has(id)) fail(`duplicate groupId ${id}`)
  groupIds.add(id)
  if (!/^grp_/.test(id)) fail(`${id}: unit IDs must start with grp_`)
  if (g.nodeName !== id) fail(`${id}: nodeName ${g.nodeName} differs from groupId`)
  if (!REGION_IDS.includes(g.regionId)) fail(`${id}: unknown regionId ${g.regionId}`)
  for (const a of g.alsoShownInRegionIds ?? []) if (!REGION_IDS.includes(a)) fail(`${id}: unknown also ${a}`)
  if (!LATERALITY.includes(g.laterality)) fail(`${id}: bad laterality ${g.laterality}`)
  if (!ACCESS.includes(g.access)) fail(`${id}: bad access ${g.access}`)
  if (!MOTION_ROLE.includes(g.motionRole)) fail(`${id}: bad motionRole ${g.motionRole}`)
  if (g.setId !== null && !setIds.has(g.setId)) fail(`${id}: unknown setId ${g.setId}`)
  if (typeof g.segmentId !== "string" || !g.segmentId) fail(`${id}: missing segmentId`)
  segments.add(g.segmentId)
  if (g.pivotNode !== null && !pivotIds.has(g.pivotNode)) fail(`${id}: unknown pivotNode ${g.pivotNode}`)
  if (g.jointId !== null && !jointIds.has(g.jointId)) fail(`${id}: unknown jointId ${g.jointId}`)
  for (const m of g.movementIds ?? []) if (!movementIds.has(m)) fail(`${id}: unknown movement ${m}`)
  if (g.motionRole === "moving") {
    if (!g.pivotNode) fail(`${id}: moving unit without pivotNode`)
    if (!g.jointId) fail(`${id}: moving unit without jointId`)
    if (!g.movementIds?.length) fail(`${id}: moving unit without movementIds`)
  } else {
    if (!g.fixedNote) fail(`${id}: fixed unit without fixedNote`)
    if (g.movementIds?.length) fail(`${id}: fixed unit with movementIds`)
  }
  for (const h of g.revealHides ?? []) if (!cat.groups.some((x) => x.groupId === h)) fail(`${id}: unknown revealHides ${h}`)
  for (const k of ["name", "description"]) if (!g[k]?.en || !g[k]?.es) fail(`${id}: missing ${k}.en/es`)
  if (g.description.en.length > TEXT_MAX) fail(`${id}: description.en > ${TEXT_MAX} chars`)
  if (g.description.es.length > TEXT_MAX) fail(`${id}: description.es > ${TEXT_MAX} chars`)
  if (g.dimorphismNote && g.dimorphismNote.en.length > 120) fail(`${id}: dimorphismNote.en > 120 chars`)
  for (const sex of ["male", "female"]) {
    if (!Array.isArray(g.anchorCm?.[sex]) || g.anchorCm[sex].length !== 3) fail(`${id}: anchorCm.${sex}`)
    const boxes = g.collidersCm?.[sex]
    if (!Array.isArray(boxes) || boxes.length < 1 || boxes.length > 4) fail(`${id}: collidersCm.${sex} must have 1-4 boxes`)
  }
}
count("segments", segments.size, EXPECT.segments)
count("moving units", cat.groups.filter((g) => g.motionRole === "moving").length, 265)
count("fixed units", cat.groups.filter((g) => g.motionRole === "fixed").length, 8)

for (const r of cat.regions) for (const id of r.groupIds) if (!groupIds.has(id)) fail(`${r.id}: unknown groupId ${id}`)
const regionPrimary = new Map(cat.regions.map((r) => [r.id, new Set(r.groupIds)]))
for (const g of cat.groups) if (!regionPrimary.get(g.regionId)?.has(g.groupId)) fail(`${g.groupId}: not listed in ${g.regionId}.groupIds`)

for (const s of cat.sets) {
  if (!/^set_/.test(s.setId)) fail(`${s.setId}: set IDs must start with set_`)
  if (groupIds.has(s.setId)) fail(`${s.setId}: set ID collides with a unit ID`)
  if (!REGION_IDS.includes(s.regionId)) fail(`${s.setId}: unknown regionId ${s.regionId}`)
  if (!LATERALITY.includes(s.laterality)) fail(`${s.setId}: bad laterality ${s.laterality}`)
  if (!s.unitIds?.length) fail(`${s.setId}: empty unitIds`)
  for (const u of s.unitIds) {
    if (!groupIds.has(u)) fail(`${s.setId}: unknown unit ${u}`)
    else if (cat.groups.find((g) => g.groupId === u).setId !== s.setId) fail(`${s.setId}: ${u}.setId mismatch`)
  }
  for (const m of s.movementIds ?? []) if (!movementIds.has(m)) fail(`${s.setId}: unknown movement ${m}`)
}
for (const g of cat.groups) {
  if (g.setId && !cat.sets.find((s) => s.setId === g.setId).unitIds.includes(g.groupId)) fail(`${g.groupId}: missing from ${g.setId}`)
}

for (const p of cat.pivots) {
  if (!/^pivot_/.test(p.node)) fail(`${p.node}: pivot names must start with pivot_`)
  if (p.parent !== null && !pivotIds.has(p.parent)) fail(`${p.node}: unknown parent ${p.parent}`)
}

const pivotOwner = new Map()
for (const j of cat.joints) {
  if (!LATERALITY.includes(j.laterality)) fail(`${j.jointId}: bad laterality ${j.laterality}`)
  for (const p of j.pivotNodes) {
    if (!pivotIds.has(p)) fail(`${j.jointId}: unknown pivot ${p}`)
    if (pivotOwner.has(p) && pivotOwner.get(p) !== j.jointId) fail(`${p}: driven by ${pivotOwner.get(p)} and ${j.jointId}`)
    pivotOwner.set(p, j.jointId)
  }
  for (const m of j.movementIds) if (!movementIds.has(m)) fail(`${j.jointId}: unknown movement ${m}`)
  for (const u of j.movedGroupIds) if (!groupIds.has(u)) fail(`${j.jointId}: unknown moved unit ${u}`)
}

for (const m of movements) {
  const id = m.movementId
  if (m.jointId !== null && !jointIds.has(m.jointId)) fail(`${id}: unknown jointId ${m.jointId}`)
  if (!MOTION_TYPE.includes(m.type)) fail(`${id}: bad type ${m.type}`)
  if (!MOTION_UNIT.includes(m.unit)) fail(`${id}: bad unit ${m.unit}`)
  if (!(m.min <= 0 && 0 <= m.max)) fail(`${id}: requires min <= 0 <= max`)
  if (m.default !== 0) fail(`${id}: default must be 0`)
  if (!REF_STATUS.includes(m.reference?.status)) fail(`${id}: bad reference.status ${m.reference?.status}`)
  for (const d of m.drives) {
    if (!pivotIds.has(d.pivotNode)) fail(`${id}: drive on unknown pivot ${d.pivotNode}`)
    if (d.frame !== undefined && d.frame !== "thorax") fail(`${id}: bad drive frame ${d.frame}`)
    const hasRot = Array.isArray(d.axis)
    const hasTr = Array.isArray(d.translateAtMax)
    if (!hasRot && !hasTr) fail(`${id}: drive on ${d.pivotNode} has neither axis nor translation`)
    if (hasRot && !d.curve && (typeof d.atMin !== "number" || typeof d.atMax !== "number")) fail(`${id}: rotation drive without atMin/atMax`)
  }
  for (const c of m.companions) {
    if (!movementIds.has(c.movementId)) fail(`${id}: companion on unknown movement ${c.movementId}`)
    const hold = typeof c.hold === "number"
    const range = typeof c.atMin === "number" && typeof c.atMax === "number"
    if (hold === range) fail(`${id}: companion ${c.movementId} needs exactly one of hold or atMin/atMax`)
  }
}
bail()

// ---- Compact transform ------------------------------------------------------------------------
const loc = (t, where) => txt(t, where)

const data = {
  schemaVersion: cat.schemaVersion,
  units: cat.units,
  primaryLanguage: cat.primaryLanguage ?? "en",
  translationScale: {male: r3(cat.translationScale.male), female: r3(cat.translationScale.female)},
  skeletons: cat.skeletons.map((s) => ({
    sex: s.sex,
    rootNode: s.rootNode,
    glb: s.glb,
    heightCm: r2(s.heightCm),
    triangles: s.triangles,
    origin: s.origin
  })),
  regions: [...cat.regions]
    .sort((a, b) => a.order - b.order)
    .map((r) => ({
      id: r.id,
      order: r.order,
      name: loc(r.name, `${r.id}.name`),
      summary: loc(r.summary, `${r.id}.summary`),
      groupIds: r.groupIds
    })),
  groups: cat.groups.map((g) => {
    const w = g.groupId
    const out = {
      groupId: w,
      regionId: g.regionId,
      alsoShownInRegionIds: g.alsoShownInRegionIds ?? [],
      laterality: g.laterality,
      name: loc(g.name, `${w}.name`),
      description: loc(g.description, `${w}.description`)
    }
    checkSide(out.name, g.laterality, `${w}.name`)
    if (g.dimorphismNote) out.dimorphismNote = loc(g.dimorphismNote, `${w}.dimorphismNote`)
    out.setId = g.setId
    out.access = g.access
    out.segmentId = g.segmentId
    out.revealHides = g.revealHides ?? []
    out.motionRole = g.motionRole
    out.pivotNode = g.pivotNode
    out.jointId = g.jointId
    out.movementIds = g.movementIds ?? []
    if (g.fixedNote) out.fixedNote = loc(g.fixedNote, `${w}.fixedNote`)
    out.anchorCm = {male: v3(g.anchorCm.male, `${w}.anchorCm.male`), female: v3(g.anchorCm.female, `${w}.anchorCm.female`)}
    out.collidersCm = {
      male: g.collidersCm.male.map((b, i) => box(b, `${w}.collidersCm.male[${i}]`)),
      female: g.collidersCm.female.map((b, i) => box(b, `${w}.collidersCm.female[${i}]`))
    }
    return out
  }),
  sets: cat.sets.map((s) => {
    const out = {
      setId: s.setId,
      legacyGroupId: s.legacyGroupId,
      regionId: s.regionId,
      alsoShownInRegionIds: s.alsoShownInRegionIds ?? [],
      laterality: s.laterality,
      name: sideFixed(loc(s.name, `${s.setId}.name`), s.laterality, `${s.setId}.name`),
      description: loc(s.description, `${s.setId}.description`)
    }
    checkSide(out.name, s.laterality, `${s.setId}.name`)
    if (s.dimorphismNote) out.dimorphismNote = loc(s.dimorphismNote, `${s.setId}.dimorphismNote`)
    out.unitIds = s.unitIds
    out.movementIds = s.movementIds ?? []
    return out
  }),
  pivots: cat.pivots.map((p) => ({
    node: p.node,
    parent: p.parent,
    centerCm: {male: v3(p.centerCm.male, `${p.node}.male`), female: v3(p.centerCm.female, `${p.node}.female`)}
  })),
  joints: cat.joints.map((j) => ({
    jointId: j.jointId,
    name: loc(j.name, `${j.jointId}.name`),
    laterality: j.laterality,
    pivotNodes: j.pivotNodes,
    movementIds: j.movementIds,
    movedGroupIds: j.movedGroupIds
  })),
  movements: movements.map((m) => {
    const w = m.movementId
    const out = {
      movementId: w,
      jointId: m.jointId,
      name: loc(m.name, `${w}.name`),
      type: m.type,
      unit: m.unit,
      positiveName: loc(m.positiveName, `${w}.positiveName`),
      negativeName: txtOrNull(m.negativeName, `${w}.negativeName`),
      min: m.min,
      max: m.max,
      default: 0,
      anatomicalAtRest: m.anatomicalAtRest,
      defaultSpeed: m.defaultSpeed,
      step: m.step,
      drives: m.drives.map((d, i) => {
        const o = {pivotNode: d.pivotNode}
        if (d.axis) o.axis = v3m(d.axis, `${w}.drives[${i}].axis`)
        if (typeof d.atMin === "number") o.atMin = r3(d.atMin)
        if (typeof d.atMax === "number") o.atMax = r3(d.atMax)
        if (d.frame) o.frame = d.frame
        if (d.translateAtMin) o.translateAtMin = v3m(d.translateAtMin, `${w}.drives[${i}].translateAtMin`)
        if (d.translateAtMax) o.translateAtMax = v3m(d.translateAtMax, `${w}.drives[${i}].translateAtMax`)
        if (d.curve) o.curve = d.curve.map((k) => [r3(k[0]), r3(k[1]), v3m(k[2], `${w}.drives[${i}].curve`)])
        return o
      }),
      companions: m.companions.map((c) =>
        typeof c.hold === "number"
          ? {movementId: c.movementId, hold: c.hold}
          : {movementId: c.movementId, atMin: c.atMin, atMax: c.atMax}
      ),
      reference: {text: m.reference.text, status: m.reference.status}
    }
    if (m.limitNote) out.limitNote = loc(m.limitNote, `${w}.limitNote`)
    return out
  }),
  attributions: cat.attributions.map((a) => ({
    title: a.title,
    authors: a.authors,
    url: a.url,
    license: a.license,
    licenseUrl: a.licenseUrl,
    changes: a.changes
  })),
  adaptationNotes: loc(cat.adaptationNotes, "adaptationNotes")
}

// Unique English names after repair (§8.12 cat_text_v2).
for (const g of data.groups) {
  if (namesEn.has(g.name.en)) fail(`${g.groupId}: duplicate name.en "${g.name.en}"`)
  namesEn.add(g.name.en)
}
for (const g of data.groups) if (g.fixedNote && g.fixedNote.es.length > TEXT_MAX) fail(`${g.groupId}: fixedNote.es > ${TEXT_MAX}`)
bail()

// One record per line: readable diffs, small file.
const lines = (arr) => arr.map((x) => "    " + JSON.stringify(x)).join(",\n")
const header = `/**
 * AUTO-GENERATED by tools/generate-catalog-ts.mjs — do not edit by hand.
 * Source: Assets/ThirdParty_CC-BY-SA-4.0/anatomy_catalog.json (schema ${cat.schemaVersion}).
 * ${data.regions.length} regions, ${data.groups.length} units, ${data.sets.length} sets, ${data.pivots.length} pivots, ${data.joints.length} joints, ${jointMovements.length} movements + ${macros.length} macros.
 *
 * LICENSE: This data file is derived from Z-Anatomy (Gauthier Kervyn and contributors;
 * FBX distribution by Lluís Vinent Juanico) and BodyParts3D (Kousaku Okubo et al.,
 * The Database Center for Life Science), and is distributed under
 * CC BY-SA 4.0 — https://creativecommons.org/licenses/by-sa/4.0/
 * Changes: selection, translation, cleanup, subdivision into units, female morphological adaptation,
 * decimation, colour and joint pivots; the 320-mesh source inventory is omitted here.
 * The female skeleton is a morphological adaptation, not a scan of a real woman.
 * Joint ranges are reference ranges, not clinical values.
 */
import {AnatomyCatalogData} from "./AnatomyCatalogTypes"

export const ANATOMY_CATALOG: AnatomyCatalogData = {
  schemaVersion: ${JSON.stringify(data.schemaVersion)},
  units: ${JSON.stringify(data.units)},
  primaryLanguage: ${JSON.stringify(data.primaryLanguage)},
  translationScale: ${JSON.stringify(data.translationScale)},
  skeletons: [
${lines(data.skeletons)}
  ],
  regions: [
${lines(data.regions)}
  ],
  groups: [
${lines(data.groups)}
  ],
  sets: [
${lines(data.sets)}
  ],
  pivots: [
${lines(data.pivots)}
  ],
  joints: [
${lines(data.joints)}
  ],
  movements: [
${lines(data.movements)}
  ],
  attributions: [
${lines(data.attributions)}
  ],
  adaptationNotes: ${JSON.stringify(data.adaptationNotes)}
}
`

writeFileSync(outPath, header, "utf8")
console.log(
  `generate-catalog-ts: wrote ${outPath}\n` +
    `  ${data.regions.length} regions, ${data.groups.length} units, ${data.sets.length} sets, ` +
    `${data.pivots.length} pivots, ${data.joints.length} joints, ${jointMovements.length} movements + ${macros.length} macros, ` +
    `${segments.size} segments\n` +
    `  access: ${["direct", "near", "list"].map((a) => `${a}=${data.groups.filter((g) => g.access === a).length}`).join(" ")}; ` +
    `colliders=${data.groups.reduce((s, g) => s + g.collidersCm.male.length, 0)} per skeleton (min side ${COLLIDER_MIN_CM} cm)\n` +
    `  text repairs: ${Object.entries(repairCounts).map(([k, v]) => `${k}=${v}`).join(" ")}\n` +
    `  ${(Buffer.byteLength(header) / 1024).toFixed(1)} KB`
)
