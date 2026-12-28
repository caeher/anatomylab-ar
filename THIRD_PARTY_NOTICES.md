# Third-Party Notices and Asset Attribution

## Human Skeleton 3D Models (CC BY-SA 4.0)

The 3D human skeleton assets in `Assets/ThirdParty_CC-BY-SA-4.0/` (`skeleton_male_ar.glb`, `skeleton_female_ar.glb`, and `anatomy_catalog.json`) are adapted third-party anatomical models, NOT original geometry created from scratch.

### Original Sources & Credits
- **Z-Anatomy:** Created by Gauthier Kervyn and contributors.
  - Repository: https://github.com/Z-Anatomy/Models-of-human-anatomy
  - FBX distribution (`SkeletalSystem100.fbx`, `Joints100.fbx`) by Lluís Vinent Juanico: https://github.com/LluisV/Z-Anatomy/tree/PC-Version/Resources/Models/FBX
  - License: **Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)** — https://creativecommons.org/licenses/by-sa/4.0/
- **BodyParts3D (Historical Upstream Source):** Created by Kousaku Okubo and contributors, The Database Center for Life Science (DBCLS).
  - Historical license preserved in Z-Anatomy attribution: **CC BY-SA 2.1 Japan** — https://creativecommons.org/licenses/by-sa/2.1/jp/
  - Current DBCLS BodyParts3D license: CC BY 4.0 — https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html

### Adaptations Made During the Hackathon Submission Period
1. **Male 1:1 AR Skeleton (`skeleton_male_ar.glb`):** Selected 314 of the 320 source skeletal/cartilage meshes (excluding the six middle-ear ossicles because their exact provenance could not be confirmed), preserved true 1:1 metric scale (1.697 m), aligned feet to floor origin (0,0,0), grouped into 9 anatomical regions and 271 selectable ASCII node groups, decimated to 47,186 triangles with baked vertex colors (AO + bone/cartilage/teeth palette), and exported to GLB.
2. **Female 1:1 AR Skeleton (`skeleton_female_ar.glb`):** Created via a reproducible anthropometric morphological adaptation in Blender 5.3.1 directly from the Z-Anatomy base skeleton (no external hybrid meshes): stature adapted to 1.621 m with anatomically informed sexual dimorphism (wider pelvic inlet and subpubic angle, shorter/wider sacrum, flared iliac blades, proportionally narrower shoulders/thorax, more gracile long bones and mandible), then optimized to the exact same 9-region / 271-unit hierarchy and 47,186 triangles. This model is explicitly disclosed as a **morphological adaptation** for educational visualization, not a clinical or single-individual CT scan.

### Excluded assets
The six middle-ear ossicles (malleus, incus and stapes, left and right) are excluded from both GLBs and the selectable catalog. The upstream FBX distribution also credits a University of Dundee inner-ear asset under CC BY-NC-SA 4.0 (https://github.com/LluisV/Z-Anatomy/blob/PC-Version/Resources/Models/License.txt); the exact provenance of the ossicle meshes remains unconfirmed. They are retained only as inventory records with an exclusion reason.

### License Separation
- All adapted 3D assets and derived anatomical catalog files under `Assets/ThirdParty_CC-BY-SA-4.0/` remain licensed under **CC BY-SA 4.0**.
- All original Lens Studio TypeScript scripts, UI logic, LEAF tests, and project documentation created for this hackathon are separate original work by Cristian Escalante.
