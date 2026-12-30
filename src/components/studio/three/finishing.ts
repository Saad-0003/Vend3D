import * as THREE from "three";
import type { PlaceholderKind } from "@/lib/products/config";

/** Dimensions are in the local coordinates of the four bundled meshes. */
export function addFinishing(root: THREE.Object3D, kind: PlaceholderKind) {
  function band(name: string, x: number, y: number, radius: number, section: number) {
    const source = root.getObjectByName(name);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius, section, 12, 96),
      source instanceof THREE.Mesh ? source.material : new THREE.MeshStandardMaterial(),
    );
    ring.name = name;
    ring.position.set(x, y, 0);
    ring.rotation.x = Math.PI / 2;
    root.add(ring);
  }
  if (kind === "mug") {
    band("body", -0.161, 0.925, 0.32, 0.02);
  } else if (kind === "bottle") {
    band("lid", 0, 0.803, 0.109, 0.004);
    band("lid", 0, 0.99, 0.089, 0.002);
  }
}

export function fabricCoordinates(geometry: THREE.BufferGeometry, cap: boolean) {
  const points = geometry.getAttribute("position");
  const uv = new Float32Array(points.count * 2);
  for (let i = 0; i < points.count; i++) {
    uv[2 * i] = 0.5 + points.getX(i);
    uv[2 * i + 1] = cap ? 0.5 - points.getZ(i) : points.getY(i);
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

export function fabricTexture(kind: PlaceholderKind, part: string) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#f5f5f5";
  ctx.fillRect(0, 0, 1024, 1024);
  ctx.strokeStyle = "#d6d6d6";
  for (let x = -1024; x <= 1024; x += 4) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 1024, 1024);
    ctx.stroke();
  }
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#929292";
  if (kind === "cap" && part === "crown") {
    ctx.translate(512, 432);
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      for (const offset of [-5, 0, 5]) {
        ctx.setLineDash(offset ? [4, 3] : []);
        ctx.lineWidth = offset ? 1.8 : 3;
        ctx.beginPath();
        ctx.moveTo(offset, 12);
        ctx.lineTo(offset, 680);
        ctx.stroke();
      }
    }
  } else if (kind === "cap") {
    ctx.setLineDash([4, 3]);
    for (const radius of [453, 465, 477]) {
      ctx.beginPath();
      ctx.ellipse(512, 525, 370, radius, 0, 0, Math.PI);
      ctx.stroke();
    }
  } else {
    ctx.setLineDash([5, 3]);
    for (const y of [989, 997]) {
      ctx.beginPath();
      ctx.moveTo(175, y);
      ctx.lineTo(849, y);
      ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
