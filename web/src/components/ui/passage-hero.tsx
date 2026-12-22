import { useEffect, useId, useRef, useState, type RefObject } from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useInView,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
  type Variants,
} from "framer-motion";
import { Pause, Play } from "lucide-react";
import { words } from "@/content";
import { asset } from "@/lib";

/* Pinned hero: the camera rises from the rooftops of Idanre to the hilltop
   while the headline rolls through line masks. A depth map drawn in WebGL
   lets near things slide against far ones. Without WebGL the photo just pans.
   Photo: "IDANRE HILLS AKURE opihj" by Sasu photography, Wikimedia Commons, CC0. */

const NIGHT = "var(--color-ink)";
const AMBER = "var(--color-amber)";
const EASE_OUT = [0.22, 1, 0.36, 1] as const;

const upright = window.matchMedia("(max-aspect-ratio: 1/1)").matches;
const photo = words(upright ? "hero.photo_tall" : "hero.photo_wide");
// The depth maps below were made for these two photos. Any other photo pans without them.
const original = photo === (upright ? "idanre-tall.avif" : "idanre-wide.avif");

const SCENE = {
  src: asset(photo),
  alt: words("hero.photo_text"),
  // Tiny blurred copy, shown until the photo arrives.
  blur: "data:image/webp;base64,UklGRpgAAABXRUJQVlA4IIwAAAAwBACdASoYABAAPu1iqU2ppaOiMAgBMB2JQBdnKAAbGqoTRU6qf74k+JAA/lSKLpamkajwiizCb8ij2g+B6SacZyzOv5sANGVVGzEJrBMAqjGWKINn5PMmbwUQrn2QmllD7hD1Xxo1QH9Rk8tm+qvckf3YtpYfjm3TTjyFREhAfQEJM6f+PrnfPDZ4AA==",
  // Phones get their own portrait crop: sharper there, and a smaller download.
  // Depth is grayscale, same framing as the photo: white is near, black far.
  ...(upright
    ? {
        depth: asset("idanre-tall-depth.webp"),
        ratio: 1613 / 2560,
        fx: [0.92, 0.75, 0.5, 0.3, 0.13, 0.13],
        // The hilltop in photo coordinates; the landing zooms here.
        summit: { u: 0.31, v: 0.2 },
      }
    : {
        depth: asset("idanre-wide-depth.webp"),
        ratio: 3 / 2,
        fx: [0.6, 0.5, 0.4, 0.25, 0.1, 0.1],
        summit: { u: 0.33, v: 0.2 },
      }),
};

// Minimum box height in stage heights. On wide screens a tall photo covers
// the width and is far taller than this anyway; on phones it would only just
// cover the height, so it is enlarged to leave room to travel.
const TRAVEL = { wide: 1.6, tall: 1.5 };

// fx/fy: 0 shows the left/top edge of the photo, 1 the right/bottom edge.
const CAMERA = {
  // Constant climb rate; the last 4% holds on the hilltop.
  at: [0, 0.3, 0.55, 0.8, 0.96, 1],
  fx: SCENE.fx,
  fy: [1, 0.6875, 0.427, 0.167, 0, 0],
  zoom: [1, 1.03, 1.05, 1.08, 1.1, 1.1],
};

// Parallax budget. The depth map is soft and low in contrast (a crown stands
// only 0.15 to 0.25 above the floor next to it), so the shader reads relief
// against a blurred copy and stretches it; the slope of the whole photo
// counts at half weight. An offset is what relief +0.5 moves against -0.5.
// Kept small on purpose: about 2% of the width reads as height, more as jelly.
const DEPTH = {
  gain: 3.5,
  slope: 0.5,
  // Hard cap on the combined offset, in stage widths.
  maxOffset: 0.035,
  // While panning, crowns run this many seconds of travel ahead of the floor.
  lead: 0.09,
  leadMax: 0.03,
  // Slow circular drift of the hovering drone.
  sway: 0.007,
  swayPeriod: 9,
  // Pointer reach in px; crowns and floor part by about 5 px each way.
  pointer: 24,
  // Landing over the clearing: zoom, extra parallax, a push away from the
  // rooftops that lifts the hill, and a slight pitch that settles again.
  landFrom: 0.8,
  landZoom: 0.08,
  landBoost: 0.35,
  landPush: 0.032,
  landPitch: (4 * Math.PI) / 180,
  // Fragment budget: big screens trade a little DPR for a steady 60 fps.
  maxPixels: 4_200_000,
};

type Beat = { place: string; from: number; lines: string[]; note?: string };

const BEATS: Beat[] = [
  { place: "Worship Hour Radio", from: 0, lines: words("hero.title").split("\n"), note: words("hero.note") },
  { place: words("hero.programme2"), from: 0.3, lines: words("hero.title2").split("\n") },
  { place: words("hero.programme3"), from: 0.66, lines: words("hero.title3").split("\n") },
];

