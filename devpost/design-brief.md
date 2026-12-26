---
status: draft
---

# Design brief: AnatomyLab AR — 1:1 Human Skeleton Explorer for SPECS

<!-- Filled in by plan-lens from Cristian Escalante's product decisions. Values Cristian did not state directly in the interview but that come from the project's own docs/architecture.md are marked (architecture default). Pure template defaults are marked (default). -->

**Audience:** Health science students (medicine, nursing, physical therapy), anatomy teachers, and curious learners who struggle to grasp true human skeletal proportions and male/female anatomical differences from small 2D textbook diagrams.

## The one spatial moment
Standing in your own room, you pinch the floor and two full 1:1 life-size human skeletons appear right there: a male (169.6 cm) and a female (162.0 cm, a disclosed morphological adaptation). You walk around them hands-free, switch between Side-by-Side (default), Male, and Female, filter by any of the 9 anatomical regions, and pinch one of the 40 bone groups to highlight it — in Side-by-Side the same bone lights up on both bodies — and read a single clean bilingual info card (English primary, Spanish subtitle) floating beside it.

## Why it belongs on glasses
- Uses: **draws in the world** (true 1:1 bodily scale anchored on your own floor) and **leaves your body free** (you physically walk around, crouch, and lean in to inspect the skull, ribcage, pelvis, and limbs with your hands free).
- Why it's better than the phone or laptop version: a textbook, laptop, or phone shows the skeleton small and flat, so you never feel its real height, depth, or the real size difference between the two pelvises. On glasses the skeletons share your floor and your scale: you compare them against your own body, and you move your head and feet — not a mouse — to change the view.

## Product or overlay
- Type: **product** — the virtual skeletons are the experience.
- What the real version would sense: **nothing** to recognize. It only needs the real floor, found with World Query (hit normal within 15° of vertical (architecture default)).
- Stand-in for the preview: **automatic floor fallback.** If there is no valid floor hit for 3 s, the placement guide sits 240 cm in front of the camera on the preview's known floor height, and a pinch/click confirms placement as usual (architecture default). Keep this fallback obvious and deterministic so Preview and LEAF can always finish placement.

