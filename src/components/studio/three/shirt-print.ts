import { Matrix4, type Mesh, type Object3D, type Texture } from "three";

/** Project onto the rest pose so every vertex carries the print as it deforms. */
export function bindShirtPrint(body: Mesh, projector: Object3D, artwork: Texture) {
  body.updateWorldMatrix(true, false);
  projector.updateMatrix();
  const projection = new Matrix4().copy(projector.matrix).invert().multiply(body.matrixWorld);
  const material = body.material;
  if (Array.isArray(material)) throw new Error("The shirt needs a single fabric material.");
  const previous = material.onBeforeCompile;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.printSpace = { value: projection };
    shader.uniforms.artwork = { value: artwork };
    shader.vertexShader = `
      uniform mat4 printSpace;
      varying vec3 vPrint;
      ${shader.vertexShader}
    `.replace("#include <begin_vertex>", `
      #include <begin_vertex>
      vPrint = (printSpace * vec4(position, 1.0)).xyz;
    `);
    shader.fragmentShader = `
      uniform sampler2D artwork;
      varying vec3 vPrint;
      ${shader.fragmentShader}
    `.replace("#include <map_fragment>", `
      #include <map_fragment>
      if (all(lessThanEqual(abs(vPrint), vec3(0.5)))) {
        vec4 ink = texture2D(artwork, vPrint.xy + 0.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, ink.rgb, ink.a);
      }
    `);
  };
  material.needsUpdate = true;
  return () => {
    material.onBeforeCompile = previous;
    material.needsUpdate = true;
  };
}