type Puff = [rx: number, ry: number, x: number, y: number, alpha: number];

type Cloud = {
  band: "mid" | "near";
  // Scroll window in which the cloud crosses the stage from bottom to top.
  from: number;
  to: number;
  // Box in % of the stage; puffs are in % of the box and fade out inside it.
  left: number;
  width: number;
  height: number;
  drift: [number, number];
  peak: number;
  puffs: Puff[];
};

// Loose clusters of uneven puffs, never full width: a band with a straight
// edge reads as a graphic, not as mist. Mid clouds drift a little faster than
// the photo; the near bank is big, quick and slightly out of focus, and
// crosses the headline once, mid way.
const CLOUDS: Cloud[] = [
  {
    band: "mid",
    from: 0.02,
    to: 0.36,
    left: 46,
    width: 58,
    height: 60,
    drift: [0, -5],
    peak: 0.45,
    puffs: [
      [30, 34, 42, 52, 0.9],
      [20, 24, 70, 40, 0.7],
      [15, 18, 22, 62, 0.55],
    ],
  },
  {
    band: "near",
    from: 0.22,
    to: 0.62,
    left: -12,
    width: 84,
    height: 84,
    drift: [-4, 8],
    peak: 0.38,
    puffs: [
      [26, 30, 40, 50, 0.85],
      [18, 22, 68, 60, 0.65],
      [14, 17, 18, 40, 0.5],
    ],
  },
  {
    band: "mid",
    from: 0.52,
    to: 0.88,
    left: 8,
    width: 64,
    height: 60,
    drift: [4, -4],
    peak: 0.42,
    puffs: [
      [28, 32, 58, 48, 0.85],
      [20, 26, 28, 58, 0.65],
      [13, 16, 84, 38, 0.5],
    ],
  },
];

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

const piecewise = (v: number, xs: number[], ys: number[]) => {
  if (v <= xs[0]) return ys[0];
  for (let i = 0; i < xs.length - 1; i += 1) {
    if (v <= xs[i + 1]) return ys[i] + ((ys[i + 1] - ys[i]) * (v - xs[i])) / (xs[i + 1] - xs[i]);
  }
  return ys[ys.length - 1];
};

const beatAt = (p: number) => {
  let i = 0;
  while (i < BEATS.length - 1 && p >= BEATS[i + 1].from) i += 1;
  return i;
};

// Box size in px for a stage of w by h.
const boxFor = (w: number, h: number) => {
  const bh = Math.max(w / SCENE.ratio, h * (w >= h ? TRAVEL.wide : TRAVEL.tall));
  return { bw: bh * SCENE.ratio, bh };
};

const STAGE_BACKGROUND = { background: original ? `${NIGHT} url("${SCENE.blur}") center / cover` : NIGHT };

/* ---------- view: which part of the photo the stage shows ---------- */

// u0/v0 is the photo coordinate at the stage's top left, du/dv the share of
// the photo the stage spans. Both the image pan and the shader read this.
type View = { u0: number; v0: number; du: number; dv: number };

// Exactly the framing of the plain image pan.
const panView = (p: number, w: number, h: number): View => {
  const { bw, bh } = boxFor(w, h);
  const z = piecewise(p, CAMERA.at, CAMERA.zoom);
  const x = (w - bw * z) * piecewise(p, CAMERA.at, CAMERA.fx);
  const y = (h - bh * z) * piecewise(p, CAMERA.at, CAMERA.fy);
  return { u0: -x / (bw * z), v0: -y / (bh * z), du: w / (bw * z), dv: h / (bh * z) };
};

const landAt = (p: number) => {
  const t = clamp01((p - DEPTH.landFrom) / (1 - DEPTH.landFrom));
  return t * t * (3 - 2 * t);
};

// The shader's framing: the pan plus the landing zoom, then fitted so the
// furthest a sample can be pushed still lands on the photo. Only shrinks or
// nudges as much as needed, so the framing stays the pan's.
const depthView = (p: number, w: number, h: number) => {
  const pan = panView(p, w, h);
  const land = landAt(p);
  const pitch = DEPTH.landPitch * Math.sin(Math.PI * land);
  const zoom = 1 + DEPTH.landZoom * land;
  // Cabins stay where they stand on screen while the view closes in on them.
  const fx = clamp01((SCENE.summit.u - pan.u0) / pan.du);
  const fy = clamp01((SCENE.summit.v - pan.v0) / pan.dv);
  let du = pan.du / zoom;
  let dv = pan.dv / zoom;
  let u0 = pan.u0 + fx * (pan.du - du);
  let v0 = pan.v0 + fy * (pan.dv - dv);
  const focal = 1.4 * Math.max(w, h);
  const reach =
    0.5 * DEPTH.maxOffset * w * (1 + DEPTH.landBoost * land) +
    0.5 * DEPTH.landPush * land * Math.hypot(w, h) +
    (0.25 * w * h * Math.sin(pitch)) / focal +
    2;
  const mu = (reach * du) / w;
  const mv = (reach * dv) / h;
  const s = Math.min(1, 1 / (du + 2 * mu), 1 / (dv + 2 * mv));
  const cu = u0 + du / 2;
  const cv = v0 + dv / 2;
  du *= s;
  dv *= s;
  u0 = Math.min(Math.max(cu - du / 2, mu * s), 1 - mu * s - du);
  v0 = Math.min(Math.max(cv - dv / 2, mv * s), 1 - mv * s - dv);
  return { view: { u0, v0, du, dv }, land, pitch, focal, fx, fy };
};

