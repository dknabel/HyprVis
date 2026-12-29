import { expect, it } from 'vitest';
import { Mesh, Vector3 } from 'three';
import { presets } from './presets.js';
import { createGeometry, fitRotation, sampleSurface, updateNormals } from './surface.js';

it.each(presets)('$name remains centered and finite as it animates', preset => {
  const geometry = createGeometry(96, 48);
  const mesh = new Mesh(geometry);
  const distance = 3.73;
  const point = new Vector3();
  for (const t of [0, 7, 20]) {
    sampleSurface(geometry, preset, t);
    updateNormals(geometry);
    mesh.rotation.set(0.12, 0.25, t * 0.15);
    fitRotation(mesh, distance);
    const { position, normal } = geometry.attributes;
    expect(normal.array.every(Number.isFinite)).toBe(true);
    geometry.computeBoundingBox();
    expect(geometry.boundingBox.getCenter(point).length()).toBeLessThan(0.00001);
    let extent = 0;
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyQuaternion(mesh.quaternion).multiplyScalar(mesh.scale.x);
      extent = Math.max(extent, Math.max(Math.abs(point.x), Math.abs(point.y)) / (1 - point.z / distance));
    }
    expect(extent).toBeLessThan(1.041);
  }
});

it('joins the trefoil normals at the tube seam', () => {
  const geometry = createGeometry(96, 48);
  sampleSurface(geometry, presets[0], 0);
  updateNormals(geometry);
  const { normal } = geometry.attributes;
  for (let i = 0; i <= 96; i++) {
    const a = new Vector3().fromBufferAttribute(normal, i);
    const b = new Vector3().fromBufferAttribute(normal, i + 97 * 48);
    expect(a.distanceTo(b)).toBeLessThan(0.01);
  }
});
