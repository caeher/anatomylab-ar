import {scenariosIndex} from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator"
import {ScenarioMetadata} from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata"
import {FloorPlacementScenario} from "./FloorPlacementScenario"
import {LinkedSelectionScenario} from "./LinkedSelectionScenario"
import {MetricScaleScenario} from "./MetricScaleScenario"
import {ModeSwitchingScenario} from "./ModeSwitchingScenario"
import {RegionFilterScenario} from "./RegionFilterScenario"
import {ResetScenario} from "./ResetScenario"

/** Registers the §6.4 acceptance scenarios with LEAF. Lives on the root "LeafIndex" SceneObject. */
@component
export class AnatomyLabScenarioIndex extends BaseScriptComponent {
  @scenariosIndex
  static readonly scenarios: ScenarioMetadata[] = [
    {id: "t1_floor_placement", typename: FloorPlacementScenario.getTypeName()},
    {id: "t2_metric_scale", typename: MetricScaleScenario.getTypeName()},
    {id: "t3_mode_switching", typename: ModeSwitchingScenario.getTypeName()},
    {id: "t4_region_filter", typename: RegionFilterScenario.getTypeName()},
    {id: "t5_linked_selection", typename: LinkedSelectionScenario.getTypeName()},
    {id: "t6_reset", typename: ResetScenario.getTypeName()}
  ]
}