/* ---------- plain camera, also the fallback ---------- */

function Camera({
  progress,
  sw,
  sh,
}: {
  progress: MotionValue<number>;
  sw: MotionValue<number>;
  sh: MotionValue<number>;
}) {
  const width = useTransform([sw, sh], ([w, h]: number[]) => boxFor(w, h).bw);
  const height = useTransform([sw, sh], ([w, h]: number[]) => boxFor(w, h).bh);
  const scale = useTransform(progress, (p) => piecewise(p, CAMERA.at, CAMERA.zoom));
  const x = useTransform([progress, sw, sh], ([p, w, h]: number[]) => {
    const z = piecewise(p, CAMERA.at, CAMERA.zoom);
    return (w - boxFor(w, h).bw * z) * piecewise(p, CAMERA.at, CAMERA.fx);
  });
  const y = useTransform([progress, sw, sh], ([p, w, h]: number[]) => {
    const z = piecewise(p, CAMERA.at, CAMERA.zoom);
    return (h - boxFor(w, h).bh * z) * piecewise(p, CAMERA.at, CAMERA.fy);
  });

  return (
    <motion.img
      src={SCENE.src}
      alt={SCENE.alt}
      crossOrigin={original ? "anonymous" : undefined}
      draggable={false}
      decoding="async"
      className="absolute left-0 top-0 max-w-none object-cover select-none"
      style={{ width, height, x, y, scale, transformOrigin: "0 0", willChange: "transform" }}
    />
  );
}

/* ---------- depth camera ---------- */

const VERTEX = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

// Parallax occlusion: walk from the crowns down to the floor along the
// offset and take the first surface the ray meets, so a crown covers what is
// behind it instead of dragging the floor along. Six steps plus two secant
// refinements are enough for the soft depth map. Relief runs from -0.5 (floor)
// to +0.5 (crown tops) around the local mean, which stays put.
const FRAGMENT = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform sampler2D uPhoto;
uniform sampler2D uDepth;
uniform sampler2D uMean;
uniform vec2 uRelief;
uniform vec2 uStage;
uniform vec4 uView;
uniform vec2 uOffset;
uniform vec3 uPush;
uniform vec3 uPitch;
uniform vec2 uEdge;

float gap(vec2 base, vec2 off, float mean, float e) {
  float d = texture2D(uDepth, base - off * e).r;
  return clamp((d - mean) * uRelief.x + (mean - 0.5) * uRelief.y, -0.5, 0.5) - e;
}

