// Offline UIKit boundary. Execute the real dock callbacks, presenter, reducer and playback.
const assert = require("node:assert/strict")
const ts = require("typescript")
const fs = require("node:fs")
const Module = require("node:module")
const load = Module._load
const buttons = {}
let time = 0
class Host {
  constructor(name) { this.name = name }
  createComponent() { return this }
  getComponent() { return this }
  setParent() {}
  getTransform() { return this }
  getLocalPosition() { return {} }
  setLocalPosition() {}
  setVariant() {}
  initialize() {}
  refreshChildren() {}
  get onTriggerUp() { return {add: fn => buttons[this.name] = fn} }
}
class Widget {
  static getTypeName() { return "mock" }
  ensure() {}
}
Object.assign(global, {
  BaseScriptComponent: class {}, component: x => x, input: () => {}, hint: () => () => {},
  vec4: class {}, vec3: class {}, vec2: class {}, print: () => {}, getTime: () => ++time,
  scene: {createSceneObject: name => new Host(name)}
})
Module._load = function(name, ...args) {
  if (name.startsWith("InteractionKit") || name === "./SkeletonBatcher") return {}
  if (name.startsWith("UIKit")) return new Proxy({}, {get: (_, k) => k === "addContentToElement" ? () => ({}) : Widget})
  if (["./PartsPanel","./InfoCard"].includes(name)) return {}
  return load.call(this, name, ...args)
}
require.extensions[".ts"] = (mod, file) => {
  const result = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: {experimentalDecorators:true, target:ts.ScriptTarget.ES2021, module:ts.ModuleKind.CommonJS},
    reportDiagnostics:true
  })
  assert.deepEqual(result.diagnostics, [])
  mod._compile(result.outputText, file)
}
const {ControlDock} = require("../Assets/Scripts/UI/ControlDock.ts")
const {SpatialUIPresenter} = require("../Assets/Scripts/UI/SpatialUIPresenter.ts")
const {ExperienceStateMachine} = require("../Assets/Scripts/App/ExperienceStateMachine.ts")
const {AnatomyCatalogService: catalog} = require("../Assets/Scripts/Data/AnatomyCatalogService.ts")
const {ArticulationController} = require("../Assets/Scripts/Skeleton/ArticulationController.ts")
const sm = new ExperienceStateMachine()
sm.setMovementLookup(id => catalog.getMovementIdsFor(id))
const dock = new ControlDock()
for (const key of ["dockRoot","dockBacking","dockContent","rowModes","rowPose","rowActions","statusLabel",
  "btnSideBySide","btnMale","btnFemale","btnRegions","btnBones","btnReset","btnResetPose"]) dock[key] = new Host(key)
dock.stateMachine = sm
dock.build()
const ui = new SpatialUIPresenter()
const motion = new ArticulationController()
Object.assign(ui, {dock, selection:{setDetail() {}}, infoCard:{build(){},onAction(){}},
  partsPanel:{init:()=>false}, createEvent:()=>({bind(){},reset(){}})})
for (const k of ["buildRegionsPanel","buildLeader","apply","applyCard","closeParts"]) ui[k] = () => {}
ui.missingInputs = () => []
ui.init(sm, motion)
const press = i => buttons["StudyButton" + i]()
sm.confirmPlacement()
press(2)
press(0)
assert.equal(sm.getContext().selectedGroupId, "grp_arm_humerus_L")
press(0)
assert.equal(sm.getContext().selectedGroupId, "grp_arm_radius_L")
assert.equal(ui.buildNavView(sm.getContext(), "grp_arm_radius_L").position, "2 / 3")
ui.onCardAction({type:"prev"})
assert.equal(sm.getContext().selectedGroupId, "grp_arm_humerus_L")
ui.onCardAction({type:"next"})
assert.equal(sm.getContext().selectedGroupId, "grp_arm_radius_L")
press(0)
assert.equal(sm.getContext().selectedGroupId, "grp_arm_ulna_L")
assert.equal(sm.getContext().motion.playback, "playing")
const id = sm.getContext().motion.movementId
assert.equal(id, "mov_elbow_flexion_L")
motion.activeMovementId = id
motion.byId.set(id, catalog.getMovement(id))
motion.playing = true
press(4)
press(5)
assert.match(ui.motionReadout(catalog.getMovement(id)), /Codo.*30°/)
for (let i = 0; i < 300; i++) {
  motion.updatePlay(1/60)
  assert.ok(motion.getValue(id) >= -7.5 && motion.getValue(id) <= 67.5)
}
press(0)
press(4)
assert.match(dock.status.text, /Reintenta.*hombro/)
press(2)
assert.match(dock.status.text, /Retry.*shoulder/)
press(2)
press(3)
press(4)
press(5)
press(5)
assert.match(dock.status.text, /4\/4.*\nAl primer intento 3\/4/)
press(0)
for (const answer of [3,4,5,5]) press(answer)
assert.match(dock.status.text, /Al primer intento 4\/4/)
press(1)
for (const region of catalog.getRegions()) {
  sm.setRegionFilter(region.id, "dim")
  press(0)
  assert.ok(catalog.isGroupInRegion(sm.getContext().selectedGroupId, region.id))
  press(1)
}
buttons.btnReset()
assert.equal(sm.isPlaced(), false)
assert.equal(ui.rate, 1)
console.log("PASS dock, EN/ES, guide, elbow playback, feedback, all regions, reset")

