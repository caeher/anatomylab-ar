import {scenariosIndex} from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator"
import {ScenarioMetadata} from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata"
import {BiomechanicalArticulationScenario} from "./BiomechanicalArticulationScenario"
import {FloorPlacementScenario} from "./FloorPlacementScenario"
import {FullCoverageAndPartsPanelScenario} from "./FullCoverageAndPartsPanelScenario"
import {LinkedSelectionScenario} from "./LinkedSelectionScenario"
import {MetricScaleScenario} from "./MetricScaleScenario"
import {ModeSwitchingScenario} from "./ModeSwitchingScenario"
import {RegionFilterScenario} from "./RegionFilterScenario"
import {ResetScenario} from "./ResetScenario"

/** Registers the §6.4 + §8.13 (v2) acceptance scenarios with LEAF. Lives on the root "LeafIndex" SceneObject. */
@component
export class AnatomyLabScenarioIndex extends BaseScriptComponent {
  @scenariosIndex
  static readonly scenarios: ScenarioMetadata[] = [
    {id: "t1_floor_placement", typename: FloorPlacementScenario.getTypeName()},
    {id: "t2_metric_scale", typename: MetricScaleScenario.getTypeName()},
    {id: "t3_mode_switching", typename: ModeSwitchingScenario.getTypeName()},
    {id: "t4_region_filter", typename: RegionFilterScenario.getTypeName()},
    {id: "t5_linked_selection", typename: LinkedSelectionScenario.getTypeName()},
    {id: "t6_reset", typename: ResetScenario.getTypeName()},
    {id: "t7_coverage_parts_panel", typename: FullCoverageAndPartsPanelScenario.getTypeName()},
    {id: "t8_articulation", typename: BiomechanicalArticulationScenario.getTypeName()}
  ]
}