void main() {
  vec2 q = vUv * uStage - 0.5 * uStage;
  // Pitch with the top leaning away, solved back onto the flat photo.
  float y = q.y * uPitch.z / (uPitch.y * uPitch.z + q.y * uPitch.x);
  float x = q.x * (uPitch.z - y * uPitch.x) / uPitch.z;
  q = vec2(x, y) + 0.5 * uStage;

  vec2 toUv = uView.zw / uStage;
  vec2 base = uView.xy + q * toUv;
  vec2 off = (uOffset + (q - uPush.xy) * uPush.z) * toUv;
  float mean = texture2D(uMean, base).r;

  const int STEPS = 6;
  float tA = 0.5;
  float gA = gap(base, off, mean, 0.5);
  float tB = 0.5;
  float gB = gA;
  if (gA < 0.0) {
    for (int i = 1; i < STEPS; i++) {
      float t = 0.5 - float(i) / float(STEPS - 1);
      float g = gap(base, off, mean, t);
      if (g >= 0.0) {
        tB = t;
        gB = g;
        break;
      }
      tA = t;
      gA = g;
    }
    for (int k = 0; k < 2; k++) {
      float t = mix(tA, tB, gA / (gA - gB));
      float g = gap(base, off, mean, t);
      if (g >= 0.0) {
        tB = t;
        gB = g;
      } else {
        tA = t;
        gA = g;
      }
    }
    tB = mix(tA, tB, gA / (gA - gB));
  }
  vec2 uv = clamp(base - off * tB, uEdge, 1.0 - uEdge);
  gl_FragColor = vec4(texture2D(uPhoto, uv).rgb, 1.0);
}`;

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => {
      // Decode off the main thread before the upload needs the pixels.
      img.decode().then(
        () => resolve(img),
        () => resolve(img),
      );
    };
    img.onerror = () => reject(new Error(src));
    img.src = src;
  });

// Halves until close, then lands on the size: each step is a clean 2 x 2
// average, so the small copy is smooth instead of aliased.
const shrink = (img: HTMLImageElement | HTMLCanvasElement, w: number, h: number) => {
  let src: HTMLImageElement | HTMLCanvasElement = img;
  let cw = img.width;
  let ch = img.height;
  do {
    cw = Math.max(w, Math.round(cw / 2));
    ch = Math.max(h, Math.round(ch / 2));
    const c = document.createElement("canvas");
    c.width = cw;
    c.height = ch;
    c.getContext("2d")?.drawImage(src, 0, 0, cw, ch);
    src = c;
  } while (cw > w || ch > h);
  return src;
};

type Spring = { x: number; y: number; vx: number; vy: number };

// Critically damped, so nothing overshoots into a wobble.
const stepSpring = (s: Spring, tx: number, ty: number, k: number, dt: number) => {
  const c = 2 * Math.sqrt(k);
  s.vx += (k * (tx - s.x) - c * s.vx) * dt;
  s.vy += (k * (ty - s.y) - c * s.vy) * dt;
  s.x += s.vx * dt;
  s.y += s.vy * dt;
};

// Eases a vector into a radius instead of clipping it.
const softCap = (x: number, y: number, max: number) => {
  const len = Math.hypot(x, y);
  if (len < 1e-6 || max <= 0) return [0, 0];
  const k = (max * Math.tanh(len / max)) / len;
  return [x * k, y * k];
};

function DepthCamera({
  progress,
  stageRef,
  sw,
  sh,
  live,
}: {
  progress: MotionValue<number>;
  stageRef: RefObject<HTMLDivElement | null>;
  sw: MotionValue<number>;
  sh: MotionValue<number>;
  live: MotionValue<number>;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [showImage, setShowImage] = useState(true);
  const [canvasOn, setCanvasOn] = useState(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage || !original) return;

    const attrs: WebGLContextAttributes = {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      powerPreference: "high-performance",
    };
    const gl2 = canvas.getContext("webgl2", attrs);
    const gl = (gl2 ?? canvas.getContext("webgl", attrs)) as WebGLRenderingContext | null;

    let disposed = false;
    let raf = 0;
    let visible = false;
    let ready = false;

    const fallBack = () => {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(raf);
      live.set(0);
      setShowImage(true);
      setCanvasOn(false);
    };

    if (!gl) {
      fallBack();
      return;
    }

    const compile = (type: number, src: string) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
    };
    const vs = compile(gl.VERTEX_SHADER, VERTEX);
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT);
    const program = gl.createProgram();
    if (!vs || !fs || !program) {
      fallBack();
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      fallBack();
      return;
    }
    gl.useProgram(program);

    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const u = (name: string) => gl.getUniformLocation(program, name);
    const uni = {
      photo: u("uPhoto"),
      depth: u("uDepth"),
      mean: u("uMean"),
      relief: u("uRelief"),
      stage: u("uStage"),
      view: u("uView"),
      offset: u("uOffset"),
      push: u("uPush"),
      pitch: u("uPitch"),
      edge: u("uEdge"),
    };
    gl.uniform1i(uni.photo, 0);
    gl.uniform1i(uni.depth, 1);
    gl.uniform1i(uni.mean, 2);
    gl.uniform2f(uni.relief, DEPTH.gain, DEPTH.slope);

    const textures: WebGLTexture[] = [];
    const maxSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    let photoSize = { w: 1, h: 1 };

    const upload = (unit: number, img: HTMLImageElement | HTMLCanvasElement, mips: boolean) => {
      let w = img.width;
      let h = img.height;
      // Rare small GPUs: shrink to fit rather than fail.
      const k = Math.min(1, maxSize / Math.max(w, h));
      const source = k < 1 ? shrink(img, Math.floor(w * k), Math.floor(h * k)) : img;
      w = source.width;
      h = source.height;
      const tex = gl.createTexture();
      if (!tex) return null;
      textures.push(tex);
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      // WebGL 1 cannot mipmap a photo of this size; plain linear is fine there.
      const mipmap = mips && gl2 !== null;
      gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_MIN_FILTER,
        mipmap ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR,
      );
      if (mipmap) gl.generateMipmap(gl.TEXTURE_2D);
      return { w, h };
    };

    // Phones pan with the finger, so no pointer input and a lighter canvas.
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const dprCap = coarse ? 1.5 : 2;

    const pointer = { x: 0, y: 0 };
    const tilt: Spring = { x: 0, y: 0, vx: 0, vy: 0 };
    const lead: Spring = { x: 0, y: 0, vx: 0, vy: 0 };
    let prev: { cu: number; cv: number } | null = null;
    let clock = 0;
    let last = 0;
    let size = { w: 0, h: 0 };

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const r = stage.getBoundingClientRect();
      pointer.x = clamp01((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.y = clamp01((e.clientY - r.top) / r.height) * 2 - 1;
    };
    const onLeave = () => {
      pointer.x = 0;
      pointer.y = 0;
    };
    if (fine) {
      stage.addEventListener("pointermove", onPointer);
      stage.addEventListener("pointerleave", onLeave);
    }

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      clock += dt;

      const w = sw.get();
      const h = sh.get();
      if (w < 2 || h < 2) return;
      if (w !== size.w || h !== size.h) {
        const dpr = Math.min(
          window.devicePixelRatio || 1,
          dprCap,
          Math.sqrt(DEPTH.maxPixels / (w * h)),
        );
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        gl.viewport(0, 0, canvas.width, canvas.height);
        size = { w, h };
        prev = null;
      }

      const p = progress.get();
      const pan = panView(p, w, h);
      const { view, land, pitch, focal, fx, fy } = depthView(p, w, h);

      // Pan speed in stage px per second, read off the photo point under the
      // centre of the stage. Content moves opposite to the window.
      const cu = pan.u0 + pan.du / 2;
      const cv = pan.v0 + pan.dv / 2;
      let vx = 0;
      let vy = 0;
      if (prev && dt > 0) {
        vx = (-(cu - prev.cu) / pan.du) * (w / dt);
        vy = (-(cv - prev.cv) / pan.dv) * (h / dt);
      }
      prev = { cu, cv };
      const [lx, ly] = softCap(vx * DEPTH.lead, vy * DEPTH.lead, DEPTH.leadMax * w);
      stepSpring(lead, lx, ly, 60, dt);
      stepSpring(tilt, pointer.x, pointer.y, 28, dt);

      const phase = (clock / DEPTH.swayPeriod) * Math.PI * 2;
      const sway = DEPTH.sway * w;
      // Crowns run ahead in the pan direction and lean away from the pointer,
      // as if the drone slid toward it.
      const [ox, oy] = softCap(
        lead.x + Math.cos(phase) * sway - tilt.x * DEPTH.pointer,
        lead.y + Math.sin(phase) * sway * 0.7 - tilt.y * DEPTH.pointer,
        DEPTH.maxOffset * w,
      );
      const strength = 1 + DEPTH.landBoost * land;

      gl.uniform2f(uni.stage, w, h);
      gl.uniform4f(uni.view, view.u0, view.v0, view.du, view.dv);
      gl.uniform2f(uni.offset, ox * strength, oy * strength);
      gl.uniform3f(uni.push, fx * w, fy * h, DEPTH.landPush * land);
      gl.uniform3f(uni.pitch, Math.sin(pitch), Math.cos(pitch), focal);
      gl.uniform2f(uni.edge, 0.5 / photoSize.w, 0.5 / photoSize.h);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    const run = () => {
      cancelAnimationFrame(raf);
      if (disposed || !ready || !visible) return;
      last = 0;
      prev = null;
      raf = requestAnimationFrame(frame);
    };

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      run();
    });
    io.observe(stage);

    const onLost = (e: Event) => {
      e.preventDefault();
      fallBack();
    };
    canvas.addEventListener("webglcontextlost", onLost);

    Promise.all([loadImage(SCENE.src), loadImage(SCENE.depth)]).then(([photo, depth]) => {
      if (disposed) return;
      const ps = upload(0, photo, true);
      // Small on purpose: a softer edge spreads the shift over more
      // pixels, so crown edges ease instead of streaking.
      const ds = upload(1, shrink(depth, 360, Math.round(360 / SCENE.ratio)), false);
      // Very coarse: the mean that near things stand out from.
      const ms = upload(2, shrink(depth, 12, Math.round(12 / SCENE.ratio)), false);
      if (!ps || !ds || !ms || gl.getError() !== gl.NO_ERROR) {
        fallBack();
        return;
      }
      photoSize = ps;
      ready = true;
      // Draw one frame before showing the canvas, so it never flashes black.
      frame(performance.now());
      cancelAnimationFrame(raf);
      animate(live, 1, {
        duration: 0.6,
        ease: "easeOut",
        onComplete: () => {
          if (!disposed) setShowImage(false);
        },
      });
      run();
    }, fallBack);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      io.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      stage.removeEventListener("pointermove", onPointer);
      stage.removeEventListener("pointerleave", onLeave);
      textures.forEach((t) => gl.deleteTexture(t));
      gl.deleteBuffer(quad);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [progress, stageRef, sw, sh, live]);

  return (
    <>
      {showImage ? <Camera progress={progress} sw={sw} sh={sh} /> : null}
      {canvasOn ? (
        <motion.canvas
          ref={canvasRef}
          role="img"
          aria-label={SCENE.alt}
          className="absolute inset-0 block h-full w-full"
          style={{ opacity: live }}
        />
      ) : null}
    </>
  );
}

/* ---------- mist ---------- */

// Falls off to zero inside its own ellipse, so no puff is ever clipped.
const puff = ([rx, ry, x, y, a]: Puff) =>
  `radial-gradient(ellipse ${rx}% ${ry}% at ${x}% ${y}%, rgba(236,237,229,${a}), rgba(236,237,229,${a * 0.5}) 35%, rgba(236,237,229,0) 100%)`;

function MistCloud({ cloud, progress }: { cloud: Cloud; progress: MotionValue<number> }) {
  const t = useTransform(progress, (p) => clamp01((p - cloud.from) / (cloud.to - cloud.from)));
  // From just below the stage to just above it, faster than the photo climbs.
  const start = 10000 / cloud.height;
  const y = useTransform(t, (v) => `${start - v * (start + 100)}%`);
  const x = useTransform(t, (v) => `${cloud.drift[0] + (cloud.drift[1] - cloud.drift[0]) * v}%`);
  const scale = useTransform(t, (v) => 0.94 + v * 0.12);
  const opacity = useTransform(t, (v) => cloud.peak * Math.sin(Math.PI * v));

  return (
    <motion.div
      aria-hidden
      className="pointer-events-none absolute top-0"
      style={{
        left: `${cloud.left}%`,
        width: `max(${cloud.width}%, 320px)`,
        height: `${cloud.height}%`,
        x,
        y,
        scale,
        opacity,
        // Near the lens: a touch out of focus, like a shallow depth of field.
        filter: cloud.band === "near" ? "blur(3px)" : undefined,
        background: cloud.puffs.map(puff).join(", "),
        willChange: "transform, opacity",
      }}
    />
  );
}

/* ---------- the button ---------- */

/* A white pill and a white circle that melt into one shape on hover. Both
   are drawn on one layer that runs through an SVG goo filter: a blur softens
   the edges and a steep alpha curve hardens them again, so where the two come
   close their edges add up and a neck bridges the gap. Label and arrow sit on
   a second, unfiltered layer, so the type stays sharp on the photo. The circle
   moves by transform, the layout never changes. The filter covers this small
   box only, the depth canvas behind it is untouched. */
const INK = "#111111";
const CIRCLE_GAP = 10;
const CIRCLE_TUCK = 30;

type PlayProps = { title: string; label: string; playing: boolean; onToggle: () => void };
/** The button for a programme, or for the latest episode of all. Undefined when there is nothing to play. */
type Play = (programme?: string) => PlayProps | undefined;

function TrailButton({ title, label: play, playing, onToggle }: PlayProps) {
  const label = playing ? "Pause" : play;
  const Icon = playing ? Pause : Play;
  const reduce = useReducedMotion();
  // useId gives colons, which break url(#...).
  const filterId = `fph-goo-${useId().replace(/:/g, "")}`;
  // Damped enough to settle in one soft wobble, not a bounce.
  const spring = reduce
    ? { duration: 0 }
    : ({ type: "spring", stiffness: 240, damping: 20, mass: 0.9 } as const);
  const pill: Variants = {
    rest: { backgroundColor: AMBER },
    open: { backgroundColor: "#ffffff" },
  };
  const circle: Variants = { rest: { x: 0 }, open: { x: reduce ? 0 : -CIRCLE_TUCK } };
  const circleSurface: Variants = {
    rest: { x: 0, backgroundColor: AMBER },
    open: { x: reduce ? 0 : -CIRCLE_TUCK, backgroundColor: "#ffffff" },
  };

  // One row of shapes, used twice so both layers line up exactly.
  const row = (isSurface: boolean) => (
    <span
      // The filter makes the surface its own stacking layer; the label row
      // has to sit above it explicitly.
      className={`col-start-1 row-start-1 flex items-center ${isSurface ? "" : "relative z-[1]"}`}
      style={isSurface ? { filter: `url(#${filterId})` } : undefined}
      aria-hidden={isSurface || undefined}
    >
      <motion.span
        // The surface only needs the label's width, so its copy stays out of the page text.
        data-label={label}
        className={`flex h-12 items-center whitespace-nowrap rounded-full px-6 font-semibold ${isSurface ? "before:content-[attr(data-label)]" : ""}`}
        style={isSurface ? { color: "transparent" } : { color: INK }}
        variants={isSurface ? pill : undefined}
        transition={{ duration: 0.3, ease: EASE_OUT }}
      >
        {isSurface ? null : label}
      </motion.span>
      <motion.span
        className="grid h-12 w-12 shrink-0 place-items-center rounded-full"
        style={{ marginLeft: CIRCLE_GAP }}
        variants={isSurface ? circleSurface : circle}
        transition={spring}
      >
        {isSurface ? null : (
          <motion.span
            className="grid place-items-center"
            style={{ color: INK }}
            variants={{ rest: { x: 0 }, open: { x: reduce ? 0 : 2 } }}
            transition={{ duration: 0.45, ease: EASE_OUT }}
          >
            <Icon size={17} fill="currentColor" aria-hidden />
          </motion.span>
        )}
      </motion.span>
    </span>
  );

  return (
    <motion.button
      type="button"
      onClick={onToggle}
      aria-label={`${label}: ${title}`}
      initial="rest"
      animate="rest"
      whileHover="open"
      whileFocus="open"
      whileTap="open"
      className="relative inline-grid cursor-pointer rounded-full"
    >
      <svg aria-hidden width="0" height="0" className="absolute">
        <defs>
          <filter id={filterId}>
            <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10"
              result="goo"
            />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>
      {row(true)}
      {row(false)}
    </motion.button>
  );
}

