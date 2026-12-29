import * as THREE from 'three';
import { trefoilPath, presets } from './presets.js';

export function createGeometry(width = 288, height = 112) {
  const geometry = new THREE.PlaneGeometry(1, 1, width, height);
  geometry.attributes.position.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('occlusion', new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count), 1));
  return geometry;
}

// Approximate the solid angle blocked by nearby loops of the knot.
// This depends on the surface coordinates, so it can be cached across frames.
function knotOcclusion(width, height) {
  const values = new Float32Array((width + 1) * (height + 1));
  const path = Array.from({ length: 48 }, (_, i) => trefoilPath(i * Math.PI / 24));
  const point = new THREE.Vector3(), normal = new THREE.Vector3(), delta = new THREE.Vector3();
  for (let i = 0; i < values.length; i++) {
    const u = (i % (width + 1)) / width;
    const v = 1 - Math.floor(i / (width + 1)) / height;
    point.copy(presets[0].fn(u, v, 0));
    normal.subVectors(point, trefoilPath(u * 2 * Math.PI)).normalize();
    let total = 0;
    for (const center of path) {
      delta.subVectors(center, point);
      const distance = delta.length();
      total += Math.max(0, normal.dot(delta) + 0.08) / (distance ** 3);
    }
    values[i] = Math.min(0.85, total * 0.045);
  }
  return values;
}

export function sampleSurface(geometry, preset, time) {
  const { position, uv, occlusion } = geometry.attributes;
  const { widthSegments: width, heightSegments: height } = geometry.parameters;
  const data = geometry.userData;
  const changed = data.preset !== preset;
  if (changed) {
    data.preset = preset;
    data.rotation = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(preset.pose ?? [0.42, -0.32, 0.14])));
    if (preset === presets[0]) {
      data.knotAO ??= knotOcclusion(width, height);
      occlusion.array.set(data.knotAO);
    } else {
      occlusion.array.fill(0);
    }
    occlusion.needsUpdate = true;
  }
  for (let i = 0; i < position.count; i++) {
    const { x, y, z } = preset.fn(uv.getX(i), uv.getY(i), time);
    position.setXYZ(i, x, y, z);
  }
  position.applyMatrix4(data.rotation);
  geometry.computeBoundingBox();
  const center = geometry.boundingBox.getCenter(new THREE.Vector3());
  const size = geometry.boundingBox.getSize(new THREE.Vector3());
  // Maintain a stable scale while the surface breathes.
  const fit = 2 / Math.max(size.x, size.y, size.z);
  if (changed) data.scale = fit;
  const scale = Math.min(data.scale, fit * 1.1);
  for (let i = 0; i < position.array.length; i += 3) {
    position.array[i] = (position.array[i] - center.x) * scale;
    position.array[i + 1] = (position.array[i + 1] - center.y) * scale;
    position.array[i + 2] = (position.array[i + 2] - center.z) * scale;
  }
  position.needsUpdate = true;
}

export function updateNormals(geometry) {
  geometry.computeVertexNormals();
  const { normal, position } = geometry.attributes;
  const { widthSegments: width, heightSegments: height } = geometry.parameters;
  // PlaneGeometry duplicates the boundary vertices at UV seams.
  function weld(a, b) {
    const p = position.array, n = normal.array;
    if (Math.abs(p[a] - p[b]) + Math.abs(p[a + 1] - p[b + 1]) + Math.abs(p[a + 2] - p[b + 2]) > 0.0001) return;
    if (n[a] * n[b] + n[a + 1] * n[b + 1] + n[a + 2] * n[b + 2] < 0.5) return;
    for (let i = 0; i < 3; i++) n[a + i] = n[b + i] = (n[a + i] + n[b + i]) / 2;
  }
  const stride = 3 * (width + 1);
  for (let i = 0; i <= height; i++) weld(i * stride, i * stride + width * 3);
  for (let i = 0; i <= width; i++) weld(i * 3, height * stride + i * 3);
}

// Limit projected extents during auto-rotation, independent of manual camera
// controls. Sampling the mesh accounts for depth on asymmetric surfaces.
export function fitRotation(mesh, distance) {
  const point = new THREE.Vector3();
  const vertices = mesh.geometry.attributes.position;
  let extent = 1;
  for (let i = 0; i < vertices.count; i++) {
    point.fromBufferAttribute(vertices, i).applyQuaternion(mesh.quaternion);
    extent = Math.max(extent, Math.max(Math.abs(point.x), Math.abs(point.y)) / 1.04 + point.z / distance);
  }
  mesh.scale.setScalar(1 / extent);
}
