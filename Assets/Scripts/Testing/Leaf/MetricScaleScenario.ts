import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {AnatomyLabTestDriver} from "./AnatomyLabTestDriver"

/** §6.4 #2: after placement, heights from real mesh bounds: male 169.6 ± 0.5, female 162.0 ± 0.7 cm. */
@component
export class MetricScaleScenario extends Scenario {
  async run(): Promise<void> {
    const t = new AnatomyLabTestDriver("t2_metric_scale")
    await t.waitForCleanPlacing()
    const s = await t.waitForPlacement()
    expect(s.anchorScale, "anchorScale").toEqual([1, 1, 1])
    expect(s.heightsCm.male, "heightsCm.male").toBeWithinRange(169.6 - 0.5, 169.6 + 0.5)
    expect(s.heightsCm.female, "heightsCm.female").toBeWithinRange(162.0 - 0.7, 162.0 + 0.7)
    t.log("RESULT", t.summary(s))
  }
}