// One-dimensional affine fixture checks that zoom preserves an off-centre anchor.
const {RegionAndSelectionController} = require("../Assets/Scripts/Skeleton/RegionAndSelectionController.ts")
const selection = new RegionAndSelectionController()
class Scalar {
  constructor(x) { this.x = x }
  add(v) { return new Scalar(this.x + v.x) }
  sub(v) { return new Scalar(this.x - v.x) }
  uniformScale(k) { return new Scalar(this.x * k) }
}
function fixture(groupId) {
  let pos = new Scalar(5), scale = new Scalar(1)
  const t = {
    getLocalPosition: () => pos, getWorldPosition: () => pos,
    setLocalPosition: v => pos = v, setWorldPosition: v => pos = v,
    getLocalScale: () => scale, setLocalScale: v => scale = v,
    getWorldTransform: () => t, multiplyPoint: v => pos.add(v.uniformScale(scale.x))
  }
  return {groupId, node:{getTransform:()=>t}, sex:"male", anchorLocal:new Scalar(3),
    colliders:[], visuals:[], access:"direct", shown:true}
}
const unit = fixture("grp_arm_ulna_L")
const peer = fixture("grp_arm_radius_L")
selection.nodes = [unit,peer]
selection.stateMachine = sm
selection.flushInteractables = () => {}
ui.selection = selection
sm.confirmPlacement()
sm.selectGroup(unit.groupId)
press(3)
assert.equal(peer.shown, false)
press(3)
const t = unit.node.getTransform()
assert.equal(t.getLocalScale().x, 2)
assert.equal(t.multiplyPoint(unit.anchorLocal).x, 8)
press(3)
assert.equal(peer.shown, true)
assert.equal(t.getLocalScale().x, 1)
assert.equal(t.getLocalPosition().x, 5)
console.log("PASS isolation, anchor-preserving enlargement, restoration")

// Verify projected card clearance on both sides, including the centred obstruction.
let placements = 0
for (const side of [-1,1]) {
  for (let x = -80; x <= 80; x += 2) {
    for (const y of [-50,-35,-1,0,1,35,50]) {
      for (const w of [18,35,55]) {
        const shift = ui.cardOffset(side, 24, x, y, w, 35)
        assert.ok(Math.abs(shift) >= 24)
        assert.ok(Math.abs(y) >= 35 || Math.abs(shift - x) >= w)
        if (Math.abs(y) >= 35 || Math.abs(side * 24 - x) >= w) assert.equal(shift, side * 24)
        placements++
      }
    }
  }
}
console.log("PASS", placements, "projected layouts, guide arrows, bilingual hints and first-try scoring")

buttons.btnReset()
sm.confirmPlacement()
ui.pickRegion("region_07_thighs_legs")
press(0)
assert.equal(sm.getContext().selectedGroupId, "grp_leg_femur_L")
press(0)
assert.equal(sm.getContext().selectedGroupId, "grp_leg_patella_L")
press(0)
assert.equal(sm.getContext().selectedGroupId, "grp_leg_tibia_L")
assert.equal(sm.getContext().motion.playback, "playing")
const kneeId = sm.getContext().motion.movementId
assert.equal(kneeId, "mov_knee_flexion_L")
assert.match(ui.motionReadout(catalog.getMovement(kneeId)), /Rodilla.*135/)
const {evaluatePose} = require("../Assets/Scripts/Skeleton/PoseMath.ts")
const moves = catalog.getMovements()
const index = new Map(moves.map(m => [m.movementId,m]))
for (const angle of [15,45,90,135]) {
  const input = {values:new Map([[kneeId,angle]]), holdBlend:new Map()}
  const [male,female] = ["male","female"].map(sex => evaluatePose(moves,index,input,catalog.getTranslationScale(sex)))
  for (const key of ["pivot_knee_L","pivot_patella_L"]) {
    assert.deepEqual(male.get(key).q,female.get(key).q)
    assert.ok(male.get(key).t.every(Number.isFinite))
  }
  assert.notDeepEqual(male.get("pivot_knee_L").q,male.get("pivot_patella_L").q)
}
press(0)
press(4)
assert.match(dock.getStudyText(), /muslo.*\n.*cadera/)
press(2)
assert.match(dock.getStudyText(), /Thigh.*\n.*hip/)
for (const answer of [3,4,5,5]) press(answer)
assert.match(dock.getStudyText(), /4\/4.*\nFirst try 3\/4/)
press(3)
assert.equal(sm.getContext().selectedGroupId,"grp_leg_femur_L")
for (const side of [-1,1]) {
  assert.equal(ui.preferredSide(side,-side*0.4,0.9),-side)
  assert.equal(ui.preferredSide(side,-side*0.05,0.99),side)
}
console.log("PASS knee guide, dual pivot curves, synchronized angles, hints, replay and edge preference")

