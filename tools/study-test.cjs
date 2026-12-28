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
assert.match(dock.status.text, /Reintenta/)
press(3)
press(4)
press(5)
press(5)
assert.match(dock.status.text, /4\/4/)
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
