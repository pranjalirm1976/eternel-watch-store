// Builds simple hoodie-on-hanger 3D models (.glb) for testing, entirely from code, so there
// is no licence to worry about. DUMMY ASSETS: removed by `npm run db:clear-dummy`.
//
//   node apps/web/scripts/make-dummy-hoodie.mjs
//
// Layout follows DESIGN.md: metres, the hook's top at (0, 0, 0), hanging down -Y, facing +Z.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

// GLTFExporter writes binary files through the browser's FileReader; Node only has Blob.
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    void blob.arrayBuffer().then((buffer) => {
      this.result = buffer;
      this.onloadend?.();
    });
  }
  readAsDataURL(blob) {
    void blob.arrayBuffer().then((buffer) => {
      const base64 = Buffer.from(buffer).toString('base64');
      this.result = `data:${blob.type || 'application/octet-stream'};base64,${base64}`;
      this.onloadend?.();
    });
  }
};

const OUT = join(dirname(fileURLToPath(import.meta.url)), '../public/models');

/** Which seeded hoodies get one, in their colour. */
const HOODIES = [
  { slug: 'piped-zip-hoodie', colour: '#E9E4D8' },
  { slug: 'wave-hoodie', colour: '#432A21' },
  { slug: 'track-hoodie', colour: '#1A2442' },
];

const shade = (hex, by) => new THREE.Color(hex).multiplyScalar(by);

function hoodie(hex) {
  const root = new THREE.Group();
  root.name = 'HoodieOnHanger';
  const cloth = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.92, name: 'Fleece' });
  const rib = new THREE.MeshStandardMaterial({
    color: shade(hex, 0.8),
    roughness: 0.95,
    name: 'Rib',
  });
  const wood = new THREE.MeshStandardMaterial({ color: '#8A5A2B', roughness: 0.6, name: 'Wood' });
  const metal = new THREE.MeshStandardMaterial({
    color: '#B8B8B8',
    metalness: 1,
    roughness: 0.3,
    name: 'Metal',
  });
  const cord = new THREE.MeshStandardMaterial({ color: '#E8E4DA', roughness: 0.8, name: 'Cord' });
  const add = (geometry, material, name, setup = () => {}) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    setup(mesh);
    root.add(mesh);
    return mesh;
  };

  // Hanger: a metal hook, then a wooden bar along the shoulders.
  const hook = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.075, 0),
    new THREE.Vector3(0, -0.035, 0),
    new THREE.Vector3(0.012, -0.008, 0),
    new THREE.Vector3(0.03, 0, 0),
    new THREE.Vector3(0.045, -0.015, 0),
    new THREE.Vector3(0.04, -0.03, 0),
  ]);
  add(new THREE.TubeGeometry(hook, 24, 0.003, 8), metal, 'Hook');
  for (const side of [-1, 1]) {
    const bar = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.08, 0),
      new THREE.Vector3(side * 0.12, -0.105, 0),
      new THREE.Vector3(side * 0.215, -0.135, 0),
    ]);
    add(new THREE.TubeGeometry(bar, 16, 0.009, 10), wood, side < 0 ? 'HangerLeft' : 'HangerRight');
  }

  // Body: the outline of a hoodie front, given depth and rounded edges.
  const outline = new THREE.Shape();
  outline.moveTo(-0.07, -0.11);
  outline.quadraticCurveTo(-0.17, -0.12, -0.235, -0.155);
  outline.lineTo(-0.25, -0.42);
  outline.lineTo(-0.245, -0.71);
  outline.lineTo(0.245, -0.71);
  outline.lineTo(0.25, -0.42);
  outline.lineTo(0.235, -0.155);
  outline.quadraticCurveTo(0.17, -0.12, 0.07, -0.11);
  outline.quadraticCurveTo(0, -0.2, -0.07, -0.11);
  const body = new THREE.ExtrudeGeometry(outline, {
    depth: 0.1,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.02,
    bevelSegments: 6,
    curveSegments: 16,
  });
  body.translate(0, 0, -0.05);
  add(body, cloth, 'Body');

  // Ribbed hem and kangaroo pocket.
  add(new THREE.CapsuleGeometry(0.03, 0.43, 4, 12), rib, 'Hem', (m) => {
    m.rotation.z = Math.PI / 2;
    m.scale.set(1, 1, 2.1);
    m.position.set(0, -0.715, 0);
  });
  add(new THREE.BoxGeometry(0.26, 0.13, 0.012), cloth, 'Pocket', (m) => {
    m.position.set(0, -0.57, 0.087);
  });

  // Sleeves hang from the shoulders, slightly outwards, with cuffs.
  for (const side of [-1, 1]) {
    const name = side < 0 ? 'Left' : 'Right';
    const sleeve = add(new THREE.CylinderGeometry(0.06, 0.068, 0.55, 20), cloth, `Sleeve${name}`);
    sleeve.position.set(side * 0.285, -0.43, 0);
    sleeve.rotation.z = side * 0.12;
    const cuff = add(new THREE.CylinderGeometry(0.052, 0.058, 0.06, 20), rib, `Cuff${name}`);
    cuff.position.set(side * 0.318, -0.725, 0);
    cuff.rotation.z = side * 0.12;
    add(new THREE.SphereGeometry(0.07, 20, 12), cloth, `Shoulder${name}`, (m) => {
      m.position.set(side * 0.255, -0.19, 0);
      m.scale.set(0.9, 0.6, 0.9);
    });
  }

  // The hood lies flat against the back, with a soft collar round the neck at the front.
  add(new THREE.SphereGeometry(0.15, 32, 20), cloth, 'Hood', (m) => {
    m.scale.set(0.95, 1.15, 0.22);
    m.position.set(0, -0.27, -0.085);
  });
  add(new THREE.TorusGeometry(0.085, 0.026, 12, 40), rib, 'Collar', (m) => {
    m.rotation.x = Math.PI / 2 - 0.35;
    m.scale.set(1, 0.85, 1);
    m.position.set(0, -0.135, 0.01);
  });
  for (const side of [-1, 1]) {
    add(
      new THREE.CylinderGeometry(0.0025, 0.0025, 0.16, 6),
      cord,
      side < 0 ? 'CordLeft' : 'CordRight',
      (m) => {
        m.position.set(side * 0.03, -0.24, 0.088);
      },
    );
  }
  return root;
}

async function save(scene, file) {
  const glb = await new GLTFExporter().parseAsync(scene, { binary: true });
  writeFileSync(file, Buffer.from(glb));
  return glb.byteLength;
}

mkdirSync(OUT, { recursive: true });
for (const h of HOODIES) {
  const file = join(OUT, `dummy-procedural-${h.slug}.glb`);
  const bytes = await save(hoodie(h.colour), file);
  console.log(`${file} (${(bytes / 1024).toFixed(0)} KB)`);
}
