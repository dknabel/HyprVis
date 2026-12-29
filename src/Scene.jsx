import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { applyMaterial, surfaceMaterial } from './material.js';
import { createGeometry, fitRotation, sampleSurface, updateNormals } from './surface.js';

const DURATION = 800;
const FOV = 30;
const DISTANCE = 1 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));

function createViewer(mount, frame) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  const canvas = renderer.domElement;
  mount.appendChild(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 50);
  camera.position.z = DISTANCE;
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.minDistance = 1.55;
  controls.maxDistance = 11;
  const geometry = createGeometry();
  const material = surfaceMaterial();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  scene.add(mesh);

  let props, morph, time = 0, angle = 0, last = 0, size;
  let dirty = true;
  controls.addEventListener('change', () => { dirty = true; });
  const point = new THREE.Vector3();
  const modelView = new THREE.Matrix4();
  const positions = geometry.attributes.position.array;

  function resize() {
    const { clientWidth: w, clientHeight: h } = mount;
    const { width, height, x, y } = frame.getBoundingClientRect();
    size = Math.min(width, height);
    dirty = true;
    const ratio = Math.min(window.devicePixelRatio, 2);
    if (canvas.width !== Math.floor(w * ratio) || canvas.height !== Math.floor(h * ratio)) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h);
    }
    camera.setViewOffset(size, size, (size - width) / 2 - x, (size - height) / 2 - y, w, h);
    camera.aspect = 1;
    camera.updateProjectionMatrix();
    if (props) renderer.render(scene, camera);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(mount);
  observer.observe(frame);
  resize();

  function update(next) {
    dirty = true;
    if (next.preset !== props?.preset) {
      // Bake the current orientation into the starting pose of the next morph.
      mesh.updateMatrix();
      geometry.attributes.position.applyMatrix4(mesh.matrix);
      mesh.rotation.set(0, 0, 0);
      const from = positions.slice();
      time = 0;
      sampleSurface(geometry, next.preset, time);
      if (props && !next.reducedMotion) {
        morph = { from, to: positions.slice(), start: performance.now() };
        positions.set(from);
      } else {
        updateNormals(geometry);
      }
      angle = 0;
    }
    props = next;
    applyMaterial(material, props);
  }

  function placeShadow() {
    // Sample the projected silhouette so the shadow follows orbit, pan and zoom.
    camera.updateMatrixWorld();
    mesh.updateMatrixWorld();
    modelView.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld);
    let bottom = -Infinity, left = Infinity, right = -Infinity;
    for (let i = 0; i < positions.length; i += 3 * 13) {
      point.fromArray(positions, i).applyMatrix4(modelView);
      const k = size * DISTANCE / (-2 * point.z);
      bottom = Math.max(bottom, -point.y * k);
      left = Math.min(left, point.x * k);
      right = Math.max(right, point.x * k);
    }
    const width = Math.min(right - left, size);
    frame.style.setProperty('--shadow-x', `${(left + right) / 2}px`);
    frame.style.setProperty('--shadow-y', `${bottom + size * 0.045}px`);
    frame.style.setProperty('--shadow-width', `${width * 0.7}px`);
  }

  function animate(now) {
    if (!props) return;
    const dt = Math.min((now - last) * 0.001, 0.05);
    last = now;
    const { preset, playing, animIntensity, rotationSpeed } = props;
    controls.update();
    if (!dirty && !morph && !(playing && (animIntensity || rotationSpeed))) return;
    dirty = false;
    if (morph) {
      const t = THREE.MathUtils.smoothstep(now - morph.start, 0, DURATION);
      for (let i = 0; i < positions.length; i++) {
        positions[i] = morph.from[i] + (morph.to[i] - morph.from[i]) * t;
      }
      geometry.attributes.position.needsUpdate = true;
      if (t === 1) morph = null;
      updateNormals(geometry);
    } else if (playing && animIntensity) {
      time += dt * 0.42 * animIntensity;
      sampleSurface(geometry, preset, time);
      updateNormals(geometry);
    }
    if (playing) angle += dt * 0.12 * rotationSpeed;
    mesh.rotation.set(0.15 * Math.sin(angle), 0.28 * Math.sin(angle), angle * 0.55);
    fitRotation(mesh, DISTANCE);
    placeShadow();
    renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(animate);

  function reset() {
    dirty = true;
    controls.reset();
    time = angle = 0;
    morph = null;
    geometry.userData.preset = null;
    sampleSurface(geometry, props.preset, 0);
    updateNormals(geometry);
  }

  function download() {
    // Render a centered, high-resolution square without the editor UI.
    const photo = camera.clone();
    photo.clearViewOffset();
    photo.zoom = 0.78;
    photo.updateProjectionMatrix();
    renderer.setPixelRatio(1);
    renderer.setSize(2048, 2048, false);
    renderer.setClearColor(props.bgColor, 1);
    renderer.render(scene, photo);
    const link = document.createElement('a');
    link.download = `hyprvis-${props.preset.name.toLowerCase().replaceAll(' ', '-')}.png`;
    link.href = canvas.toDataURL();
    link.click();
    renderer.setClearColor(0, 0);
    resize();
  }

  function dispose() {
    observer.disconnect();
    renderer.setAnimationLoop(null);
    controls.dispose();
    geometry.dispose();
    material.dispose();
    renderer.dispose();
    canvas.remove();
  }

  return { update, reset, download, dispose };
}

export default function Scene({ viewerRef, ...props }) {
  const mount = useRef(null);
  const frame = useRef(null);
  const errorRef = useRef(null);
  useEffect(() => {
    try {
      viewerRef.current = createViewer(mount.current, frame.current);
    } catch (error) {
      console.error(error);
      errorRef.current.hidden = false;
      return;
    }
    return () => {
      viewerRef.current.dispose();
      viewerRef.current = null;
    };
  }, [viewerRef]);

  useEffect(() => { viewerRef.current?.update(props); }, [viewerRef, props]);

  return (
    <>
      <div className="stage" ref={mount} aria-label={`Interactive 3D view of ${props.preset.name}`} />
      <div className="frame" style={{ opacity: props.opacity }} ref={frame}>
        <p hidden ref={errorRef} role="alert">Enable WebGL 2 in your browser to explore the surfaces.</p>
      </div>
    </>
  );
}
