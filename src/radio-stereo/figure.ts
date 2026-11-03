// A small low-poly figure of Thành sitting on the right speaker, PS2 style:
// boxy shapes, flat shading and tiny pixel textures (nearest-neighbour, no smoothing).
// Dark messy hair with a fringe, brown eyes, moustache and goatee, black puffer jacket,
// jeans and blue trail shoes with yellow details. He nods along to the bass.
import * as THREE from 'three';

type Bag = <T extends { dispose: () => void }>(item: T) => T;

const pixelCanvas = (w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  return c;
};

const px = (ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w = 1, h = 1) => {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
};

const SKIN = '#e2b79a';
const SKIN_DARK = '#c9977a';
const HAIR = '#1d1714';
const HAIR_HI = '#3a2c24';

/** 16x16 face: brown eyes under a fringe, dark brows, thin moustache, goatee. */
const faceCanvas = () => pixelCanvas(16, 16, (c) => {
  px(c, SKIN, 0, 0, 16, 16);
  // fringe falling over the forehead
  px(c, HAIR, 0, 0, 16, 3);
  px(c, HAIR, 1, 3, 3, 1); px(c, HAIR, 6, 3, 4, 1); px(c, HAIR, 12, 3, 3, 1);
  px(c, HAIR, 7, 4, 2, 1);
  px(c, HAIR_HI, 3, 1, 2, 1); px(c, HAIR_HI, 10, 1, 2, 1);
  // brows
  px(c, '#2a1f19', 3, 5, 3, 1); px(c, '#2a1f19', 10, 5, 3, 1);
  // eyes: white, brown iris
  px(c, '#f1ece6', 3, 6, 3, 1); px(c, '#f1ece6', 10, 6, 3, 1);
  px(c, '#5a3520', 4, 6, 1, 1); px(c, '#5a3520', 11, 6, 1, 1);
  // nose
  px(c, SKIN_DARK, 7, 7, 2, 2); px(c, SKIN_DARK, 6, 9, 4, 1);
  // moustache, lips, goatee
  px(c, '#3a2a20', 5, 10, 6, 1); px(c, '#3a2a20', 4, 11, 1, 1); px(c, '#3a2a20', 11, 11, 1, 1);
  px(c, '#b87a68', 6, 11, 4, 1);
  px(c, '#3a2a20', 6, 13, 4, 2); px(c, '#4a3628', 7, 15, 2, 1);
  // cheek shading
  px(c, SKIN_DARK, 0, 8, 1, 6); px(c, SKIN_DARK, 15, 8, 1, 6);
});

/** Hair texture: dark with a few lighter strands. */
const hairCanvas = () => pixelCanvas(8, 8, (c) => {
  px(c, HAIR, 0, 0, 8, 8);
  px(c, HAIR_HI, 1, 1); px(c, HAIR_HI, 5, 2); px(c, HAIR_HI, 2, 5); px(c, HAIR_HI, 6, 6); px(c, HAIR_HI, 3, 3);
});

const skinCanvas = () => pixelCanvas(4, 4, (c) => { px(c, SKIN, 0, 0, 4, 4); px(c, SKIN_DARK, 0, 3, 4, 1); });

/** Black puffer jacket: quilted bands with a faint sheen between the seams. */
const pufferCanvas = () => pixelCanvas(8, 16, (c) => {
  for (let y = 0; y < 16; y += 4) {
    px(c, '#16171a', 0, y, 8, 4);
    px(c, '#2b2d32', 0, y + 1, 8, 1);
    px(c, '#050506', 0, y + 3, 8, 1);
  }
});

/** Jeans: mid blue denim with a darker seam. */
const denimCanvas = () => pixelCanvas(8, 8, (c) => {
  px(c, '#3d5f8f', 0, 0, 8, 8);
  px(c, '#4c70a3', 1, 1); px(c, '#4c70a3', 5, 3); px(c, '#4c70a3', 2, 6); px(c, '#33507a', 6, 5);
  px(c, '#2c4568', 7, 0, 1, 8);
});

/** Trail shoe: royal blue upper, yellow stripes and laces, black sole. */
const shoeCanvas = () => pixelCanvas(16, 8, (c) => {
  px(c, '#2347a8', 0, 0, 16, 8);
  px(c, '#1a2f78', 0, 0, 16, 1);
  px(c, '#e4d727', 3, 2, 1, 3); px(c, '#e4d727', 6, 2, 1, 3); px(c, '#e4d727', 9, 2, 1, 3);
  px(c, '#e4d727', 2, 5, 11, 1);
  px(c, '#121214', 0, 6, 16, 2);
  px(c, '#e4d727', 12, 6, 2, 1);
});

const zipCanvas = () => pixelCanvas(2, 8, (c) => { px(c, '#16171a', 0, 0, 2, 8); px(c, '#6c6f76', 0, 0, 1, 8); });

export type Figure = { group: THREE.Group; update: (t: number, beat: number, playing: boolean) => void };