/* ---------- headline that rolls through line masks ---------- */

function Lines({ beat, lead }: { beat: Beat; lead: number }) {
  const group: Variants = {
    hidden: {},
    show: { transition: { delayChildren: lead, staggerChildren: 0.08 } },
    exit: { transition: { staggerChildren: 0.04 } },
  };
  const row: Variants = {
    hidden: { y: "105%" },
    show: { y: "0%", transition: { duration: 1, ease: EASE_OUT } },
    exit: { y: "-105%", transition: { duration: 0.42, ease: [0.5, 0, 0.75, 0] } },
  };

  return (
    <motion.div
      variants={group}
      initial="hidden"
      animate="show"
      exit="exit"
      className="col-start-1 row-start-1 self-end"
    >
      <p
        aria-hidden
        className="font-display text-[clamp(28px,9.4cqw,52px)] leading-[1.02] font-extrabold tracking-tight text-white @3xl:text-[clamp(56px,6.4cqw,92px)]"
      >
        {beat.lines.map((line) => (
          <span key={line} className="block overflow-hidden pb-[0.14em] -mb-[0.06em]">
            <motion.span variants={row} className="block">
              {line}
            </motion.span>
          </span>
        ))}
      </p>
      {beat.note && (
        <motion.p
          aria-hidden
          className="mt-3 max-w-md text-lg leading-snug text-pretty text-white @3xl:text-xl"
          variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { duration: 0.6 } }, exit: { opacity: 0, transition: { duration: 0.2 } } }}
        >
          {beat.note}
        </motion.p>
      )}
    </motion.div>
  );
}