// Rewire the presenter with the real selection controller for direct model hits.
buttons.btnReset()
sm.confirmPlacement()
ui.init(sm,motion)
press(3)
assert.match(dock.getStudyText(), /completed 0\/3/)
press(5)
assert.equal(sm.getContext().selectedGroupId,"grp_arm_humerus_L")
press(0)
assert.equal(sm.getContext().selectedGroupId,"grp_arm_ulna_L")
assert.notEqual(sm.getContext().motion.playback,"playing")
press(0)
const rotation = "mov_forearm_pronation_L"
assert.equal(sm.getContext().motion.movementId, rotation)
assert.equal(sm.getContext().motion.playback,"playing")
motion.byId.set(rotation,catalog.getMovement(rotation))
for (const [value, label] of [[0,"Supination 80"],[80,"Neutral 0"],[160,"Pronation 80"]]) {
  motion.values.set(rotation,value)
  assert.ok(ui.motionReadout(catalog.getMovement(rotation)).includes(label))
}
press(0)
for (const answer of [3,4,5]) press(answer)
assert.match(dock.getStudyText(), /rotation axis/)
press(3)
press(2)
assert.match(dock.getStudyText(), /muñeca/)
press(5)
assert.match(dock.getStudyText(), /3\/4/)
press(1)
press(3)
assert.match(dock.getStudyText(), /1\/3/)
press(0)
const pick = (groupId,sex="male") => selection.onGroupPicked({
  groupId,sex,interactive:true,node:{isEnabledInHierarchy:true},root:{name:sex}
})
pick("grp_arm_humerus_R")
assert.match(dock.getStudyText(), /Elegiste/)
buttons.btnFemale()
press(2)
assert.match(dock.getStudyText(), /Picked/)
for (const id of ["grp_arm_humerus_L","grp_arm_radius_L","grp_arm_ulna_L","grp_leg_femur_L","grp_leg_patella_L","grp_leg_tibia_L"]) pick(id,"female")
assert.match(dock.getStudyText(), /First try 5\/6/)
assert.equal(sm.getContext().selectedGroupId,null)
press(5)
assert.match(dock.getStudyText(), /1\/1.*Humerus/)
pick("grp_arm_humerus_L","female")
assert.match(dock.getStudyText(), /First try 1\/1/)
buttons.btnReset()
sm.confirmPlacement()
press(3)
assert.match(dock.getStudyText(), /completed 0\/3/)
press(1)
pick("grp_arm_ulna_L")
assert.equal(sm.getContext().selectedGroupId,"grp_arm_ulna_L")
console.log("PASS forearm signs, session progress, direct hits, wrong side, mode switch, review, reset")

// Repeating the last correct hit must count against the new target.
buttons.btnReset()
sm.confirmPlacement()
press(3)
press(0)
pick("grp_arm_humerus_L")
assert.match(dock.getStudyText(), /2\/6.*Radius.*\nCorrect$/)
pick("grp_arm_humerus_L")
assert.match(dock.getStudyText(), /2\/6.*Radius.*\nPicked Humerus · Left$/)
press(2)
assert.match(dock.getStudyText(), /2\/6.*Radio.*\nElegiste Húmero izquierdo$/)
press(2)
for (const id of ["grp_arm_radius_L","grp_arm_ulna_L","grp_leg_femur_L","grp_leg_patella_L","grp_leg_tibia_L"]) pick(id)
assert.match(dock.getStudyText(), /6\/6.*\nFirst try 5\/6$/)
press(5)
assert.match(dock.getStudyText(), /1\/1.*Radius · Left\nPinch on the model$/)
pick("grp_arm_radius_L")
assert.match(dock.getStudyText(), /First try 1\/1$/)
console.log("PASS repeated humerus hit, bilingual error, score and radius-only review")
