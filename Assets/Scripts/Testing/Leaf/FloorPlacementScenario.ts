import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {AnatomyLabTestDriver, FEMALE_ROOT, MALE_ROOT} from "./AnatomyLabTestDriver"

/**
 * §6.4 #1: clean start -> floor placement -> PLACING -> COMPARING, side_by_side, scale (1,1,1),
 * floorYcm 0 ± 0.5 cm. (The pinch/click on the floor itself is verified with a live Preview click;
 * see AnatomyLabTestDriver.waitForPlacement.)
 */
@component
export class FloorPlacementScenario extends Scenario {
  async run(): Promise<void> {
    const t = new AnatomyLabTestDriver("t1_floor_placement")
    const start = await t.waitForCleanPlacing()
    t.expectCleanPlacing(start, "clean start")
    expect(start.anchorScale, "anchor scale before placement").toEqual([1, 1, 1])

    const s = await t.waitForPlacement()
    expect(s.state).toBe("COMPARING")
    expect(s.mode, "default mode").toBe("side_by_side")
    expect(s.anchorScale, "anchorScale").toEqual([1, 1, 1])
    expect(s.floorYcm.male, "floorYcm.male").toBeWithinRange(-0.5, 0.5)
    expect(s.floorYcm.female, "floorYcm.female").toBeWithinRange(-0.5, 0.5)
    expect(s.activeRoots, "both skeletons shown").toEqual([MALE_ROOT, FEMALE_ROOT])
    expect(s.dockVisible, "dock shown after placement").toBe(true)
    t.log("RESULT", t.summary(s))
  }
}