export const createFigure = (bag: Bag): Figure => {
  const tex = (canvas: HTMLCanvasElement) => {
    const t = bag(new THREE.CanvasTexture(canvas));
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const mat = (canvas: HTMLCanvasElement, roughness = 0.85) =>
    bag(new THREE.MeshStandardMaterial({ map: tex(canvas), roughness, metalness: 0, flatShading: true }));
  const box = (w: number, h: number, d: number, m: THREE.Material | THREE.Material[]) => {
    const mesh = new THREE.Mesh(bag(new THREE.BoxGeometry(w, h, d)), m);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  const skin = mat(skinCanvas());
  const hair = mat(hairCanvas(), 0.95);
  const face = mat(faceCanvas());
  const puffer = mat(pufferCanvas(), 0.55);
  const denim = mat(denimCanvas());
  const shoe = mat(shoeCanvas(), 0.6);
  const zip = mat(zipCanvas(), 0.5);

  const group = new THREE.Group();

  // ---- hips sit on the speaker top at y = 0, facing +z (the front) ----
  const hips = new THREE.Group();
  hips.position.set(0, 8, 0);
  group.add(hips);
  hips.add(box(30, 14, 22, denim));

  // legs: thighs forward, shins hanging over the front edge
  const legs: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const thigh = box(13, 12, 32, denim);
    thigh.position.set(side * 8, -1, 16);
    hips.add(thigh);
    const knee = new THREE.Group();
    knee.position.set(side * 8, -1, 32);
    hips.add(knee);
    const shin = box(12, 34, 12, denim);
    shin.position.set(0, -17, 0);
    knee.add(shin);
    const foot = box(13, 9, 22, [shoe, shoe, shoe, shoe, shoe, shoe]);
    foot.position.set(0, -37, 5);
    knee.add(foot);
    legs.push(knee);
  }

  // upper body leans back a little, chilling
  const chest = new THREE.Group();
  chest.position.set(0, 7, -2);
  chest.rotation.x = -0.12;
  hips.add(chest);
  const torso = box(34, 42, 24, puffer);
  torso.position.y = 21;
  chest.add(torso);
  const zipper = box(2, 40, 1, zip);
  zipper.position.set(0, 21, 12.2);
  chest.add(zipper);
  const collar = box(30, 8, 22, puffer);
  collar.position.y = 44;
  chest.add(collar);

  // arms in puffy sleeves, hands resting on the speaker beside the hips
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 22, 38, 0);
    shoulder.rotation.x = 0.35;
    shoulder.rotation.z = side * 0.12;
    chest.add(shoulder);
    const sleeve = box(12, 36, 13, puffer);
    sleeve.position.y = -17;
    shoulder.add(sleeve);
    const hand = box(8, 8, 9, skin);
    hand.position.y = -38;
    shoulder.add(hand);
  }

  // head nods on a neck
  const neck = new THREE.Group();
  neck.position.set(0, 47, 1);
  chest.add(neck);
  const neckMesh = box(10, 8, 10, skin);
  neckMesh.position.y = 3;
  neck.add(neckMesh);
  const head = new THREE.Group();
  head.position.y = 7;
  neck.add(head);
  // box faces: +x, -x, +y, -y, +z (front), -z
  const skull = box(24, 26, 22, [skin, skin, hair, skin, face, hair]);
  skull.position.y = 13;
  head.add(skull);
  const ears = box(28, 7, 6, skin);
  ears.position.set(0, 12, -1);
  head.add(ears);
  // messy hair: a cap of boxes on top and at the back, tufts sticking out
  const hairTop = box(27, 8, 25, hair);
  hairTop.position.set(0, 27, -0.5);
  head.add(hairTop);
  const hairBack = box(26, 18, 5, hair);
  hairBack.position.set(0, 19, -11);
  head.add(hairBack);
  const fringe = box(25, 6, 4, hair);
  fringe.position.set(0, 23, 10);
  fringe.rotation.x = 0.35;
  head.add(fringe);
  for (const [x, y, z, rz] of [[-12, 25, 2, 0.5], [12, 24, 0, -0.45], [-4, 31, -4, 0.2], [6, 31, 3, -0.3], [0, 30, 8, 0.1]] as const) {
    const tuft = box(7, 6, 7, hair);
    tuft.position.set(x, y, z);
    tuft.rotation.set(0.3, z * 0.05, rz);
    head.add(tuft);
  }

  let nod = 0;
  const update = (t: number, beat: number, playing: boolean) => {
    // nod with the bass when music plays, otherwise a slow idle sway
    const target = playing ? Math.min(1, beat * 1.4) : 0;
    nod += (target - nod) * 0.35;
    const groove = playing ? Math.sin(t * Math.PI * 2 * 1.9) * 0.5 + 0.5 : 0;
    head.rotation.x = -0.05 + nod * 0.22 + groove * 0.06;
    head.rotation.z = playing ? Math.sin(t * 1.9) * 0.04 : Math.sin(t * 0.6) * 0.03;
    chest.rotation.x = -0.12 + nod * 0.04;
    chest.position.y = 7 + Math.sin(t * 1.6) * 0.4;
    // legs swing over the edge, out of step with each other
    legs[0].rotation.x = Math.sin(t * (playing ? 2.4 : 1.1)) * 0.18;
    legs[1].rotation.x = Math.sin(t * (playing ? 2.4 : 1.1) + 1.7) * 0.18;
  };
  update(0, 0, false);

  return { group, update };
};
