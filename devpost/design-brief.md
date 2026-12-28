---
status: draft
---

# Design brief: AnatomyLab AR — 1:1 Human Skeleton Explorer for SPECS

> Historical planning document. The shipped study flows now include bilingual elbow and knee guides, local quizzes and playback controls. See the [current walkthrough](../README.md) for implemented features and pending editor checks.
<!-- Filled in by plan-lens from Cristian Escalante's product decisions and updated for v2 (314-of-320-mesh / 271-unit selection coverage + synced male/female biomechanical joint articulation). Values from docs/architecture.md are marked (architecture default). -->

**Audience:** Health science students (medicine, nursing, physical therapy), anatomy teachers, and curious learners who struggle to grasp true human skeletal proportions, individual bones, joint mechanics, and male/female anatomical differences from small 2D textbook diagrams.

## The one spatial moment
Standing in your own room, you pinch the floor and two full 1:1 life-size human skeletons appear right there: a male (169.7 cm) and a female (162.1 cm, a disclosed morphological adaptation). You walk around them hands-free, switch between Side-by-Side (default), Male, and Female, filter by any of the 9 anatomical regions or browse every included bone via the `Bones` list, and select any of the **271 selectable anatomical units** (covering **314/320 source meshes**). In Side-by-Side the same bone lights up on both bodies, a single clean bilingual info card (English primary, Spanish subtitle) floats beside it, and you can play or step its anatomical joint movements — watching both 1:1 skeletons articulate in sync within physiological ranges of motion.

## Why it belongs on glasses
- Uses: **draws in the world** (true 1:1 bodily scale anchored on your own floor) and **leaves your body free** (you physically walk around, crouch, and lean in to inspect the skull, ribcage, pelvis, limbs, and moving joints with your hands free).
- Why it's better than the phone or laptop version: a textbook, laptop, or phone shows the skeleton small and flat, so you never feel its real height, depth, joint sweep in space, or the real size difference between the two pelvises. On glasses the skeletons share your floor and your scale: you compare them against your own body, and you move your head and feet — not a mouse — to change the view.

## Product or overlay
- Type: **product** — the virtual skeletons are the experience.
- What the real version would sense: **nothing** to recognize. It only needs the real floor, found with World Query (hit normal within 15° of vertical (architecture default)).
- Stand-in for the preview: **automatic floor fallback.** If there is no valid floor hit for 3 s, the placement guide sits **290 cm** in front of the camera on the preview's known floor height (fitting both 1:1 skeletons head-to-toe in the SPECS 27 view), and a pinch/click confirms placement as usual (architecture default). Keep this fallback obvious and deterministic so Preview and LEAF can always finish placement.

