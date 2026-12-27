import WorldCameraFinderProvider from "InteractionKit.lspkg/Providers/CameraProvider/WorldCameraFinderProvider"
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName} from "Leaf.lspkg/Utils/common/Utils"
import {AnatomyLabTestDriver, FEMALE_ROOT, MALE_ROOT, SIDE_OFFSET_CM} from "./AnatomyLabTestDriver"

/** §6.4 #3: Male, Female, Side-by-Side -> exact activeRoots and horizontal offsets. */
@component
export class ModeSwitchingScenario extends Scenario {
  async run(): Promise<void> {
    const t = new AnatomyLabTestDriver("t3_mode_switching")
    await t.waitForCleanPlacing()
    await t.waitForPlacement()

    await t.press("Btn_Male")
    let s = await t.waitFor("male mode", (x) => x.mode === "male")
    expect(s.state).toBe("EXPLORING")
    expect(s.activeRoots, "Male: activeRoots").toEqual([MALE_ROOT])
    expect(s.rootLocalX.male, "Male: centered").toBeCloseTo(0, 2)
    t.log("MALE", t.summary(s))

    await t.press("Btn_Female")
    s = await t.waitFor("female mode", (x) => x.mode === "female")
    expect(s.state).toBe("EXPLORING")
    expect(s.activeRoots, "Female: activeRoots").toEqual([FEMALE_ROOT])
    expect(s.rootLocalX.female, "Female: centered").toBeCloseTo(0, 2)
    t.log("FEMALE", t.summary(s))

    await t.press("Btn_SideBySide")
    s = await t.waitFor("side-by-side mode", (x) => x.mode === "side_by_side")
    expect(s.state).toBe("COMPARING")
    expect(s.activeRoots, "Side-by-Side: activeRoots").toEqual([MALE_ROOT, FEMALE_ROOT])
    expect(s.rootLocalX.male, "Side-by-Side: male x").toBeCloseTo(-SIDE_OFFSET_CM, 2)
    expect(s.rootLocalX.female, "Side-by-Side: female x").toBeCloseTo(SIDE_OFFSET_CM, 2)

    // §6.4 note: in Side-by-Side the female skeleton stands on the user's right.
    const male = findSceneObjectByName(MALE_ROOT)
    const female = findSceneObjectByName(FEMALE_ROOT)
    if (!male || !female) throw new Error("skeleton roots not found")
    const camRight = WorldCameraFinderProvider.getInstance().getTransform().getWorldRotation().multiplyVec3(vec3.right())
    const rightwardCm = female.getTransform().getWorldPosition().sub(male.getTransform().getWorldPosition()).dot(camRight)
    expect(rightwardCm, "female is to the user's right of male (cm)").toBeGreaterThan(0)
    t.log("SIDE_BY_SIDE", {...t.summary(s), femaleRightOfMaleCm: Math.round(rightwardCm * 10) / 10})
  }
}