## Where things live
- Where the user is looking during the main task: slightly down and forward at the skeletons on the floor, then up close at the bone they selected and the card beside it.
- **Placement guide:** on the floor where the user looks; a light outline with two footprints, not the full skeleton. Smoothed, since World Query updates at about 5 Hz (architecture default). Disappears once placed.
- **SkeletonAnchor:** on the floor at the confirmed point, default about **240 cm** in front of the user (architecture default). Rotates **only around Y** so the skeletons' front (+Z) faces the user at the moment of placement; after that it never follows the user. Scale is locked at **(1, 1, 1)**; no module changes it.
- **Male skeleton:** 169.6 cm tall, about 67 cm wide. In Male mode at x = 0; in Side-by-Side at **x = −37.5 cm** (the user's left) (architecture default).
- **Female skeleton:** 162.0 cm tall, about 64 cm wide. In Female mode at x = 0; in Side-by-Side at **x = +37.5 cm** (the user's right) (architecture default). Centers are 75 cm apart, leaving about 9 cm between the hands.
- **Floor labels:** `MALE 169.6 cm` and `FEMALE 162.0 cm` at each skeleton's feet, so sex is never communicated by color alone.
- **Dock:** compact floating dock with **Side-by-Side / Male / Female / Regions / Reset**, about **90 cm** from the user, below eye level and to one side of the skeletons so it never blocks them (architecture default). Not head-locked: it only repositions if the user walks more than 1.5 m away or loses sight of it for 2 s (architecture default).
- **Region selector:** opens from `Regions` and **temporarily replaces** the dock in the same spot (never two panels at once): 9 region buttons plus `Full Body` and `Isolate` (architecture default).
- **Info card:** one card only, next to the selected bone, at the group's catalog anchor point, with a thin leader line to the bone. When the user is closer than 0.6 m it slides aside so the bone stays dominant (architecture default).
- **Comfort note:** at 2.4 m one full skeleton fits in the SPECS view; both skeletons only fit fully at about 3.0 m. In Side-by-Side closer than 2.8 m, show a one-time hint "Step back to see both" (architecture default). The video's opening shot is filmed from 3.0 m.

## Hands and input
- **Place:** look at the floor + pinch (Preview: point + click). World Query hit, or the automatic fallback.
- **Switch mode:** pinch/poke `Side-by-Side`, `Male`, or `Female` on the dock. Switching keeps the current region and selection (the group IDs exist on both skeletons).
- **Filter by region:** pinch `Regions`, then one of the 9 regions. Default style dims everything outside the region (and disables its colliders); `Isolate` hides it entirely; `Full Body` restores.
- **Select a bone group:** pinch (Preview: click) any of the 40 bone groups. In Side-by-Side, the same `groupId` highlights on **both** skeletons and one card appears. Pinching the already-selected group clears the selection.
- **Reset:** pinch `Reset` from any state; returns to placement with no region, no selection, no card.
- **Move around:** walk / crouch on glasses; **WASD** to move, **Q/E** down/up, right-drag to look in Preview.
- Targets are big and highlight when aimed at: at least 4 cm at 110 cm, preferably 6 cm, with 1° spacing (architecture default). Bone colliders are simple boxes from the catalog (minimum 6 cm per side), never mesh colliders.
- Voice (if any) and the button that does the same job: **no voice.** Every action is a dock button or a pinch. The Lens runs 100% locally: no backend, no network, no AI or voice dependencies.

## When things show
- **Placement guide + "Pinch to place":** shows at start and after `Reset`; hides the moment placement is confirmed.
- **Skeletons:** appear on placement in Side-by-Side; hidden skeletons are fully **disabled** (mesh and colliders), not just made invisible. Both GLBs load at start; mode switches never instantiate or destroy anything.
- **Floor labels:** visible from more than 1.8 m away; bone names only appear through the card when the user selects something (architecture default).
- **Dock:** shows after placement; replaced by the region selector while it is open; returns when a region or `Full Body` is chosen.
- **Info card:** shows only while a bone group is selected; replaced (never stacked) when another group is selected; hides on deselect, `Reset`, or when a region change hides the selected group.
- **"Step back to see both":** shows once, in Side-by-Side, when the user is closer than 2.8 m.
- If something needs attention out of view: **none in this version.** An off-screen pointer to the selection is a later (P1) addition.

## Visual style
- **Bones:** bright ivory vertex colors (light `#E6DBC2`, cavity `#8A7A62`, baked AO), additive-display friendly; nothing approaches black.
- **Cartilage and intervertebral discs:** pale blue-tinted (`#B4D0D4`).
- **Three shared, opaque, unlit materials** for both skeletons (architecture default): Normal = vertex color × 0.85; **Dimmed** non-active bones = vertex color × 0.22 (on an additive display, darker reads as more transparent); **Selected** = vertex color × cyan tint `(0.55, 0.95, 1.0)`.
- **Info card:** light text on a dark translucent backing — near-white text `#F2F5F7` on blue-gray `#27343D`, cyan accent `#8CF2FF` (architecture default). At 110 cm: 45 px title, 35 px body. No dark text or icons, no drop shadows.
- **Card content (maximum):** English title (e.g. "Hip Bone · Left"), Spanish subtitle (e.g. "Coxal izquierdo"), one English description line (≤ 110 characters), and an optional sex-difference note (≤ 120 characters) worded with "typically" / "tends to". If the ♀/♂ glyphs don't render in the chosen font, use "F vs M".

## Done criteria
Each one can be checked in Lens Studio's preview (and is written as a LEAF scenario; see `docs/architecture.md` Section 6.4).
1. **Floor placement at 1:1 scale.** From a clean start, clicking the floor (or letting the automatic fallback appear and clicking) moves the Lens from `PLACING` to `COMPARING`; the anchor scale is exactly (1, 1, 1) and both skeletons' lowest point sits at floor level (0 ± 0.5 cm).
2. **Verified real heights.** After placement, the measured mesh heights are **169.6 ± 0.5 cm** (male) and **162.0 ± 0.7 cm** (female), and the floor labels read `MALE 169.6 cm` and `FEMALE 162.0 cm`.
3. **Mode switching.** Clicking `Male`, `Female`, and `Side-by-Side` on the dock leaves exactly the expected skeleton roots active each time (male only; female only; both, male on the left and female on the right), with no overlap.
4. **9-region filtering (Pelvis Isolate).** `Regions` → `Pelvis` → `Isolate` enters `REGION_FILTER` and leaves only the pelvis groups active (both hip bones and sacrum & coccyx, plus the groups that list Pelvis in `alsoShownInRegionIds`: hip labrum and pelvic symphyses). Every one of the 9 regions can be selected and `Full Body` restores the full skeleton.
5. **Linked 40-group selection + single bilingual InfoCard.** In Side-by-Side, clicking the female `grp_pelvis_hip_L` enters `INSPECTING`, highlights **two** nodes with that ID (one on each skeleton), and shows exactly **one** card titled "Hip Bone · Left" with the Spanish subtitle "Coxal izquierdo". Selecting another group replaces the card; there is never more than one.
6. **Clean Reset.** Clicking `Reset` from `INSPECTING` and from `REGION_FILTER` returns to `PLACING` with no region, no selection, and no card, and criterion 1 can be repeated immediately.

## Out of scope
- Backend, FastAPI, database, RAG, remote AI, or any network use.
- Voice commands, speech, or AI-generated answers.
- Joint simulation, rigging, skinning, or animated bones.
- Two-hand manipulation, zoom, or changing the skeletons' scale (1:1 is locked).
- Accounts, progress tracking, multi-user / Connected Lenses, persistence between sessions.
- A separate `Move` button: `Reset` handles re-placement in this version (`docs/architecture.md` lists `Move`; this brief's dock decision takes precedence).
- Later (P1, only after every done criterion passes): short placement/selection sounds, a palm menu mirroring the dock, an off-screen selection pointer, an overlaid pelvis outline from the other skeleton, and an `EN/ES` toggle for the description text.

## Risks and open questions
- **Third-party assets vs. "solely owned" rule (high).** The skeleton meshes are adapted from Z-Anatomy / BodyParts3D under CC BY-SA 4.0. This must be disclosed transparently in the README, `THIRD_PARTY_NOTICES.md`, the in-Lens/video credits, and the Devpost description; the eligibility question to Devpost should be sent early.
- **Female model honesty (high).** The female skeleton is an anthropometric **morphological adaptation** of the same base model made in Blender, not a scan of a real woman. Call both "life-size reference skeletons", never "average human"; speak of skeletal sex, not gender; no clinical or forensic claims. The risk that it looks like a scaled-down male is addressed by the geometric targets and renders in `docs/architecture.md` Section 4.3.
- **The male pelvis is only weakly marked.** Compare the *difference* between the two models; never call this male pelvis "typical".
- **Anatomy text accuracy (medium).** Card descriptions and sex-difference notes are general knowledge written for this project; a person must check them against a reference before submission.
- **Idea perceived as repeated (high).** "A 1:1 skeleton" has been done; linked Side-by-Side selection is the differentiator, so the video should open with it.
- **Preview performance (medium).** Side-by-Side is about 93,000 triangles on an Intel Iris Xe laptop; measure at the first milestone and cut to about 36,000 triangles per skeleton if Preview stutters.
- **Vertex colors (`COLOR_0`) may not reach the material (medium).** Check at the first milestone; a 1024 px texture atlas is the fallback.
- **Narrow field of view.** Both full skeletons only fit at about 3.0 m; at 2.4 m the outer hands are cut off in Side-by-Side. Kept by design, with the "Step back to see both" hint.
- **To verify during the build:** UI Kit package/component names, `InteractionKit.lspkg` import paths, the LEAF API for reading test snapshots, World Query behavior in this PC's Preview, and the SPECS 27 field of view (the comfort table uses legacy data).
- **Feel unproven (only real glasses can answer):** comfort over time, real hand-tracking reliability when pinching small bones, real floor detection, and on-device frame rate.

## Build notes for CLAD
- Build for SPECS so it runs and can be demonstrated in Lens Studio's preview. No SPECS device is available.
- Use Spectacles Interaction Kit (SIK) and UI Kit for all interactions, so they work with the mouse in Interactive Preview and with LEAF.
- Build any stand-in exactly as described above, and keep it obvious in the scene.
- Use real-world scale in centimeters. Keep content inside the user's view during the main task.
- The display is additive: black renders as transparent. Don't rely on black or very dark content to be seen; keep text light and readable from where the user stands.
- Get the basic flow working first, then add detail.
- Write LEAF scenarios for each done criterion, run them in preview, and report which pass. Say which criteria have no test.
- Don't record, identify, or follow people.

**Project-specific notes**
- Use `docs/architecture.md` (Sections 1, 2, 3, 5 and 6) for modules, state machine, data, and asset contracts. If it disagrees with this brief, this brief wins.
- SIK is now packaged as **Interaction Kit** (`InteractionKit.lspkg`, 4.0.0+); confirm current package names and import paths against the installed packages rather than old `SpectaclesInteractionKit.lspkg` examples.
- Assets are already in `Assets/ThirdParty_CC-BY-SA-4.0/`: `skeleton_male_ar.glb`, `skeleton_female_ar.glb`, `anatomy_catalog.json` (source of truth for 9 regions and 40 groups, bilingual text, anchors, and colliders), and `scale_reference_170cm.glb` (validation only; remove it from the final scene). Import GLBs with **Convert meters to centimeters** enabled. Put no original code inside that folder.
- Keep stable scene names for LEAF: `SkeletonAnchor`, `PlacementGuide`, `Dock`, `Btn_Male`, `Btn_Female`, `Btn_SideBySide`, `Btn_Regions`, `Btn_Reset`, `Btn_Isolate`, `Btn_FullBody`, `Btn_<regionId>`, `InfoCard`. Test hooks only **read** state; they never bypass the real interactions.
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
