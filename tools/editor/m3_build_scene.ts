// Milestone 3 scene construction (Editor API, run via ExecuteEditorCode `path`).
// Creates the Regions panel, InfoCard and leader-line hosts under AnatomyLabRoot, enables
// Btn_Regions, and attaches RegionAndSelectionController / SpatialUIPresenter / InfoCard to
// AnatomyLabRoot. Idempotent: skips existing objects/components. Inputs are wired separately.
try {
  const model = pluginSystem.findInterface(Editor.Model.IModel)
  const scene = model.project.scene
  const am = model.project.assetManager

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

  // Dock: Regions button is now live.
  const btnRegions = byName("Btn_Regions")
  if (btnRegions) btnRegions.enabled = true

  // Regions panel: replaces the dock in the same spot (positioned at runtime).
  const panel = ensureChild("RegionsPanel", root, new vec3(-30, -30, -95))
  const pBacking = ensureChild("Regions_Backing", panel)
  const pContent = ensureChild("Regions_Content", panel, new vec3(0, 0, 0.3))
  const pTitle = ensureChild("Regions_Title", pContent)
  const rows = [1, 2, 3].map((i) => ensureChild(`Regions_Row${i}`, pContent))
  const regionIds = [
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
  regionIds.forEach((id, i) => ensureChild(`Btn_${id}`, rows[Math.floor(i / 3)]))
  const rowActions = ensureChild("Regions_RowActions", pContent)
  const btnIsolate = ensureChild("Btn_Isolate", rowActions)
  const btnFullBody = ensureChild("Btn_FullBody", rowActions)
  const btnDone = ensureChild("Btn_RegionsDone", rowActions)

  // Info card (positioned next to the selected bone at runtime).
  const card = ensureChild("InfoCard", root, new vec3(30, -10, -110))
  const cBacking = ensureChild("InfoCard_Backing", card)
  const cContent = ensureChild("InfoCard_Content", card, new vec3(0, 0, 0.3))
  const cTitle = ensureChild("Card_Title", cContent)
  const cSubtitle = ensureChild("Card_Subtitle", cContent)
  const cBadge = ensureChild("Card_Region", cContent)
  const cDesc = ensureChild("Card_Description", cContent)
  const cNote = ensureChild("Card_Note", cContent)
  const cClose = ensureChild("Btn_CardClose", cContent)
  const leader = ensureChild("InfoCard_Leader", root, new vec3(0, 0, -110), false)

  // Scripts on AnatomyLabRoot (after the M2 ones).
  const scriptPaths: Record<string, string> = {
    RegionAndSelectionController: "Scripts/Skeleton/RegionAndSelectionController.ts",
    SpatialUIPresenter: "Scripts/UI/SpatialUIPresenter.ts",
    InfoCard: "Scripts/UI/InfoCard.ts"
  }
  const comps: Record<string, string> = {}
  const existing = root.getComponents("ScriptComponent") as any[]
  for (const name of Object.keys(scriptPaths)) {
    const path = scriptPaths[name]
    const asset = am.assets.find((a: any) => a.fileMeta && a.fileMeta.sourcePath && a.fileMeta.sourcePath.toString().replace(/\\/g, "/").endsWith(path))
    if (!asset) return `Failed: script asset ${path} not found`
    let sc = existing.find((c: any) => c.scriptAsset && c.scriptAsset.id.toString() === asset.id.toString())
    if (!sc) {
      sc = root.addComponent("ScriptComponent") as any
      sc.scriptAsset = asset
      created.push(`ScriptComponent:${name}`)
    }
    comps[name] = sc.id.toString()
  }

  const id = (o: Editor.Model.SceneObject) => o.id.toString()
  return {
    created,
    components: comps,
    ids: {
      panel: id(panel), pBacking: id(pBacking), pContent: id(pContent), pTitle: id(pTitle),
      row1: id(rows[0]), row2: id(rows[1]), row3: id(rows[2]), rowActions: id(rowActions),
      btnIsolate: id(btnIsolate), btnFullBody: id(btnFullBody), btnDone: id(btnDone),
      card: id(card), cBacking: id(cBacking), cContent: id(cContent), cTitle: id(cTitle),
      cSubtitle: id(cSubtitle), cBadge: id(cBadge), cDesc: id(cDesc), cNote: id(cNote), cClose: id(cClose),
      leader: id(leader)
    }
  }
} catch (e) {
  return `Failed: ${(e as Error).message}\n${(e as Error).stack}`
}