## Where things live
- Where the user is looking during the main task: slightly down and forward at the skeletons on the floor, then up close at the bone or moving joint they selected and the card beside it.
- **Placement guide:** on the floor where the user looks; a light outline with two footprints, not the full skeleton. Smoothed, since World Query updates at about 5 Hz (architecture default). Disappears once placed.
- **SkeletonAnchor:** on the floor at the confirmed point, default **290 cm** in front of the user (architecture default). Rotates **only around Y** so the skeletons' front (+Z) faces the user at the moment of placement; after that it never follows the user. Scale is locked at **(1, 1, 1)**; no module changes it.
- **Male skeleton:** 169.7 cm tall, about 67 cm wide. In Male mode at x = 0; in Side-by-Side at **x = −37.5 cm** (the user's left) (architecture default).
- **Female skeleton:** 162.1 cm tall, about 64 cm wide. In Female mode at x = 0; in Side-by-Side at **x = +37.5 cm** (the user's right) (architecture default). Centers are 75 cm apart, leaving about 9 cm between the hands.
- **Floor labels:** `MALE 169.7 cm` and `FEMALE 162.1 cm` at each skeleton's feet, so sex is never communicated by color alone.
- **Dock:** compact floating dock with **Side-by-Side / Male / Female / Regions / Bones / Reset Pose / Reset**, about **90 cm** from the user, below eye level and to one side of the skeletons so it never blocks them (architecture default). Not head-locked: it only repositions if the user walks more than 1.5 m away or loses sight of it for 2 s (architecture default).
- **Region selector:** opens from `Regions` and **temporarily replaces** the dock in the same spot (never two panels at once): 9 region buttons plus `Full Body` and `Isolate` (architecture default).
- **Parts / Bones panel:** opens from `Bones` in the same dock slot so every included bone/unit (all 271 units, grouped by region and 27 selection sets, including tiny bones like carpals and phalanges) is reachable without needing millimeter-precision pinches.
- **Info card:** one card only, next to the selected bone, at the group's catalog anchor point, with a thin leader line to the bone. Includes prev/next neighbor navigation within the bone's set and, when the selected unit belongs to an articulated joint, compact movement controls (movement selector, `Play`/`Pause`, `-`/`+` step, and `Reset Pose`). When the user is closer than 0.6 m it slides aside so the bone stays dominant (architecture default).
- **Comfort note:** at 2.9 m both full skeletons fit head-to-toe in the SPECS 27 view (Evening Outdoor preview environment gives clean contrast). In Side-by-Side closer than 2.8 m, show a one-time hint "Step back to see both" (architecture default).

## Hands and input
- **Place:** look at the floor + pinch (Preview: point + click). World Query hit, or the automatic fallback at 290 cm.
- **Switch mode:** pinch/poke `Side-by-Side`, `Male`, or `Female` on the dock. Switching keeps the current region, selection, pose, and motion playback (the 271 unit IDs and 137 joint pivots exist identically on both skeletons).
- **Filter by region:** pinch `Regions`, then one of the 9 regions. Default style dims everything outside the region (and disables its colliders); `Isolate` hides it entirely; `Full Body` restores.
- **Select any bone or bone group:** pinch (Preview: click) directly on the skeleton OR open `Bones` (`PartsPanel`) to pick any of the **271 anatomical units** (covering 314/320 source meshes). In Side-by-Side, the same `groupId` highlights on **both** skeletons and one card appears. Pinching the already-selected unit clears the selection.
- **Articulate joints:** from the InfoCard of any movable unit (263 movable units across **32 anatomical joints** and **49 physiological movements**), choose a movement (e.g., Flexion/Extension, Abduction/Adduction, Rotation), press `Play`/`Pause` or `-`/`+` step to animate the hierarchical joint pivot within physiological ROM limits — synchronized simultaneously on both male and female skeletons — and press `Reset Pose` to smoothly return to rest pose.
- **Reset:** pinch `Reset` from any state; immediately restores rest pose and returns to placement with no region, no selection, and no card.
- **Move around:** walk / crouch on glasses; **WASD** to move, **Q/E** down/up, right-drag to look in Preview.
- Targets are big and highlight when aimed at: at least 4 cm at 110 cm, preferably 6 cm, with 1° spacing (architecture default). Bone colliders are simple boxes from the catalog (minimum 6 cm per side), never mesh colliders.
- Voice (if any) and the button that does the same job: **no voice.** Every action is a dock button, panel item, or bone pinch. The Lens runs 100% locally: no backend, no network, no AI or voice dependencies.

## When things show
- **Placement guide + "Pinch to place":** shows at start and after `Reset`; hides the moment placement is confirmed.
- **Skeletons:** appear on placement in Side-by-Side; hidden skeletons are fully **disabled** (mesh and colliders), not just made invisible, though joint transforms remain synchronized so switching modes preserves pose. Both GLBs load at start; mode switches never instantiate or destroy anything.
- **Floor labels:** visible from more than 1.8 m away; bone names only appear through the card or `Bones` list (architecture default).
- **Dock:** shows after placement; replaced by the region selector or `Bones` panel while open; returns when closed or when a region/bone is chosen.
- **Info card:** shows only while a bone unit is selected; replaced (never stacked) when another unit is selected; hides on deselect, `Reset`, or when a region change hides the selected unit.
- **"Step back to see both":** shows once, in Side-by-Side, when the user is closer than 2.8 m.
- If something needs attention out of view: **none in this version.**

## Visual style
- **Bones:** bright ivory vertex colors (light `#E6DBC2`, cavity `#8A7A62`, baked AO), additive-display friendly; nothing approaches black.
- **Cartilage and intervertebral discs:** pale blue-tinted (`#B4D0D4`).
- **Three shared, opaque, unlit materials** for both skeletons (architecture default): Normal = vertex color × 0.85; **Dimmed** non-active bones = vertex color × 0.22 (on an additive display, darker reads as more transparent); **Selected** = vertex color × cyan tint `(0.55, 0.95, 1.0)`.
- **Info card:** light text on a dark translucent backing — near-white text `#F2F5F7` on blue-gray `#27343D`, cyan accent `#8CF2FF` (architecture default). At 110 cm: 45 px title, 35 px body. No dark text or icons, no drop shadows.
- **Card content (maximum):** English title (e.g. "Hip Bone · Left"), Spanish subtitle (e.g. "Coxal izquierdo"), one English description line (≤ 110 characters), an optional sex-difference note (≤ 120 characters) worded with "typically" / "tends to", neighbor arrows, and compact joint-motion controls when movable. If the ♀/♂ glyphs don't render in the chosen font, use "F vs M".

## Done criteria
Each one can be checked in Lens Studio's preview and verified via automated LEAF scenarios (see `docs/architecture.md` Sections 6.4 and 8.13).
1. **Floor placement at 1:1 scale (290 cm framing).** From a clean start, clicking the floor (or letting the automatic fallback appear at 290 cm and clicking) moves the Lens from `PLACING` to `COMPARING`; the anchor scale is exactly (1, 1, 1) and both skeletons' lowest point sits at floor level (0 ± 0.5 cm).
2. **Verified real heights.** After placement, the measured mesh heights are **169.7 ± 0.5 cm** (male) and **162.1 ± 0.7 cm** (female), and the floor labels match.
3. **Mode switching.** Clicking `Male`, `Female`, and `Side-by-Side` on the dock leaves exactly the expected skeleton roots active each time (male only; female only; both, male on the left and female on the right), preserving selection and pose.
4. **9-region filtering (Pelvis Isolate).** `Regions` → `Pelvis` → `Isolate` enters `REGION_FILTER` and leaves only the pelvis units active. Every one of the 9 regions can be selected and `Full Body` restores all 271 units.
5. **Full 271-unit coverage & PartsPanel reachability.** All 271 selectable units (covering 314/320 source meshes) are indexed identically on both skeletons, and small/internal bones are reachable via the `Bones` (`PartsPanel`) list as well as direct pinch.
6. **Linked selection + single bilingual InfoCard.** In Side-by-Side, selecting a unit (e.g. `grp_pelvis_hip_L`) enters `INSPECTING`, highlights **two** nodes with that ID (one on each skeleton), and shows exactly **one** bilingual card. Selecting another unit replaces the card; there is never more than one.
7. **Synced biomechanical joint articulation & Reset Pose.** Selecting a movable bone/joint (e.g. elbow, knee, shoulder, or jaw) and activating `Play` or `Step` rotates the hierarchical `pivot_*` node within physiological ROM limits, moving all descendant bones identically on both male and female skeletons; `Reset Pose` restores exact rest transforms.
8. **Clean Reset.** Clicking `Reset` from `INSPECTING` or `REGION_FILTER` (including while posed) immediately restores rest pose and returns to `PLACING` with no region, no selection, and no card, and criterion 1 can be repeated immediately.

## Out of scope
- Backend, FastAPI, database, RAG, remote AI, or any network use.
- Voice commands, speech, or AI-generated answers.
- Soft-tissue skinning, muscles, ligaments, or physics-based ragdoll simulation (articulation uses deterministic anatomical joint pivots and physiological ROM curves).
- Two-hand manipulation, zoom, or changing the skeletons' scale (1:1 is locked).
- Accounts, progress tracking, multi-user / Connected Lenses, persistence between sessions.
- Later (P1, only after every done criterion passes): short placement/selection sounds, a palm menu mirroring the dock, an off-screen selection pointer, and an `EN/ES` toggle for the description text.

## Risks and open questions
- **Third-party assets vs. "solely owned" rule (high).** The skeleton meshes are adapted from Z-Anatomy / BodyParts3D under CC BY-SA 4.0 (six middle-ear ossicles excluded due to unconfirmed provenance, as noted in `docs/architecture.md` §8.1). This must be disclosed transparently in the README, `THIRD_PARTY_NOTICES.md`, the in-Lens/video credits, and the Devpost description.
- **Female model honesty (high).** The female skeleton is an anthropometric **morphological adaptation** of the same base model made in Blender, not a scan of a real woman. Call both "life-size reference skeletons", never "average human"; speak of skeletal sex, not gender; no clinical or forensic claims.
- **Preview performance (medium).** Side-by-Side v2 is **94,372 triangles** (47,186 per skeleton, under the 100,000 hard limit) with 271 units and 137 pivots per skeleton; collider activation is scoped to the active region/filter and batching is monitored in Preview.
- **Feel unproven (only real glasses can answer):** comfort over time, real hand-tracking reliability when pinching small bones (mitigated by the `Bones` list), real floor detection, and on-device frame rate.

## Build notes for CLAD
- Build for SPECS so it runs and can be demonstrated in Lens Studio's preview. No SPECS device is available.
- Use Interaction Kit (`InteractionKit.lspkg`, 4.0.0+) and UI Kit for all interactions, so they work with the mouse in Interactive Preview and with LEAF.
- Build any stand-in exactly as described above, and keep it obvious in the scene.
- Use real-world scale in centimeters. Keep content inside the user's view during the main task.
- The display is additive: black renders as transparent. Don't rely on black or very dark content to be seen; keep text light and readable from where the user stands.
- Write LEAF scenarios for each done criterion, run them in preview, and report which pass. Say which criteria have no test.
- Don't record, identify, or follow people.

**Project-specific notes**
- Use `docs/architecture.md` (Sections 1–6 and **Section 8: Contrato v2**) for modules, state machine, data, joint kinematics, and asset contracts.
- Assets are already in `Assets/ThirdParty_CC-BY-SA-4.0/`: `skeleton_male_ar.glb`, `skeleton_female_ar.glb` (v2: 271 selectable units, 137 hierarchical `pivot_*` nodes, 47,186 tris each), `anatomy_catalog.json` (schema 2.0: 9 regions, 271 units, 27 selection sets, 32 joints, 49 movements), and `scale_reference_170cm.glb` (validation only; remove from final scene). Import GLBs with **Convert meters to centimeters** enabled. Put no original code inside that folder.
- Keep stable scene names for LEAF: `SkeletonAnchor`, `PlacementGuide`, `Dock`, `Btn_Male`, `Btn_Female`, `Btn_SideBySide`, `Btn_Regions`, `Btn_Bones`, `Btn_ResetPose`, `Btn_Reset`, `Btn_Isolate`, `Btn_FullBody`, `Btn_<regionId>`, `PartsPanel`, `InfoCard`. Test hooks only **read** state (plus read-only queries); they never bypass the real interactions.
- Lens starts in Side-by-Side. Everything runs locally: no network, no AI, no voice.
- Show the attribution (Z-Anatomy / BodyParts3D, CC BY-SA 4.0) and the female morphological-adaptation note in the Lens credits and README.

## After the build: judge it
This part is for you, after CLAD finishes.

1. **Does it work?** Ask your agent which LEAF tests passed and which done criteria have no test.
2. **Walk around it.** Open the preview in Interactive Preview. Use WASD to move, Q and E to go down and up, and right-drag (or hold Shift) to look around. Clicking acts as a pinch. Stand where a user would and look at the task.
3. **Ask the three questions.**
   - Does it use what I'm looking at?
   - Does it put something in my space, where it belongs?
   - Does it free my hands or let me keep my eyes up?
   - Would it be just as good on a phone? If so, what would make it need the glasses?
4. **Check comfort.**
   - Everything I need is in view while I do the task. Nothing sits at the edges, behind me, or stuck to my face.
   - Every control is within reach of someone standing there.
   - Text reads easily from where I stand. No dark UI disappearing.
   - Things show when needed and get out of the way.
5. **Label what you know.** Write "logic proven" next to anything the tests and preview show working, and "feel unproven" next to anything only real glasses could tell you (comfort over time, real hand tracking, real recognition).
6. **Fix with design notes, not code.** Tell your agent what to change in design terms, for example: "Move the step card 15 cm lower and next to the pan. Make the Next button twice as big. Re-run the tests." If a fix takes under a minute, like nudging a panel, do it yourself in the scene.
7. **Submit (Round 3 rules — these override the older template wording).** Record a demo video **under 2 minutes** (aim for about 1:55) of your Lens running in Lens Studio's preview, **public on YouTube**, in English or with English subtitles. Your repo, containing your Lens Studio project and this `devpost/` folder, can be **public, or private and shared with testing@devpost.com and jholmes@devpost.com**. In the README, credits, and Devpost description, transparently disclose the third-party Z-Anatomy / BodyParts3D meshes (CC BY-SA 4.0), any AI tooling used, and that the female skeleton is a morphological adaptation. Details are on the hackathon site: https://learn-specs.devpost.com/resources