/* ---------- trail line ---------- */

function TrailLine({ progress, index }: { progress: MotionValue<number>; index: number }) {
  const end = BEATS[BEATS.length - 1].from;
  const fill = useTransform(progress, (p) => clamp01(p / end));
  const hint = useTransform(progress, (p) => 1 - clamp01(p / 0.04));

  return (
    <div aria-hidden className="w-full @5xl:w-[300px]">
      <div className="flex">
        <span className="relative block h-[1.5em] flex-1 overflow-hidden">
          <AnimatePresence initial={false}>
            <motion.span
              key={index}
              className="absolute inset-0 font-semibold text-white"
              initial={{ y: "100%", opacity: 0 }}
              animate={{ y: "0%", opacity: 1 }}
              exit={{ y: "-100%", opacity: 0 }}
              transition={{ duration: 0.5, ease: EASE_OUT }}
            >
              {BEATS[index].place}
            </motion.span>
          </AnimatePresence>
        </span>
      </div>

      <div className="relative mt-3 h-[2px]">
        <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-white/30" />
        <motion.span className="absolute inset-0 origin-left bg-amber" style={{ scaleX: fill }} />
      </div>

      <motion.p
        className="mt-3 hidden text-white/80 @3xl:block"
        style={{ opacity: hint }}
      >
        Scroll to climb with us
      </motion.p>
    </div>
  );
}

