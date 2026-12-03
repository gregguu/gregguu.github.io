/*
 * The cozy room in 3D, for "Detailed graphics". cozy.js loads this only when
 * someone catches the dog, so nobody else downloads three.js.
 *
 * The furniture and the two dogs are Meshy models (made from pictures, cut
 * down to 10K-30K triangles, textures shrunk to WebP). Everything else (walls,
 * window, rug, sky, light) is built here.
 *
 * The light follows the visitor's own clock: sun through the window by day,
 * gold at dawn and dusk, and at night a dark room lit by candles and the moon.
 *
 * Build: see README.md in this folder. The output is assets/js/cozy3d.js.
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, Box3, Vector3, Vector2, Color,
  BoxGeometry, PlaneGeometry, CircleGeometry, CylinderGeometry, SphereGeometry, BufferGeometry, BufferAttribute,
  MeshStandardMaterial, MeshBasicMaterial, ShaderMaterial, PointsMaterial, SpriteMaterial,
  Sprite, Points, CanvasTexture, SRGBColorSpace, RepeatWrapping,
  HemisphereLight, DirectionalLight, PointLight, PCFShadowMap, ACESFilmicToneMapping,
  AdditiveBlending, DoubleSide, Raycaster, PMREMGenerator, MathUtils, LoadingManager
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

// ---------------------------------------------------------------- the room
const ROOM = { x0: -3, x1: 3, z0: -2.25, z1: 2.0, h: 2.7, t: 0.12 };
const WIN = { z0: -1.15, z1: 0.15, y0: 0.9, y1: 2.2 }; // the window in the left wall

// Where everything stands: bottom-centre position (metres), size, turn.
const PLACE = {
  sofa: { pos: [0.35, 0, -1.7], scale: 1.05, rot: 0 },
  tv: { pos: [2.3, 0, -1.8], scale: 0.72, rot: -0.42 },
  lamp: { pos: [-1.05, 0, -1.95], scale: 0.9, rot: 0.3 },
  bookshelf: { pos: [-2.2, 0, -1.98], scale: 1.0, rot: 0 },
  plant: { pos: [-2.42, 0, 0.9], scale: 0.56, rot: 0.6 },
  table: { pos: [0.35, 0, -0.42], scale: 0.5, rot: 0.2 },
  dogbed: { pos: [-1.25, 0, 0.5], scale: 0.52, rot: 0.3 },
  dogSleep: { pos: [-1.25, 0, 0.5], scale: 0.4, rot: 0.85 },
  dogAwake: { pos: [-1.25, 0, 0.5], scale: 0.4, rot: 0.75 },
  laptop: { pos: [-0.12, 0, -1.55], scale: 0.24, rot: 0.25 },
  mug: { pos: [0.6, 0, -0.32], scale: 0.24, rot: -0.6 }
};

// spots inside the models (their own coordinates, before placing)
const WICKS = [[0.167, 0.711, -0.124], [-0.14, 0.593, -0.061], [-0.012, 0.509, 0.195]];
const LAMP_BULB = [0, 0.68, 0];
const TV_SCREEN = { c: [0, 0.59, 0.068], w: 1.16, h: 0.58 };

// ---------------------------------------------------------------- the clock
// The look of the room through the day, by hour. Between two hours it blends.
const KEYS = [
  [0, "night"], [5.2, "night"], [6.4, "dawn"], [8, "day"], [16.5, "day"], [18.6, "dusk"], [20.3, "night"], [24, "night"]
];
const LOOKS = {
  night: { hs: "#3b4874", hg: "#14161f", h: 0.35, sc: "#93a9ff", s: 0.75, el: 42, top: "#060a1c", bot: "#1a2446", stars: 1, env: 0.08, beam: 0.10, exp: 1.05, fc: "#a9b8ff", f: 0.6 },
  dawn: { hs: "#ffd0b4", hg: "#3a2a30", h: 0.38, sc: "#ffb27a", s: 2.8, el: 11, top: "#7084c4", bot: "#ffb48c", stars: 0.15, env: 0.25, beam: 0.42, exp: 1.0, fc: "#ffe2cc", f: 0.35 },
  day: { hs: "#e1ebff", hg: "#6b5545", h: 0.6, sc: "#fff1dc", s: 3.8, el: 36, top: "#5a9fe5", bot: "#d2e9fb", stars: 0, env: 0.3, beam: 0.34, exp: 1.0, fc: "#fff6ea", f: 0.3 },
  dusk: { hs: "#ffb89c", hg: "#3a2430", h: 0.32, sc: "#ff9a5c", s: 2.9, el: 9, top: "#4a4e98", bot: "#ff9c6c", stars: 0.2, env: 0.22, beam: 0.48, exp: 1.0, fc: "#ffd9c4", f: 0.35 }
};

function lookAt(hour) {
  let i = 0;
  while (i < KEYS.length - 2 && hour >= KEYS[i + 1][0]) i++;
  const [h0, a] = KEYS[i], [h1, b] = KEYS[i + 1];
  const k = h1 > h0 ? MathUtils.smoothstep(hour, h0, h1) : 0;
  const A = LOOKS[a], B = LOOKS[b], out = {};
  for (const key in A) {
    if (typeof A[key] === "number") out[key] = A[key] + (B[key] - A[key]) * k;
    else out[key] = new Color(A[key]).lerp(new Color(B[key]), k);
  }
  // morning sun comes in from the front of the window, evening sun from the back
  out.az = MathUtils.lerp(0.65, -0.45, MathUtils.clamp((hour - 6) / 13, 0, 1));
  return out;
}

// ---------------------------------------------------------------- little textures
function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return c;
}
function tex(c, srgb = true) {
  const t = new CanvasTexture(c);
  if (srgb) t.colorSpace = SRGBColorSpace;
  return t;
}
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function floorTexture() {
  const c = canvas(1024, 1024), g = c.getContext("2d"), r = rng(7);
  const rows = 12, rh = 1024 / rows;
  for (let j = 0; j < rows; j++) {
    let x = -r() * 400;
    while (x < 1024) {
      const len = 260 + r() * 360;
      const tone = 0.82 + r() * 0.3;
      g.fillStyle = `rgb(${Math.round(150 * tone)},${Math.round(101 * tone)},${Math.round(64 * tone)})`;
      g.fillRect(x, j * rh, len, rh);
      // grain
      g.globalAlpha = 0.12;
      for (let k = 0; k < 9; k++) {
        g.fillStyle = r() < 0.5 ? "#4a2c18" : "#c99a6c";
        g.fillRect(x, j * rh + r() * rh, len, 1 + r() * 2);
      }
      g.globalAlpha = 1;
      g.fillStyle = "rgba(40,22,12,0.75)";
      g.fillRect(x, j * rh, 3, rh);
      x += len;
    }
    g.fillStyle = "rgba(40,22,12,0.8)";
    g.fillRect(0, j * rh, 1024, 3);
  }
  const t = tex(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(3, 2.2);
  t.anisotropy = 4;
  return t;
}

function rugTexture() {
  const c = canvas(512, 512), g = c.getContext("2d");
  g.translate(256, 256);
  const ring = (r, w, col) => { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.lineWidth = w; g.strokeStyle = col; g.stroke(); };
  g.fillStyle = "#e8ddcc"; g.beginPath(); g.arc(0, 0, 254, 0, Math.PI * 2); g.fill();
  ring(236, 10, "#cdbfa9");
  ring(214, 4, "#b9a68b");
  for (let i = 0; i < 36; i++) {
    g.save(); g.rotate(i / 36 * Math.PI * 2);
    g.fillStyle = i % 2 ? "#c2ae92" : "#a98e6f";
    g.fillRect(222, -5, 10, 10);
    g.restore();
  }
  ring(120, 3, "#d3c5b0");
  return tex(c);
}

function paintingTexture() {
  const c = canvas(256, 160), g = c.getContext("2d"), r = rng(3);
  const sky = g.createLinearGradient(0, 0, 0, 110);
  sky.addColorStop(0, "#9fb7c9"); sky.addColorStop(1, "#e6d9c3");
  g.fillStyle = sky; g.fillRect(0, 0, 256, 160);
  const ridge = (y, amp, col, seed) => {
    const rr = rng(seed);
    g.fillStyle = col; g.beginPath(); g.moveTo(0, 160);
    for (let x = 0; x <= 256; x += 8) g.lineTo(x, y - Math.abs(Math.sin(x * 0.02 + seed)) * amp - rr() * 8);
    g.lineTo(256, 160); g.fill();
  };
  ridge(95, 45, "#7d8f8e", 1);
  ridge(115, 30, "#5d7a5c", 2);
  ridge(135, 18, "#3f6146", 3);
  g.fillStyle = "rgba(255,255,255,0.7)";
  for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(40 + i * 60 + r() * 20, 25 + r() * 15, 22, 6, 0, 0, Math.PI * 2); g.fill(); }
  return tex(c);
}

// a soft round dot, for glows, dust and steam
function dotTexture(inner = "rgba(255,255,255,1)", outer = "rgba(255,255,255,0)") {
  const c = canvas(64, 64), g = c.getContext("2d");
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, inner); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return tex(c);
}

function flameTexture() {
  const c = canvas(64, 128), g = c.getContext("2d");
  const gr = g.createRadialGradient(32, 92, 2, 32, 80, 60);
  gr.addColorStop(0, "rgba(255,255,240,1)");
  gr.addColorStop(0.25, "rgba(255,226,140,0.95)");
  gr.addColorStop(0.55, "rgba(255,140,40,0.55)");
  gr.addColorStop(1, "rgba(255,90,20,0)");
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(32, 4);
  g.bezierCurveTo(52, 50, 58, 90, 32, 124);
  g.bezierCurveTo(6, 90, 12, 50, 32, 4);
  g.fill();
  return tex(c);
}

function textSprite(text, color, size = 64) {
  const c = canvas(size, size), g = c.getContext("2d");
  g.font = `bold ${Math.round(size * 0.7)}px system-ui, sans-serif`;
  g.textAlign = "center"; g.textBaseline = "middle";
  g.lineWidth = size * 0.08; g.strokeStyle = "rgba(20,16,30,0.6)";
  g.strokeText(text, size / 2, size / 2);
  g.fillStyle = color; g.fillText(text, size / 2, size / 2);
  return tex(c);
}

function heartTexture() {
  const c = canvas(64, 64), g = c.getContext("2d");
  g.fillStyle = "#ff5d7a";
  g.beginPath();
  g.moveTo(32, 54);
  g.bezierCurveTo(4, 34, 8, 8, 32, 20);
  g.bezierCurveTo(56, 8, 60, 34, 32, 54);
  g.fill();
  g.fillStyle = "rgba(255,255,255,0.7)";
  g.beginPath(); g.ellipse(22, 22, 5, 3, -0.6, 0, Math.PI * 2); g.fill();
  return tex(c);
}

// ---------------------------------------------------------------- the sky outside
function drawSky(c, look, t, star) {
  const g = c.getContext("2d"), W = c.width, H = c.height;
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, "#" + look.top.getHexString());
  gr.addColorStop(1, "#" + look.bot.getHexString());
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  if (look.stars > 0.02) {
    const r = rng(11);
    for (let i = 0; i < 140; i++) {
      const x = r() * W, y = r() * H * 0.8, tw = 0.6 + 0.4 * Math.sin(t * (1 + r() * 2) + i);
      g.globalAlpha = look.stars * tw * (0.4 + r() * 0.6);
      g.fillStyle = "#fff";
      g.fillRect(x, y, r() < 0.15 ? 2 : 1, r() < 0.15 ? 2 : 1);
    }
    // the moon
    g.globalAlpha = look.stars;
    g.fillStyle = "#f4f1e0";
    g.beginPath(); g.arc(W * 0.62, H * 0.22, 16, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#" + look.top.getHexString();
    g.beginPath(); g.arc(W * 0.62 + 7, H * 0.22 - 4, 14, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1;
  }
  if (look.stars < 0.6) {
    // a few soft clouds by day
    const r = rng(5);
    g.globalAlpha = (1 - look.stars) * 0.5;
    g.fillStyle = "#fff";
    for (let i = 0; i < 5; i++) {
      const x = ((r() * W + t * 4 * (0.5 + r())) % (W + 120)) - 60, y = 30 + r() * H * 0.4;
      g.beginPath(); g.ellipse(x, y, 40 + r() * 30, 8 + r() * 6, 0, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }
  if (star) {
    // a shooting star (night) or a bird (day) crossing
    const p = star.p;
    if (star.kind === "star") {
      const x = W * (0.85 - p * 0.7), y = H * (0.1 + p * 0.35);
      const tail = g.createLinearGradient(x, y, x + 60, y - 30);
      tail.addColorStop(0, "rgba(255,255,255,0.95)"); tail.addColorStop(1, "rgba(255,255,255,0)");
      g.strokeStyle = tail; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 60, y - 30); g.stroke();
    } else {
      const x = W * (-0.1 + p * 1.2), y = H * (0.4 - Math.sin(p * Math.PI) * 0.15), f = Math.sin(t * 18) * 5;
      g.strokeStyle = "#2b2b38"; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x - 8, y - f); g.lineTo(x, y); g.lineTo(x + 8, y - f); g.stroke();
    }
  }
}

// ---------------------------------------------------------------- the TV
const TICKER = "SYSTEMBUDDY NEWS  •  Local dog named best boy, ninth year running  •  Wizard spotted near the asteroid field, refuses to comment  •  Tickets are down 40% since the help desk got a terminal  •  ";
function drawTV(c, ch, t) {
  const g = c.getContext("2d"), W = c.width, H = c.height;
  g.imageSmoothingEnabled = false;
  if (ch === 1) {
    // a space shooter on loop
    g.fillStyle = "#05060f"; g.fillRect(0, 0, W, H);
    const r = rng(2);
    for (let i = 0; i < 70; i++) {
      const sp = 20 + r() * 60, x = (r() * W - t * sp) % W, y = r() * H;
      g.fillStyle = r() < 0.3 ? "#9fc6ff" : "#ffffff";
      g.fillRect((x + W) % W, y, 2, 2);
    }
    const sy = H / 2 + Math.sin(t * 1.7) * H * 0.25;
    g.fillStyle = "#dfe8ff"; g.fillRect(40, sy - 3, 18, 6); g.fillRect(46, sy - 9, 6, 18);
    g.fillStyle = "#4fd1ff"; g.fillRect(56, sy - 2, 5, 4);
    g.fillStyle = "#ff9d2e"; g.fillRect(32 - (t * 30 % 6), sy - 2, 8, 4);
    for (let i = 0; i < 4; i++) {
      const ax = W - ((t * 50 + i * 70) % (W + 40)), ay = 20 + ((i * 53) % (H - 40));
      g.fillStyle = "#8a7b6b"; g.fillRect(ax, ay, 16, 14); g.fillStyle = "#5f544a"; g.fillRect(ax + 4, ay + 4, 5, 4);
    }
    if ((t * 2.2) % 1 < 0.35) { g.fillStyle = "#ffe14f"; g.fillRect(62, sy - 1, W, 2); }
  } else if (ch === 2) {
    g.fillStyle = "#14223f"; g.fillRect(0, 0, W, H);
    g.fillStyle = "#e23d3d"; g.fillRect(0, 0, W, 26);
    g.fillStyle = "#fff"; g.font = "bold 16px system-ui, sans-serif"; g.textBaseline = "middle";
    g.fillText("SBN  LIVE", 10, 13);
    // the anchor: a small dog at a desk
    g.fillStyle = "#2a2f45"; g.fillRect(W * 0.32, H * 0.62, W * 0.36, H * 0.2);
    g.fillStyle = "#111"; g.beginPath(); g.ellipse(W / 2, H * 0.5, 22, 20, 0, 0, Math.PI * 2); g.fill();
    g.fillRect(W / 2 - 30, H * 0.43, 12, 22); g.fillRect(W / 2 + 18, H * 0.43, 12, 22);
    g.fillStyle = "#fff"; g.fillRect(W / 2 - 4, H * 0.58, 8, 6);
    g.fillStyle = "#e9e9e9"; g.fillRect(0, H - 24, W, 24);
    g.fillStyle = "#14223f"; g.font = "bold 14px system-ui, sans-serif";
    const tw = g.measureText(TICKER).width, x = -((t * 60) % tw);
    g.fillText(TICKER + TICKER, x, H - 12);
  } else if (ch === 3) {
    const bars = ["#c0c0c0", "#c0c000", "#00c0c0", "#00c000", "#c000c0", "#c00000", "#0000c0"];
    bars.forEach((b, i) => { g.fillStyle = b; g.fillRect(i * W / 7, 0, W / 7 + 1, H * 0.72); });
    g.fillStyle = "#101010"; g.fillRect(0, H * 0.72, W, H);
    g.fillStyle = "#fff"; g.font = "bold 15px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("PLEASE STAND BY", W / 2, H * 0.86);
    g.textAlign = "left";
  }
  // scanlines
  g.fillStyle = "rgba(0,0,0,0.18)";
  for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
}
const TV_GLOW = [null, "#7aa8ff", "#7fa0ff", "#e0e0ff"];

// ---------------------------------------------------------------- loading and placing
// Put a model's bottom-centre on a spot: it's wrapped in a group that stands
// at `pos`, turned by `rot`, at `scale`. Returns the group.
function place(obj, p) {
  const pivot = new Group();
  const box = new Box3().setFromObject(obj);
  const c = box.getCenter(new Vector3());
  obj.position.sub(new Vector3(c.x, box.min.y, c.z));
  pivot.add(obj);
  pivot.position.set(p.pos[0], p.pos[1], p.pos[2]);
  pivot.rotation.y = p.rot || 0;
  pivot.scale.setScalar(p.scale);
  pivot.userData.raw = { cx: c.x, minY: box.min.y, cz: c.z };
  return pivot;
}
// a point in a model's own coordinates, in the room
function local(pivot, xyz) {
  const r = pivot.userData.raw;
  const v = new Vector3(xyz[0] - r.cx, xyz[1] - r.minY, xyz[2] - r.cz);
  pivot.updateMatrixWorld(true);
  return v.applyMatrix4(pivot.matrixWorld);
}
// The dog lies on his bed, never in it. The bed is round, so its surface is
// measured once along a line from the middle out (a height for every distance
// from the centre). Then every point of the dog's underside is checked against
// that surface, and he's lifted until none of them is below it.
const BED_INNER = 0.55; // in the bed model's own units: the flat cushion ends here, then the rim rises
function underside(pivot) {
  const pts = [], v = new Vector3();
  pivot.updateMatrixWorld(true);
  const box = new Box3().setFromObject(pivot), cut = box.min.y + (box.max.y - box.min.y) * 0.5;
  pivot.traverse((m) => {
    if (!m.isMesh) return;
    const p = m.geometry.attributes.position;
    for (let i = 0; i < p.count; i += 3) {
      v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
      if (v.y < cut) pts.push(v.clone());
    }
  });
  return pts;
}
function bedSurface(bed) {
  bed.updateMatrixWorld(true);
  const c = bed.position, ray = new Raycaster(), prof = [];
  const step = 0.02;
  for (let r = 0; r < 1.2; r += step) {
    let top = 0;
    for (let a = 0; a < 6; a++) {
      const ang = a / 6 * Math.PI * 2;
      ray.set(new Vector3(c.x + Math.cos(ang) * r, 3, c.z + Math.sin(ang) * r), new Vector3(0, -1, 0));
      const h = ray.intersectObject(bed, true)[0];
      if (h) top = Math.max(top, h.point.y);
    }
    prof.push(top);
  }
  return (x, z) => {
    const r = Math.hypot(x - c.x, z - c.z) / step, i = Math.floor(r);
    if (i >= prof.length - 1) return 0;
    return prof[i] + (prof[i + 1] - prof[i]) * (r - i);
  };
}
function settle(dog, surface) {
  dog.position.y = 0;
  let lift = 0;
  for (const p of underside(dog)) lift = Math.max(lift, surface(p.x, p.z) - p.y);
  dog.position.y = lift + 0.004;
}

// let something settle on whatever is under it (the laptop on the sofa, the mug on the table)
function drop(pivot, onto) {
  onto.updateMatrixWorld(true);
  const ray = new Raycaster(new Vector3(pivot.position.x, 3, pivot.position.z), new Vector3(0, -1, 0));
  const hit = ray.intersectObject(onto, true)[0];
  if (hit) pivot.position.y = hit.point.y - 0.005;
}

function shadows(obj, cast = true, receive = true) {
  obj.traverse((m) => {
    if (m.isMesh) {
      m.castShadow = cast; m.receiveShadow = receive;
      if (m.material) {
        m.material = m.material.clone(); // each object gets its own, so hovering one doesn't light up another
        m.material.envMapIntensity = 1;
      }
    }
  });
}

// ---------------------------------------------------------------- create
export async function create(stage, opt) {
  const reduced = !!opt.reduced;
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  let dpr = Math.min(window.devicePixelRatio || 1, 1.75);
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.domElement.className = "cozy__gl";
  renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
  stage.appendChild(renderer.domElement);

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new PerspectiveCamera(30, 1, 0.1, 60);
  const TARGET = new Vector3(-0.1, 0.95, -0.15);
  const VIEW = new Vector3(4.0, 2.55, 6.8).sub(new Vector3(-0.3, 0.72, -0.5)).normalize(); // where we look from
  let dist = 9;
  const CORNERS = [];
  for (let i = 0; i < 8; i++) CORNERS.push(new Vector3(i & 1 ? ROOM.x1 + ROOM.t : ROOM.x0 - ROOM.t, i & 2 ? ROOM.h : -0.16, i & 4 ? ROOM.z1 : ROOM.z0 - ROOM.t));

  // -- shell
  const wallMat = new MeshStandardMaterial({ color: "#dcc5bb", roughness: 0.92 });
  const sideMat = new MeshStandardMaterial({ color: "#d2b9ae", roughness: 0.92 });
  const trimMat = new MeshStandardMaterial({ color: "#efe5da", roughness: 0.6 });
  const edgeMat = new MeshStandardMaterial({ color: "#5c4a43", roughness: 0.9 });
  const box = (w, h, d, mat, x, y, z, cast = true) => {
    const m = new Mesh(new BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  const W = ROOM.x1 - ROOM.x0, D = ROOM.z1 - ROOM.z0, T = ROOM.t, H = ROOM.h;
  const floor = new Mesh(new BoxGeometry(W + T * 2, 0.16, D + T), [edgeMat, edgeMat, new MeshStandardMaterial({ map: floorTexture(), roughness: 0.72 }), edgeMat, edgeMat, edgeMat]);
  floor.position.set(0, -0.08, (ROOM.z0 + ROOM.z1) / 2 - T / 2);
  floor.receiveShadow = true;
  scene.add(floor);
  // back wall
  box(W + T * 2, H, T, wallMat, 0, H / 2, ROOM.z0 - T / 2);
  // left wall, around the window
  const lx = ROOM.x0 - T / 2;
  box(T, WIN.y0, D, sideMat, lx, WIN.y0 / 2, (ROOM.z0 + ROOM.z1) / 2);
  box(T, H - WIN.y1, D, sideMat, lx, (H + WIN.y1) / 2, (ROOM.z0 + ROOM.z1) / 2);
  box(T, WIN.y1 - WIN.y0, WIN.z0 - ROOM.z0, sideMat, lx, (WIN.y0 + WIN.y1) / 2, (ROOM.z0 + WIN.z0) / 2);
  box(T, WIN.y1 - WIN.y0, ROOM.z1 - WIN.z1, sideMat, lx, (WIN.y0 + WIN.y1) / 2, (WIN.z1 + ROOM.z1) / 2);
  // baseboards
  box(W, 0.1, 0.03, trimMat, 0, 0.05, ROOM.z0 + 0.015, false);
  box(0.03, 0.1, D, trimMat, ROOM.x0 + 0.015, 0.05, (ROOM.z0 + ROOM.z1) / 2, false);
  // the window frame, sill and glass
  const wz = (WIN.z0 + WIN.z1) / 2, wy = (WIN.y0 + WIN.y1) / 2, ww = WIN.z1 - WIN.z0, wh = WIN.y1 - WIN.y0;
  box(T + 0.04, 0.06, ww + 0.08, trimMat, lx, WIN.y1 + 0.03, wz);
  box(T + 0.04, 0.06, ww + 0.08, trimMat, lx, WIN.y0 - 0.03, wz);
  box(T + 0.04, wh, 0.06, trimMat, lx, wy, WIN.z0 - 0.03);
  box(T + 0.04, wh, 0.06, trimMat, lx, wy, WIN.z1 + 0.03);
  box(0.05, wh, 0.04, trimMat, lx, wy, wz);
  box(0.05, 0.04, ww, trimMat, lx, wy + 0.12, wz);
  box(0.2, 0.04, ww + 0.2, trimMat, ROOM.x0 + 0.06, WIN.y0 - 0.06, wz);
  const glass = new Mesh(new PlaneGeometry(ww, wh), new MeshStandardMaterial({ color: "#dff0ff", transparent: true, opacity: 0.1, roughness: 0.05, depthWrite: false }));
  glass.rotation.y = Math.PI / 2;
  glass.position.set(lx, wy, wz);
  glass.userData.id = "window";
  scene.add(glass);
  // the sky behind it
  const skyC = canvas(256, 192), skyT = tex(skyC);
  // close behind the wall and smaller than it, so it only shows through the window
  const sky = new Mesh(new PlaneGeometry(2.4, 2.1), new MeshBasicMaterial({ map: skyT, toneMapped: false, fog: false }));
  sky.rotation.y = Math.PI / 2;
  sky.position.set(ROOM.x0 - T - 0.25, wy, wz);
  scene.add(sky);
  // Invisible walls on the open sides and a ceiling: they draw nothing, but
  // they stop the sun from reaching in anywhere except the window.
  const ghost = new MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const ghostBox = (w, h, d, x, y, z) => { const m = new Mesh(new BoxGeometry(w, h, d), ghost); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = false; m.userData.ghost = true; scene.add(m); };
  ghostBox(W + 1, T, D + 1, 0, H + T / 2, (ROOM.z0 + ROOM.z1) / 2);
  ghostBox(T, H, D + 1, ROOM.x1 + T / 2, H / 2, (ROOM.z0 + ROOM.z1) / 2);
  ghostBox(W + 1, H, T, 0, H / 2, ROOM.z1 + T / 2);

  // curtains: cloth with folds, one each side of the window
  const curtainMat = new MeshStandardMaterial({ color: "#efe6d6", roughness: 0.95, side: DoubleSide });
  const curtains = [];
  for (const side of [-1, 1]) {
    const geo = new PlaneGeometry(0.5, 1.75, 24, 1);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 38) * 0.03);
    geo.computeVertexNormals();
    const m = new Mesh(geo, curtainMat);
    m.rotation.y = Math.PI / 2;
    m.position.set(ROOM.x0 + 0.1, WIN.y0 + 0.62, side < 0 ? WIN.z0 - 0.2 : WIN.z1 + 0.2);
    m.castShadow = true; m.receiveShadow = true;
    m.userData.base = Float32Array.from(p.array);
    scene.add(m);
    curtains.push(m);
  }
  box(0.03, 0.03, ww + 1.1, new MeshStandardMaterial({ color: "#6b5546", roughness: 0.4, metalness: 0.4 }), ROOM.x0 + 0.1, WIN.y1 + 0.18, wz, false);

  // rug and painting
  const rug = new Mesh(new CircleGeometry(1.3, 72), new MeshStandardMaterial({ map: rugTexture(), roughness: 1 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0.3, 0.006, -0.45);
  rug.receiveShadow = true;
  rug.userData.id = "rug";
  scene.add(rug);
  const art = new Group();
  const artFrame = new Mesh(new BoxGeometry(0.95, 0.64, 0.04), new MeshStandardMaterial({ color: "#6a4630", roughness: 0.6 }));
  artFrame.castShadow = true;
  const canvasArt = new Mesh(new PlaneGeometry(0.83, 0.52), new MeshStandardMaterial({ map: paintingTexture(), roughness: 0.8 }));
  canvasArt.position.z = 0.022;
  art.add(artFrame, canvasArt);
  art.position.set(0.35, 1.72, ROOM.z0 + 0.03);
  art.userData.id = "picture";
  scene.add(art);

  // -- light
  const hemi = new HemisphereLight("#ffffff", "#444444", 1);
  scene.add(hemi);
  const sun = new DirectionalLight("#ffffff", 1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.5, far: 30 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  sun.target.position.set(-0.6, 0, -0.5);
  scene.add(sun, sun.target);
  // a soft light from the open side of the room (where you're looking from), so
  // at night things keep their real colours instead of going black
  const fill = new DirectionalLight("#ffffff", 0);
  fill.position.set(3, 4, 8);
  fill.target.position.set(-0.5, 0.5, -1);
  scene.add(fill, fill.target);
  const candle = new PointLight("#ffbf8a", 0, 6, 2); // warm, but not so orange that grey things turn brown
  candle.castShadow = true;
  candle.shadow.mapSize.set(512, 512);
  candle.shadow.bias = -0.002;
  candle.shadow.camera.near = 0.05;
  scene.add(candle);
  const lamp = new PointLight("#ffd29e", 0, 8, 2);
  scene.add(lamp);
  const tvLight = new PointLight("#7aa8ff", 0, 4.5, 2);
  scene.add(tvLight);
  const laptopLight = new PointLight("#8fc4ff", 0, 2.2, 2);
  scene.add(laptopLight);

  // the shaft of light from the window: a soft beam that only shows in the air
  const beamMat = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    uniforms: { uColor: { value: new Color("#fff1dc") }, uStrength: { value: 0.3 } },
    vertexShader: "attribute float aT; attribute float aE; varying float vT; varying float vE; void main(){ vT=aT; vE=aE; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
    fragmentShader: "uniform vec3 uColor; uniform float uStrength; varying float vT; varying float vE; void main(){ float a = (1.0 - vT) * (1.0 - vT) * smoothstep(0.0, 0.35, vE) * smoothstep(0.0, 0.35, 1.0 - vE); gl_FragColor = vec4(uColor, a * uStrength); }"
  });
  const beam = new Mesh(new BufferGeometry(), beamMat);
  beam.frustumCulled = false;
  scene.add(beam);
  function buildBeam(dir) {
    // dir points from the window into the room
    const corners = [[WIN.z0, WIN.y0], [WIN.z1, WIN.y0], [WIN.z1, WIN.y1], [WIN.z0, WIN.y1]];
    const pos = [], aT = [], aE = [];
    // the beam ends on the floor, or at the far side of the room when the sun is low
    const reach = (ROOM.x1 - ROOM.x0 - 0.3) / Math.max(0.05, dir.x);
    const far = (z, y) => {
      const s = Math.min(y / Math.max(0.05, -dir.y), reach);
      return [ROOM.x0 + dir.x * s, y + dir.y * s + 0.01, z + dir.z * s];
    };
    for (let i = 0; i < 4; i++) {
      const a = corners[i], b = corners[(i + 1) % 4];
      const A = [ROOM.x0, a[1], a[0]], B = [ROOM.x0, b[1], b[0]], Af = far(a[0], a[1]), Bf = far(b[0], b[1]);
      // two triangles per side; aE runs across the side so its edges fade
      pos.push(...A, ...B, ...Bf, ...A, ...Bf, ...Af);
      aT.push(0, 0, 1, 0, 1, 1);
      aE.push(0, 1, 1, 0, 1, 0);
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute("aT", new BufferAttribute(new Float32Array(aT), 1));
    g.setAttribute("aE", new BufferAttribute(new Float32Array(aE), 1));
    beam.geometry.dispose();
    beam.geometry = g;
  }
  // dust in the sunbeam
  const DUST = 160;
  const dustGeo = new BufferGeometry();
  const dustPos = new Float32Array(DUST * 3), dustSeed = new Float32Array(DUST);
  for (let i = 0; i < DUST; i++) dustSeed[i] = Math.random();
  dustGeo.setAttribute("position", new BufferAttribute(dustPos, 3));
  const dust = new Points(dustGeo, new PointsMaterial({ size: 0.018, map: dotTexture(), transparent: true, depthWrite: false, blending: AdditiveBlending, color: "#fff4dd", opacity: 0.6 }));
  dust.frustumCulled = false;
  scene.add(dust);

  // -- the furniture
  const manager = new LoadingManager();
  manager.onProgress = (u, done, total) => opt.onProgress && opt.onProgress(done / total);
  const loader = new GLTFLoader(manager);
  loader.setMeshoptDecoder(MeshoptDecoder);
  const names = ["sofa", "tv", "lamp", "bookshelf", "plant", "table", "dogbed", "dog-sleep", "dog-awake", "laptop"];
  const gltfs = await Promise.all(names.map((n) => loader.loadAsync(opt.base + n + ".glb")));
  const M = {};
  names.forEach((n, i) => { M[n] = gltfs[i].scene; });

  const items = {};
  function add(id, obj, key) {
    shadows(obj);
    const pv = place(obj, PLACE[key || id]);
    pv.userData.id = id;
    scene.add(pv);
    items[key || id] = pv;
    return pv;
  }
  add("sofa", M.sofa);
  add("tv", M.tv);
  add("lamp", M.lamp);
  add("bookshelf", M.bookshelf);
  add("plant", M.plant);
  add("table", M.table);
  add("dog", M.dogbed, "dogbed");
  const mugNode = M.laptop.getObjectByName("mug");
  if (mugNode) mugNode.removeFromParent();
  add("laptop", M.laptop);
  if (mugNode) add("mug", mugNode);
  add("dog", M["dog-sleep"], "dogSleep");
  add("dog", M["dog-awake"], "dogAwake");
  drop(items.laptop, items.sofa);
  if (items.mug) drop(items.mug, items.table);
  // the bed is made big enough for him to lie on the cushion inside the rim
  let reach = 0;
  for (const d of [items.dogSleep, items.dogAwake]) {
    for (const p of underside(d)) reach = Math.max(reach, Math.hypot(p.x - items.dogbed.position.x, p.z - items.dogbed.position.z));
  }
  items.dogbed.scale.setScalar(reach / (BED_INNER * 0.95));
  const surface = bedSurface(items.dogbed);
  settle(items.dogSleep, surface);
  settle(items.dogAwake, surface);
  const dogBase = { s: items.dogSleep.position.y, a: items.dogAwake.position.y };

  // points inside the models
  const wicks = WICKS.map((w) => local(items.table, w));
  const flameSpot = wicks.reduce((a, b) => a.add(b), new Vector3()).multiplyScalar(1 / wicks.length).add(new Vector3(0, 0.06, 0));
  candle.position.copy(flameSpot);
  lamp.position.copy(local(items.lamp, LAMP_BULB));
  // the TV's picture, just in front of its black screen
  const tvC = canvas(256, 128), tvT = tex(tvC);
  const screen = new Mesh(new PlaneGeometry(TV_SCREEN.w, TV_SCREEN.h), new MeshBasicMaterial({ map: tvT, toneMapped: false }));
  screen.position.set(TV_SCREEN.c[0] - items.tv.userData.raw.cx, TV_SCREEN.c[1] - items.tv.userData.raw.minY, TV_SCREEN.c[2] - items.tv.userData.raw.cz);
  screen.visible = false;
  items.tv.add(screen);
  tvLight.position.copy(local(items.tv, [0, 0.59, 0.6]));
  laptopLight.position.copy(local(items.laptop, [-0.25, 0.35, -0.1]));

  // candle flames and glows
  const flameT = flameTexture(), glowT = dotTexture("rgba(255,190,110,0.9)", "rgba(255,150,60,0)");
  const flames = wicks.map((w) => {
    const f = new Sprite(new SpriteMaterial({ map: flameT, blending: AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
    f.position.copy(w).add(new Vector3(0, 0.022, 0));
    f.scale.set(0.02, 0.045, 1);
    scene.add(f);
    return f;
  });
  const candleGlow = new Sprite(new SpriteMaterial({ map: glowT, blending: AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.5, toneMapped: false }));
  candleGlow.position.copy(flameSpot);
  candleGlow.scale.set(0.45, 0.45, 1);
  scene.add(candleGlow);
  const lampGlow = new Sprite(new SpriteMaterial({ map: dotTexture("rgba(255,230,180,0.9)", "rgba(255,210,150,0)"), blending: AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, toneMapped: false }));
  lampGlow.position.copy(lamp.position);
  lampGlow.scale.set(0.6, 0.6, 1);
  scene.add(lampGlow);

  // invisible helpers that make small things easier to click
  const hit = new MeshBasicMaterial({ visible: false });
  const proxy = (geo, pos, id) => { const m = new Mesh(geo, hit); m.position.copy(pos); m.userData.id = id; scene.add(m); return m; };
  proxy(new CylinderGeometry(0.13, 0.13, 0.32), flameSpot.clone().add(new Vector3(0, -0.08, 0)), "candles");
  proxy(new SphereGeometry(0.42), local(items.dogbed, [0, 0.1, 0]), "dog");
  if (items.mug) proxy(new SphereGeometry(0.09), items.mug.position.clone().add(new Vector3(0, 0.05, 0)), "mug");
  proxy(new BoxGeometry(0.42, 0.28, 0.32), items.laptop.position.clone().add(new Vector3(0, 0.12, 0)), "laptop");

  // -- effects: little sprites that rise and fade (hearts, Zs, smoke, steam)
  const fx = [];
  const heartT = heartTexture(), zT = textSprite("z", "#cfd8ff"), smokeT = dotTexture("rgba(200,200,210,0.6)", "rgba(200,200,210,0)"), steamT = dotTexture("rgba(255,255,255,0.5)", "rgba(255,255,255,0)");
  function puff(map, at, o) {
    const s = new Sprite(new SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 0 }));
    s.position.copy(at);
    s.scale.setScalar(o.size);
    scene.add(s);
    fx.push({ s, t: 0, life: o.life, vel: o.vel, grow: o.grow || 0, fade: o.fade || 1, wob: o.wob || 0, seed: Math.random() * 6 });
  }
  let shake = null; // { obj, t, amp }
  let hop = 0, starAnim = null;

  // -- state from cozy.js
  const st = opt.state;
  let look = lookAt(opt.hour());
  let tvCh = 0;
  function applyLook() {
    look = lookAt(opt.hour());
    hemi.color.copy(look.hs); hemi.groundColor.copy(look.hg); hemi.intensity = look.h;
    sun.color.copy(look.sc); sun.intensity = look.s;
    fill.color.copy(look.fc); fill.intensity = look.f;
    const el = MathUtils.degToRad(look.el);
    const dir = new Vector3(Math.cos(el) * Math.cos(look.az), -Math.sin(el), -Math.cos(el) * Math.sin(look.az)).normalize(); // into the room
    sun.position.copy(sun.target.position).addScaledVector(dir, -14);
    buildBeam(dir);
    beamMat.uniforms.uColor.value.copy(look.sc);
    scene.environmentIntensity = look.env;
    renderer.toneMappingExposure = look.exp;
    dust.material.opacity = Math.min(0.75, look.beam * 2.2);
    sky.userData.dirty = true;
  }

  // -- picking and hovering
  const ray = new Raycaster();
  const ndc = new Vector2();
  const pickable = [];
  scene.traverse((o) => { if (o.userData.id) pickable.push(o); });
  function idAt(x, y) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(pickable, true);
    for (const h of hits) {
      let o = h.object;
      while (o && !o.userData.id) o = o.parent;
      if (o && o.visible !== false) return o.userData.id;
    }
    return null;
  }
  let hovered = null;
  function glow(id, on) {
    scene.traverse((o) => {
      if (!o.isMesh || !o.material || !o.material.emissive) return;
      let p = o;
      while (p && !p.userData.id) p = p.parent;
      if (p && p.userData.id === id) o.material.emissive.setRGB(on ? 0.09 : 0, on ? 0.075 : 0, on ? 0.05 : 0);
    });
  }
  function hover(id) {
    if (id === hovered) return;
    if (hovered) glow(hovered, false);
    hovered = id;
    if (id) glow(id, true);
  }

  // where something is on screen (for the keyboard focus ring)
  function rect(id) {
    const b = new Box3();
    scene.traverse((o) => {
      if (o.userData.id === id && o.visible !== false && !(o.material && o.material.visible === false && o.userData.id !== "candles")) b.expandByObject(o);
    });
    if (b.isEmpty()) return null;
    const r = renderer.domElement.getBoundingClientRect();
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < 8; i++) {
      const v = new Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(camera);
      const sx = r.left + (v.x + 1) / 2 * r.width, sy = r.top + (1 - v.y) / 2 * r.height;
      x0 = Math.min(x0, sx); y0 = Math.min(y0, sy); x1 = Math.max(x1, sx); y1 = Math.max(y1, sy);
    }
    return { left: x0, top: y0, width: x1 - x0, height: y1 - y0 };
  }

  // -- size
  function resize() {
    const w = stage.clientWidth || 1, h = stage.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const tall = h > w * 1.2;
    camera.fov = tall ? 42 : 30;
    camera.updateProjectionMatrix();
    // step back until the whole room fits, with room left for the words at the top and bottom
    let lo = 3, hi = 40;
    for (let k = 0; k < 18; k++) {
      const d = (lo + hi) / 2;
      camera.position.copy(TARGET).addScaledVector(VIEW, d);
      camera.lookAt(TARGET);
      camera.updateMatrixWorld(true);
      let fits = true;
      for (const c of CORNERS) {
        const v = c.clone().project(camera);
        // on a tall phone the room may run off the sides: drag to look around
        if (Math.abs(v.x) > (tall ? 1.55 : 0.94) || v.y > 0.8 || v.y < -0.78) { fits = false; break; }
      }
      if (fits) hi = d; else lo = d;
    }
    dist = hi;
  }
  resize();

  // -- the loop
  let raf = 0, last = performance.now(), clock = 0, slow = 0;
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  const onMove = (e) => {
    const r = stage.getBoundingClientRect();
    pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    pointer.y = ((e.clientY - r.top) / r.height) * 2 - 1;
  };
  stage.addEventListener("pointermove", onMove);
  let skyClock = 0, turnTo = 0, turnS = 0;

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    clock += dt;
    const t = clock;

    // a gentle drift with the pointer, so the room feels like a little model on a desk
    if (!reduced) {
      pointer.sx += (pointer.x - pointer.sx) * Math.min(1, dt * 2.5);
      pointer.sy += (pointer.y - pointer.sy) * Math.min(1, dt * 2.5);
    }
    turnS += (turnTo - turnS) * Math.min(1, dt * 6);
    const yaw = pointer.sx * 0.08 + turnS, pitch = pointer.sy * 0.04;
    const off = VIEW.clone().multiplyScalar(dist);
    off.applyAxisAngle(new Vector3(0, 1, 0), -yaw);
    off.y += pitch * dist * 0.3;
    camera.position.copy(TARGET).add(off);
    camera.lookAt(TARGET);

    // candles: a real flicker is uneven, with now and then a little dip
    const lit = st.candle;
    const n = 0.82 + 0.08 * Math.sin(t * 7.3) + 0.05 * Math.sin(t * 13.7 + 1.3) + 0.04 * Math.sin(t * 23.1 + 0.4) - (Math.sin(t * 0.7) > 0.96 ? 0.18 : 0);
    const fl = reduced ? 0.9 : n;
    candle.intensity = lit ? 3.2 * fl : 0;
    candle.position.set(flameSpot.x + (reduced ? 0 : Math.sin(t * 9) * 0.006), flameSpot.y, flameSpot.z + (reduced ? 0 : Math.cos(t * 7) * 0.006));
    candleGlow.material.opacity = lit ? 0.35 + 0.2 * fl : 0;
    flames.forEach((f, i) => {
      f.visible = lit;
      const k = reduced ? 1 : 0.85 + 0.25 * Math.sin(t * (11 + i * 2.3) + i);
      f.scale.set(0.02 * (0.9 + 0.1 * k), 0.045 * k, 1);
      f.material.rotation = reduced ? 0 : Math.sin(t * 5 + i) * 0.08;
    });

    // the lamp warms up and cools down instead of snapping
    const lt = st.lamp ? 1 : 0;
    lamp.userData.k = (lamp.userData.k || 0) + (lt - (lamp.userData.k || 0)) * Math.min(1, dt * 6);
    lamp.intensity = 5.5 * lamp.userData.k;
    lampGlow.material.opacity = 0.4 * lamp.userData.k;

    // the TV
    if (st.tv !== tvCh) { tvCh = st.tv; screen.visible = tvCh > 0; if (tvCh) tvLight.color.set(TV_GLOW[tvCh]); }
    if (tvCh) {
      drawTV(tvC, tvCh, t);
      tvT.needsUpdate = true;
      tvLight.intensity = 1.6 * (0.85 + 0.15 * Math.sin(t * 17) * Math.sin(t * 3.1));
    } else tvLight.intensity = 0;
    laptopLight.intensity += ((st.laptop ? 0.9 : 0) - laptopLight.intensity) * Math.min(1, dt * 5);

    // the dog breathes; asleep he breathes slow, awake he pants
    const awake = st.dogAwake || hop > 0;
    items.dogSleep.visible = !awake;
    items.dogAwake.visible = awake;
    const ds = items.dogSleep, da = items.dogAwake;
    const bs = PLACE.dogSleep.scale, ba = PLACE.dogAwake.scale;
    if (!reduced) {
      const b = Math.sin(t * 1.5);
      ds.scale.set(bs * (1 - 0.006 * b), bs * (1 + 0.022 * b), bs * (1 - 0.006 * b));
      const p = Math.sin(t * 9);
      da.scale.set(ba, ba * (1 + 0.012 * p), ba);
      da.rotation.y = PLACE.dogAwake.rot + Math.sin(t * 0.6) * 0.06;
    }
    if (hop > 0) {
      hop = Math.max(0, hop - dt);
      const k = 1 - hop / 2.4;
      da.position.y = dogBase.a + Math.abs(Math.sin(k * Math.PI * 4)) * 0.18 * (1 - k * 0.4);
      da.rotation.y = PLACE.dogAwake.rot + k * Math.PI * 2;
    } else da.position.y = dogBase.a;
    // Zs while he sleeps
    if (!awake && !reduced) {
      ds.userData.z = (ds.userData.z || 0) - dt;
      if (ds.userData.z <= 0) {
        ds.userData.z = 2.2;
        puff(zT, ds.position.clone().add(new Vector3(0.12, 0.32, 0.12)), { size: 0.09, life: 2.6, vel: new Vector3(0.04, 0.16, 0.02), grow: 0.05, wob: 0.03 });
      }
    }

    // curtains sway a little when the window's bright
    if (!reduced) {
      curtains.forEach((m, i) => {
        const p = m.geometry.attributes.position, base = m.userData.base;
        for (let j = 0; j < p.count; j++) {
          const y = base[j * 3 + 1], low = (0.875 - y) / 1.75;
          p.setZ(j, base[j * 3 + 2] + Math.sin(t * 0.9 + i + base[j * 3] * 6) * 0.025 * low * look.beam * 2);
        }
        p.needsUpdate = true;
      });
    }

    // dust drifting in the beam
    if (dust.material.opacity > 0.02) {
      const el = MathUtils.degToRad(look.el);
      const dir = new Vector3(Math.cos(el) * Math.cos(look.az), -Math.sin(el), -Math.cos(el) * Math.sin(look.az)).normalize();
      for (let i = 0; i < DUST; i++) {
        const s = dustSeed[i];
        const along = ((s * 7.13 + t * 0.012 * (0.5 + s)) % 1);
        const y0 = WIN.y0 + ((s * 13.7) % 1) * (WIN.y1 - WIN.y0);
        const z0 = WIN.z0 + ((s * 29.3) % 1) * (WIN.z1 - WIN.z0);
        const len = y0 / Math.max(0.05, -dir.y);
        dustPos[i * 3] = ROOM.x0 + dir.x * len * along + Math.sin(t * 0.3 + s * 40) * 0.05;
        dustPos[i * 3 + 1] = y0 + dir.y * len * along + Math.sin(t * 0.21 + s * 70) * 0.05;
        dustPos[i * 3 + 2] = z0 + dir.z * len * along + Math.cos(t * 0.25 + s * 50) * 0.05;
      }
      dustGeo.attributes.position.needsUpdate = true;
    }
    beamMat.uniforms.uStrength.value = look.beam * (reduced ? 1 : 0.92 + 0.08 * Math.sin(t * 0.5));

    // the sky (twinkling stars, drifting clouds, a shooting star or a bird)
    skyClock -= dt;
    if (starAnim) { starAnim.p += dt / starAnim.dur; if (starAnim.p >= 1) starAnim = null; sky.userData.dirty = true; }
    if (sky.userData.dirty || skyClock <= 0) {
      drawSky(skyC, look, t, starAnim);
      skyT.needsUpdate = true;
      sky.userData.dirty = false;
      skyClock = 0.25;
    }

    // something got clicked: it gives a little shake
    if (shake) {
      shake.t += dt;
      const k = Math.max(0, 1 - shake.t / shake.dur);
      shake.obj.rotation.z = Math.sin(shake.t * 30) * shake.amp * k;
      if (k <= 0) { shake.obj.rotation.z = 0; shake = null; }
    }

    // rising sprites
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i];
      f.t += dt;
      const k = f.t / f.life;
      if (k >= 1) { scene.remove(f.s); f.s.material.dispose(); fx.splice(i, 1); continue; }
      f.s.position.addScaledVector(f.vel, dt);
      f.s.position.x += Math.sin(f.t * 4 + f.seed) * f.wob * dt;
      f.s.scale.addScalar(f.grow * dt);
      f.s.material.opacity = Math.min(1, k * 6) * (1 - Math.pow(k, 2)) * f.fade;
    }

    renderer.render(scene, camera);

    // a slow computer gets an easier job: lower resolution first, then no candle shadows
    if (dt > 0.034) slow += dt; else slow = Math.max(0, slow - dt * 0.5);
    if (slow > 2) {
      slow = 0;
      if (dpr > 1) { dpr = 1; renderer.setPixelRatio(1); resize(); }
      else if (candle.castShadow) candle.castShadow = false;
    }
  }

  applyLook();
  if (opt.debug) opt.debug({ scene, camera, renderer, hemi, sun, candle, lamp, items });
  raf = requestAnimationFrame(frame);
  const onVis = () => {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  };
  document.addEventListener("visibilitychange", onVis);

  return {
    kind: "3d",
    pick: idAt,
    turn(dx) { turnTo = MathUtils.clamp(turnTo - dx * 0.004, -0.55, 0.55); },
    hover,
    rect,
    resize,
    look: applyLook,
    fx(id, what) {
      const at = (o, y) => o.position.clone().add(new Vector3(0, y, 0));
      if (id === "dog") {
        const d = st.dogAwake ? items.dogAwake : items.dogSleep;
        for (let i = 0; i < 4; i++) puff(heartT, at(d, 0.35 + i * 0.03).add(new Vector3((Math.random() - 0.5) * 0.2, 0, (Math.random() - 0.5) * 0.2)), { size: 0.09, life: 1.6 + i * 0.15, vel: new Vector3((Math.random() - 0.5) * 0.1, 0.32, 0), grow: 0.04, wob: 0.06 });
      } else if (id === "candles" && what === "out") {
        wicks.forEach((w) => { for (let i = 0; i < 3; i++) puff(smokeT, w.clone().add(new Vector3(0, 0.03, 0)), { size: 0.05, life: 2.4 + i * 0.4, vel: new Vector3(0.01, 0.12 + i * 0.03, 0), grow: 0.08, wob: 0.08, fade: 0.8 }); });
      } else if (id === "mug" && items.mug) {
        for (let i = 0; i < 6; i++) puff(steamT, at(items.mug, 0.12), { size: 0.05, life: 2 + i * 0.25, vel: new Vector3(0, 0.1 + i * 0.012, 0), grow: 0.05, wob: 0.1, fade: 0.7 });
      } else if (id === "window") {
        starAnim = { kind: what === "bird" ? "bird" : "star", p: 0, dur: what === "bird" ? 2.2 : 0.9 };
      } else if (id === "plant") {
        shake = { obj: items.plant, t: 0, dur: 0.9, amp: 0.06 };
      } else if (id === "bookshelf") {
        shake = { obj: items.bookshelf, t: 0, dur: 0.4, amp: 0.012 };
      } else if (id === "picture") {
        shake = { obj: art, t: 0, dur: 1.2, amp: 0.05 };
      } else if (id === "party") {
        hop = 2.4;
      }
    },
    destroy() {
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVis);
      stage.removeEventListener("pointermove", onMove);
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) [].concat(o.material).forEach((m) => { for (const k in m) if (m[k] && m[k].isTexture) m[k].dispose(); m.dispose(); });
      });
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    }
  };
}
