# Vend3D product models

The four PNGs in `public/products` were rendered from the active GLBs in Blender Cycles. The hero uses transparent renders of the relaxed tee in Signal, Ivory and Onyx while loading and when WebGL is unavailable.

The [relaxed tee](../src/assets/3D/RelaxedTee.blend) is the default shirt for Studio and the hero. The [original Blender scene](../src/assets/3D/Vend3D.blend) holds the other three products and the earlier, wider shirt. Its export, `shirt-boxy.glb`, is kept for comparison and is never loaded by the app. Keep the four active files under public/models in sync for seeded product URLs.

| Export | Editable mesh names | Other details |
| --- | --- | --- |
| shirt.glb | body | Drape, Hem, Sleeves and Ripple shape keys at zero by default |
| cap.glb | crown, brim | Panel seams, eyelets, button, strap and curved visor |
| mug.glb | body, handle | Hollow interior, rounded lip and foot |
| bottle.glb | body, lid | Fixed collar and seal |

For re-export, select one product collection, remove its display rotation and offset, and strip the product prefix from each object name. Export selected objects as GLB with Y up, active vertex colors, UVs, normals and shape keys. Keep each editable part as a single mesh with one material. The Blender scene uses metres. Studio centres and fits each GLB before projecting artwork.

For the relaxed tee, export the four shape keys with their normals. Use glTF Transform's quantize function with 16 bits for positions, 8 for normals and 14 for UVs. The loaders support KHR_mesh_quantization directly.

Run the model-finishing unit tests to validate names, fitted anchors, public copies and the 1.5 MiB limit. The optional optimization command writes meshopt copies under public/models/optimized.