/* ---------- shared chrome ---------- */

// One layer over the whole stage: an even tint plus a soft lift behind the
// type. Separate scrims left visible edges where they ended.
function Shade() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0"
      style={{
        backgroundColor: "rgba(12,20,36,0.3)",
        backgroundImage:
          "linear-gradient(to bottom, rgba(12,20,36,0.75) 0%, rgba(12,20,36,0) 26%), linear-gradient(to top, rgba(12,20,36,0.8) 0%, rgba(12,20,36,0.5) 28%, rgba(12,20,36,0.14) 56%, rgba(12,20,36,0) 74%)",
      }}
    />
  );
}

function ScreenReaderText() {
  return (
    <div className="sr-only">
      <h1>Worship Hour Radio: {BEATS[0].lines.join(" ")}</h1>
      <p>{BEATS[0].note}</p>
      <ul>
        {BEATS.slice(1).map((beat) => (
          <li key={beat.place}>
            {beat.place}: {beat.lines.join(" ")}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- reduced motion ---------- */

// Takes the scroll target so useScroll still has a mounted ref here.
function StillVersion({
  wrapRef,
  play,
}: { play: Play; wrapRef: RefObject<HTMLDivElement | null> }) {
  const button = play();
  return (
    <section>
      <div
        ref={wrapRef}
        className="@container relative flex min-h-svh flex-col justify-end overflow-hidden"
        style={STAGE_BACKGROUND}
      >
        <img
          src={SCENE.src}
          alt={SCENE.alt}
          className="absolute inset-0 h-full w-full object-cover"
          style={{ objectPosition: "30% 50%" }}
        />
        <Shade />
        <div className="relative px-5 pt-24 pb-10 text-white @3xl:px-12">
          <h1 className="text-5xl font-extrabold @3xl:text-7xl">{BEATS[0].lines.join(" ")}</h1>
          <p className="mt-3 text-lg @3xl:text-xl">{BEATS[0].note}</p>
          <ul className="mt-8 mb-8 grid gap-4 @3xl:grid-cols-4">
            {BEATS.slice(1).map((beat) => (
              <li key={beat.place}>
                <p className="font-semibold">{beat.place}</p>
                <p className="text-white/85">{beat.lines.join(" ")}</p>
              </li>
            ))}
          </ul>
          {button && <TrailButton {...button} />}
        </div>
      </div>
    </section>
  );
}

/* ---------- main ---------- */

export function PassageHero({ play }: { play: Play }) {
  const reduce = useReducedMotion();
  const wrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const opened = useInView(stageRef, { once: true, amount: 0.35 });
  const [introDone, setIntroDone] = useState(false);
  const [index, setIndex] = useState(0);
  const sw = useMotionValue(1440);
  const sh = useMotionValue(900);
  // 0 while the plain image pans, 1 once the depth canvas has taken over.
  const live = useMotionValue(0);

  const { scrollYProgress } = useScroll({ target: wrapRef, offset: ["start start", "end end"] });
  // Loose spring: the camera trails the wheel a little and settles, no steps.
  const progress = useSpring(scrollYProgress, {
    stiffness: 70,
    damping: 22,
    mass: 0.5,
    restDelta: 0.0002,
  });

  // State changes once per beat over the whole scroll, not per frame.
  useMotionValueEvent(progress, "change", (p) => {
    const next = beatAt(p);
    setIndex((prev) => (prev === next ? prev : next));
  });

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      sw.set(entry.contentRect.width);
      sh.set(entry.contentRect.height);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [reduce, sw, sh]);

  useEffect(() => {
    if (!opened) return;
    const t = window.setTimeout(() => setIntroDone(true), 1400);
    return () => window.clearTimeout(t);
  }, [opened]);

  if (reduce) return <StillVersion wrapRef={wrapRef} play={play} />;

  // The button plays what the headline is about
  const button = (index > 0 && play(BEATS[index].place)) || play();

  const chrome = {
    initial: { opacity: 0 },
    animate: opened ? { opacity: 1 } : { opacity: 0 },
    transition: { duration: 0.9, delay: 0.7, ease: "easeOut" as const },
  };

  return (
    <section>
      <ScreenReaderText />
      <div ref={wrapRef} className="relative h-[260vh] max-md:h-[190vh]">
        <div
          ref={stageRef}
          className="@container sticky top-0 h-svh w-full overflow-hidden"
          style={STAGE_BACKGROUND}
        >
          <motion.div
            className="absolute inset-0"
            initial={{ opacity: 0, scale: 1.08 }}
            animate={opened ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 1.08 }}
            transition={{
              opacity: { duration: 0.9, ease: "easeOut" },
              scale: { duration: 2, ease: EASE_OUT },
            }}
          >
            <DepthCamera progress={progress} stageRef={stageRef} sw={sw} sh={sh} live={live} />
          </motion.div>
          {CLOUDS.map((cloud) =>
            cloud.band === "mid" ? (
              <MistCloud key={cloud.from} cloud={cloud} progress={progress} />
            ) : null,
          )}
          <Shade />

          <div className="relative flex h-full flex-col justify-end">
            <div className="flex flex-col gap-7 px-5 pb-[calc(1.75rem+var(--bottom))] @3xl:px-12 @3xl:pb-[calc(2.75rem+var(--bottom))] @5xl:flex-row @5xl:items-end @5xl:justify-between @5xl:gap-12">
              <div>
                <div className="grid min-h-[2.4em] text-[clamp(28px,9.4cqw,52px)] @3xl:text-[clamp(56px,6.4cqw,92px)]">
                <AnimatePresence>
                  {opened ? (
                    <Lines
                      key={index}
                      beat={BEATS[index]}
                      lead={introDone ? 0.36 : 0.6}
                    />
                  ) : null}
                </AnimatePresence>
                </div>
                <motion.div {...chrome} className="mt-6">
                  {button && <TrailButton {...button} />}
                </motion.div>
              </div>
              <motion.div {...chrome} className="shrink-0 max-md:hidden">
                <TrailLine progress={progress} index={index} />
              </motion.div>
            </div>
          </div>

          {CLOUDS.map((cloud) =>
            cloud.band === "near" ? (
              <MistCloud key={cloud.from} cloud={cloud} progress={progress} />
            ) : null,
          )}
        </div>
      </div>
    </section>
  );
}
