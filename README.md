# AnatomyLab AR

Explore two life-size skeletons side by side in a Lens Studio spatial experience. Follow the left elbow and knee through flexion, compare the two models and check what you learned. The lessons run locally.

## Open and try it

1. Clone this repository and open `anatomylab-ar.esproj` in Lens Studio 5.25+ with the project packages available. Let the assets import. Check the compiler and open the supplied `Assets/Scene.scene` if needed.
2. In Preview select the SPECS 27 profile and a tracked environment with a floor. Aim at a valid floor surface and confirm placement using the reticle. Point at a control and pinch thumb and index finger. Leave about one second between presses.
3. For the **elbow**, start with no region filter and press **Guide**. Use **Next** twice to move from humerus to radius to ulna. Watch both forearms flex. Use the card arrows to revisit steps. Try Play/Pause, Rate, Arc and Reset Pose.
4. Press **Quiz**. Pick a wrong answer, then switch to **ES**. The hint changes language without erasing the attempt. Finish the four questions. The result separates completion from first-try answers. Choose **Libre**, then **EN** to return to English.
5. For the **knee**, choose **Regions → Legs → Done → Guide**. Follow femur, patella and tibia. Watch the kneecap during flexion. The card reports model angle, playback range and average speed. Try the knee quiz and replay the guide.
6. In free exploration, use **Bones** for small or occluded units. **Focus → 2x → Restore** isolates, enlarges and restores an individual selection. Groups skip enlargement. Restore before comparing sizes. **Reset** returns to floor placement.

## Choose a lesson or practise on the model

Close any open card and choose **Lessons**. The menu counts distinct quizzes completed since Reset. Choose Elbow, Knee or Rotation. For Rotation, follow the humerus, ulna and radius. Watch the radius rotate around the ulna. In the full arc the readout moves from 80° of supination through neutral to 80° of pronation. The values describe the model. Use Quiz to test the longitudinal axis and bone relationships.

Choose **Lessons → Find 3D** for six left-sided targets. Use the skeleton’s own left, even when it faces you. Pinch a bone on either model. A miss names the bone you picked and keeps the same target. Switch views or language without losing your place. After the sixth target, **Review** repeats just the ones you missed. A perfect round offers **Repeat**. Use Menu to return to lessons or Free to restore normal selection. Picking a part from Bones returns to exploration. Progress stays in memory.

## Verification

Offline checks run with Python 3, Node 22+ and TypeScript 5.7.3 available to Node. For an existing external TypeScript installation, set NODE_PATH to its node_modules directory.

```sh
python3 tools/verify-delivery.py
node tools/study-test.cjs
```

These checks exercise asset structure, dock callbacks with simulated UIKit, guide and quiz logic, pose calculations and projected panel geometry. They cannot verify Lens compilation, device tracking, display clipping or physical gestures.

**Pending editor checks** — Run the scenarios registered in `Assets/Scripts/Testing/Leaf/AnatomyLabScenarioIndex.ts` in LEAF. Check `t8_articulation` for synchronized elbow motion, a wrong answer, EN to ES switching, 4/4 completion with 3/4 first try and restart. The same scenario also attempts a wrong model hit and a correct hit on the other skeleton. Manually replay the knee and rotation flows above. Check both edges of the display while walking, opening panels and looking down at the knee. Confirm text remains readable and controls reachable. See [technical notes](docs/architecture.md#9-aprendizaje-local-y-verificación-de-la-rama-learningelbow) for the test procedure.

## Scope and credits

The language toggle covers study prompts, quiz feedback and descriptions. Some shared controls retain English labels. Dimming uses opaque materials. The motions are educational approximations and have no clinical validation.

Each skeleton contains 271 selectable units, 137 pivots and 47,186 triangles. The inventory covers 314 of 320 source meshes. Six ear ossicle meshes remain [excluded](docs/license-exclusion-check.md). Adaptations of Z-Anatomy by Gauthier Kervyn and contributors, with historical BodyParts3D attribution, are distributed under CC BY-SA 4.0. See [full credits, modifications and asset terms](THIRD_PARTY_NOTICES.md).
