import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {AnatomyLabTestDriver, FEMALE_ROOT, HIP_L, MALE_ROOT, sorted} from "./AnatomyLabTestDriver"

/** §6.4 #5: pinch grp_pelvis_hip_L on the female -> INSPECTING, 2 linked highlights, one bilingual card. */
@component
export class LinkedSelectionScenario extends Scenario {
  async run(): Promise<void> {
    const t = new AnatomyLabTestDriver("t5_linked_selection")
    await t.waitForCleanPlacing()
    await t.waitForPlacement()

    const target = await t.pinchGroup(HIP_L, "female")
    expect(target.rootName, "pinch aims at the female skeleton").toBe(FEMALE_ROOT)
    expect(target.hitName).toBe(`${HIP_L}_hit`)

    const s = await t.waitFor("INSPECTING", (x) => x.state === "INSPECTING")
    expect(s.selectedGroupId).toBe(HIP_L)
    expect(s.highlightedNodes, "2 highlighted nodes with the same ID").toEqual([HIP_L, HIP_L])
    expect(sorted(s.highlightedNodePaths), "one on each skeleton").toEqual(
      sorted([`${MALE_ROOT}/${HIP_L}`, `${FEMALE_ROOT}/${HIP_L}`])
    )
    expect(s.visibleCardCount).toBe(1)
    expect(s.cardTitle).toBe("Hip Bone · Left")
    expect(s.cardSubtitle).toBe("Coxal izquierdo")
    expect(s.cardSkeleton, "card attached to the picked skeleton").toBe("female")
    t.log("RESULT", t.summary(s))
  }
}
