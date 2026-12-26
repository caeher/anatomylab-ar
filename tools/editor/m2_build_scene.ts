// Milestone 2 scene construction (Editor API, run via ExecuteEditorCode `path`).
// Creates PlacementGuide + Dock hosts under AnatomyLabRoot and attaches the four
// scripts to AnatomyLabRoot (AppBootstrap first). Idempotent: skips existing objects/components.
// args: { scripts: { AppBootstrap, SkeletonManager, PlacementController, ControlDock } } (asset UUIDs)
try {
  const scriptIds = (args as any).scripts as Record<string, string>
  if (!scriptIds) return "Failed: args.scripts missing"
  const model = pluginSystem.findInterface(Editor.Model.IModel)
  const scene = model.project.scene
  const am = model.project.assetManager

  const findAsset = (id: string) => am.assets.find((a: any) => a.id.toString().toLowerCase() === id.toLowerCase())
  const all: Editor.Model.SceneObject[] = []
  const walk = (o: Editor.Model.SceneObject) => {
    all.push(o)
    o.children.forEach((c: Editor.Model.SceneObject) => walk(c))
  }
  scene.rootSceneObjects.forEach((o: Editor.Model.SceneObject) => walk(o))
  const byName = (n: string) => all.find((o) => o.name === n)

  const root = byName("AnatomyLabRoot")
  if (!root) return "Failed: AnatomyLabRoot not found"

  const created: string[] = []
  const ensureChild = (name: string, parent: Editor.Model.SceneObject, pos?: vec3, enabled = true) => {
    let obj = parent.children.find((c: Editor.Model.SceneObject) => c.name === name)
    if (!obj) {
      obj = scene.createSceneObject(name)
      scene.reparentSceneObject(obj, parent)
      created.push(name)
    }
    obj.localTransform.position = pos ?? new vec3(0, 0, 0)
    obj.localTransform.rotation = new vec3(0, 0, 0)
    obj.localTransform.scale = new vec3(1, 1, 1)
    obj.enabled = enabled
    return obj
  }

  // Placement guide (reticle mesh is generated at runtime by PlacementController).
  const guide = ensureChild("PlacementGuide", root, new vec3(0, -160, -240))
  const hint = ensureChild("PlacementHint", guide, new vec3(0, 25, 0))
  let text = hint.getComponent("Text") as any
  if (!text) text = hint.addComponent("Text")
  text.text = "Pinch to place"
  text.size = 64
  text.twoSided = false
  text.textFill.color = new vec4(0.949, 0.961, 0.969, 1)

  // Dock hosts (UIKit components are attached at runtime by ControlDock).
  const dock = ensureChild("Dock", root, new vec3(-30, -30, -95))
  const backing = ensureChild("Dock_Backing", dock)
  const content = ensureChild("Dock_Content", dock, new vec3(0, 0, 0.3))
  const status = ensureChild("Dock_Status", content)
  const rowModes = ensureChild("Dock_RowModes", content)
  const btnSbs = ensureChild("Btn_SideBySide", rowModes)
  const btnMale = ensureChild("Btn_Male", rowModes)
  const btnFemale = ensureChild("Btn_Female", rowModes)
  const rowActions = ensureChild("Dock_RowActions", content)
  const btnRegions = ensureChild("Btn_Regions", rowActions, undefined, false)
  const btnReset = ensureChild("Btn_Reset", rowActions)

  // Validation-only ruler: keep it out of the experience (brief: remove from final scene).
  const ruler = byName("ScaleReference_Temp")
  if (ruler) ruler.enabled = false

  // Scripts on AnatomyLabRoot, AppBootstrap first.
  const order = ["AppBootstrap", "SkeletonManager", "PlacementController", "ControlDock"]
  const comps: Record<string, string> = {}
  const existing = root.getComponents("ScriptComponent") as any[]
  for (const name of order) {
    const asset = findAsset(scriptIds[name])
    if (!asset) return `Failed: script asset ${name} (${scriptIds[name]}) not found`
    let sc = existing.find((c: any) => c.scriptAsset && c.scriptAsset.id.toString().toLowerCase() === scriptIds[name].toLowerCase())
    if (!sc) {
      sc = root.addComponent("ScriptComponent") as any
      sc.scriptAsset = asset
    }
    comps[name] = sc.id.toString()
  }

  const id = (o: Editor.Model.SceneObject) => o.id.toString()
  return {
    created,
    components: comps,
    ids: {
      root: id(root),
      guide: id(guide),
      hint: id(hint),
      hintText: text.id.toString(),
      dock: id(dock),
      backing: id(backing),
      content: id(content),
      status: id(status),
      rowModes: id(rowModes),
      rowActions: id(rowActions),
      btnSideBySide: id(btnSbs),
      btnMale: id(btnMale),
      btnFemale: id(btnFemale),
      btnRegions: id(btnRegions),
      btnReset: id(btnReset)
    }
  }
} catch (e) {
  return `Failed: ${(e as Error).message}\n${(e as Error).stack}`
}
