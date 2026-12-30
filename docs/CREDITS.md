# Vend3D product models

The four original models in [the Blender scene](../src/assets/3D/Vend3D.blend) replace the previous third-party meshes. The scene contains a collection per product. The app imports only the GLBs from the same directory. Keep the matching files under public/models in sync for seeded product URLs.

| Export | Editable mesh names | Other details |
| --- | --- | --- |
| shirt.glb | body | Drape shape key at zero by default |
| cap.glb | crown, brim | Panel seams, eyelets, button, strap and curved visor |
| mug.glb | body, handle | Hollow interior, rounded lip and foot |
| bottle.glb | body, lid | Fixed collar and seal |

For re-export, select one product collection, remove its display rotation and offset, and strip the product prefix from each object name. Export selected objects as GLB with Y up, active vertex colors, UVs, normals and shape keys. Keep each editable part as a single mesh with one material. The Blender scene uses metres. Studio centres and fits each GLB before projecting artwork.

Run the model-finishing unit tests to validate names, fitted anchors, public copies and the 1.5 MiB limit. The optional optimization command writes meshopt copies under public/models/optimized. The runtime uses the standard GLBs.
