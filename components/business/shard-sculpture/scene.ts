import { DATA, DRIVES, LANDING, beats, duration, slotAt, type Story } from "./workload";

export const WIDTH = 640;
export const HEIGHT = 480;
export const initialCamera = { yaw: 0.7, pitch: 0.48 };
export interface Point {
  x: number;
  y: number;
}
type Vec = Point & { z: number };
const vec = (x: number, y: number, z: number): Vec => ({ x, y, z });
const add = (a: Vec, b: Vec) => vec(a.x + b.x, a.y + b.y, a.z + b.z);
const mul = (a: Vec, k: number) => vec(a.x * k, a.y * k, a.z * k);
const dot = (a: Vec, b: Vec) => a.x * b.x + a.y * b.y + a.z * b.z;
const normalize = (a: Vec) => mul(a, 1 / Math.hypot(a.x, a.y, a.z));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp = (a: Vec, b: Vec, t: number) => vec(mix(a.x, b.x, t), mix(a.y, b.y, t), mix(a.z, b.z, t));
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const ease = (n: number) => {
  const t = clamp(n);
  return t * t * (3 - 2 * t);
};
const tau = Math.PI * 2;
const levels = 8;
const lanes = 8;
const side = 6;
const cell = vec(side / DRIVES, side / levels, side / lanes);
const tileSize = mul(cell, 0.945);
const bevelRatio = 0.055;
const tileBevel = Math.min(tileSize.x, tileSize.y, tileSize.z) * bevelRatio;
const indexAt = (drive: number, level: number, lane: number) => (level * lanes + lane) * DRIVES + drive;
const edge = (n: number, count: number) => n === 0 ? -1 : n === count - 1 ? 1 : 0;
const tiles = Array.from({ length: DRIVES * levels * lanes }, (_, index) => {
  const drive = index % DRIVES;
  const lane = Math.floor(index / DRIVES) % lanes;
  const level = Math.floor(index / (DRIVES * lanes));
  const seat = vec(
    (drive - (DRIVES - 1) / 2) * cell.x,
    (level - (levels - 1) / 2) * cell.y,
    (lane - (lanes - 1) / 2) * cell.z,
  );
  const faces = vec(edge(drive, DRIVES), edge(level, levels), edge(lane, lanes));
  const normal = faces.x || faces.y || faces.z ? normalize(faces) : faces;
  return { index, drive, lane, level, seat, faces, normal };
});
const distance = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const pulse = (delta: number, width: number) => Math.exp(-((delta / width) ** 2));

interface Axes {
  along: Vec;
  across: Vec;
  normal: Vec;
}
const localX = vec(1, 0, 0),
  localY = vec(0, 1, 0),
  localZ = vec(0, 0, 1);
const axis: Axes = { along: localX, across: localY, normal: localZ };

function cameraAxes(yaw: number, pitch: number) {
  const sn = Math.sin(yaw),
    cs = Math.cos(yaw),
    tilt = Math.sin(pitch),
    rise = Math.cos(pitch);
  return {
    right: vec(cs, 0, -sn),
    up: vec(-sn * tilt, rise, -cs * tilt),
    front: vec(sn * rise, tilt, cs * rise),
  };
}
function orientation(yaw: number, tilt: number): Axes {
  const s = Math.sin(yaw), c = Math.cos(yaw);
  const st = Math.sin(tilt), ct = Math.cos(tilt);
  return { along: vec(c, 0, -s), across: vec(s * st, ct, c * st), normal: vec(s * ct, -st, c * ct) };
}
function scatter() {
  const { right, up, front } = cameraAxes(initialCamera.yaw, initialCamera.pitch);
  return tiles.map(({ seat, faces }) => {
    const a = Math.random() * tau,
      y = Math.random() * 2 - 1;
    const r = 0.36 + Math.cbrt(Math.random()) * 0.64,
      band = Math.sqrt(1 - y * y);
    const start = add(
      add(mul(right, 6.35 * r * band * Math.cos(a)), mul(up, 4.42 * r * y)),
      mul(front, 4.2 * r * band * Math.sin(a)),
    );
    const bend = add(
      lerp(start, seat, 0.5),
      add(mul(right, -dot(start, up) * 0.32), mul(up, dot(start, right) * 0.27 + 0.5)),
    );
    const depth = clamp(0.5 + dot(start, front) / 8.4);
    const shell = Math.max(Math.abs(faces.x), Math.abs(faces.y), Math.abs(faces.z));
    return {
      start, bend, depth,
      delay: Math.random() * 0.15 + shell * 0.09,
      spin: (Math.random() - 0.5) * 3.8,
      tilt: (Math.random() - 0.5) * 1.1,
    };
  });
}

const before = Object.fromEntries(
  beats.map((b, i) => [b, beats.slice(1, i).reduce((sum, s) => sum + duration[s], 0)]),
) as Record<Story["beat"], number>;
const loopMs = before.restore + duration.restore;
type RGB = readonly [number, number, number];
type Finish = readonly [RGB, RGB];
const metal: Finish = [
    [42, 61, 84],
    [246, 251, 255],
  ],
  nightMetal: Finish = [
    [18, 31, 51],
    [205, 223, 244],
  ];
const cobalt: Finish = [
    [4, 32, 133],
    [30, 126, 255],
  ],
  amber: Finish = [
    [160, 50, 9],
    [255, 149, 53],
  ];
function paint(silver: Finish, blue: number, gold: number, light: number, reflection = 0) {
  const channel = (i: number) => {
    const low = mix(mix(silver[0][i], cobalt[0][i], blue), amber[0][i], gold);
    const high = mix(mix(silver[1][i], cobalt[1][i], blue), amber[1][i], gold);
    return Math.round(mix(mix(low, high, clamp(light)), 255, reflection));
  };
  return `rgb(${channel(0)} ${channel(1)} ${channel(2)})`;
}
type Prism = {
  p: Vec;
  axes: Axes;
  scale: number;
  blue: number;
  gold: number;
  signal: number;
  alpha: number;
  index: number;
  depth: number;
};
type Facet = { normal: Vec; points: Vec[]; bevel: boolean };

// Each flat face ends at a narrow bevel. Three bevels meet in a triangular corner.
function blockMesh(size: Vec, bevel: number) {
  const directions = [localX, localY, localZ];
  const half = [size.x / 2, size.y / 2, size.z / 2];
  const facets: Facet[] = [];
  function quad(normal: Vec, center: Vec, u: Vec, v: Vec, edge: boolean) {
    const a = add(center, u), b = add(center, mul(u, -1));
    facets.push({
      normal, bevel: edge,
      points: [add(a, v), add(b, v), add(b, mul(v, -1)), add(a, mul(v, -1))],
    });
  }
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3, k = (i + 2) % 3;
    const span = mul(directions[k], half[k] - bevel);
    for (const sign of [-1, 1]) {
      const n = mul(directions[i], sign);
      quad(n, mul(n, half[i]), mul(directions[j], half[j] - bevel), span, false);
      if (!bevel) continue;
      for (const adjacent of [-1, 1]) {
        const m = mul(directions[j], adjacent);
        const center = add(mul(n, half[i] - bevel / 2), mul(m, half[j] - bevel / 2));
        quad(normalize(add(n, m)), center, mul(add(n, mul(m, -1)), bevel / 2), span, true);
      }
    }
  }
  if (!bevel) return facets;
  for (const x of [-1, 1]) {
    for (const y of [-1, 1]) {
      for (const z of [-1, 1]) {
        const corner = vec(x * (half[0] - bevel), y * (half[1] - bevel), z * (half[2] - bevel));
        facets.push({
          normal: normalize(vec(x, y, z)),
          bevel: true,
          points: [
            add(corner, vec(x * bevel, 0, 0)),
            add(corner, vec(0, y * bevel, 0)),
            add(corner, vec(0, 0, z * bevel)),
          ],
        });
      }
    }
  }
  return facets;
}
const block = blockMesh(tileSize, tileBevel);
const distantBlock = blockMesh(tileSize, 0);
const packetBlock = blockMesh(vec(1, 1, 1), bevelRatio);

export function createRenderer(ctx: CanvasRenderingContext2D) {
  let opening = scatter();
  let hits: { index: number; center: Point; scale: number; outline: Path2D }[] = [];
  let hitRadius = 0;
  const heat = new Float32Array(tiles.length);
  let lastOperation: Story["op"] | undefined;
  let intakeLane = lanes - 1;
  let automaticTarget = 0;
  function pick(point: Point) {
    ctx.save();
    ctx.resetTransform();
    const hit = hits.findLast((h) => {
      const x = (point.x - h.center.x) / h.scale, y = (point.y - h.center.y) / h.scale;
      return Math.abs(x) <= hitRadius && Math.abs(y) <= hitRadius && ctx.isPointInPath(h.outline, x, y);
    });
    ctx.restore();
    return hit?.index ?? null;
  }
  const slotFor = (row: number, index: number) => slotAt(row, tiles[index].drive);
  function draw(
    camera: typeof initialCamera,
    story: Story,
    hovered: number | null,
    selected: number | null,
    dt: number,
    isDark: boolean,
  ) {
    const { beat, op } = story,
      p = clamp(story.elapsed / duration[beat]);
    const view = cameraAxes(camera.yaw, camera.pitch),
      sun = normalize(add(add(mul(view.right, -0.54), mul(view.up, 0.8)), mul(view.front, 0.45)));
    const sheen = normalize(add(view.front, sun));
    const projectedHeight = side * (Math.abs(view.up.x) + Math.abs(view.up.y) + Math.abs(view.up.z));
    const scale = Math.min(46, (HEIGHT - 50) / projectedHeight);
    const bevelPixels = (tileBevel * scale * ctx.canvas.clientWidth) / WIDTH;
    hitRadius = Math.hypot(tileSize.x, tileSize.y, tileSize.z) * scale / 2;
    const project = (a: Vec): Point => ({
      x: WIDTH * 0.53 + dot(a, view.right) * scale,
      y: HEIGHT * 0.49 - dot(a, view.up) * scale,
    });
    const silver = isDark ? nightMetal : metal;
    const cycle = story.cycle + (beat === "assemble" ? 0 : (before[beat] + story.elapsed) / loopMs);
    const slots = Array.from({ length: DRIVES }, (_, i) => slotAt(op.row, i));
    const repairing = op.method === "HEAL";
    if (op !== lastOperation) {
      // Choose visible seats once. Orbiting won't move a write or a repair to another face.
      intakeLane = view.front.z >= 0 ? lanes - 1 : 0;
      if (repairing) {
        const onCap = Math.abs(view.front.z) < Math.abs(view.front.y);
        const level = onCap ? (view.front.y >= 0 ? levels - 1 : 0) : 2 + ((op.row + 1) % 4);
        automaticTarget = indexAt(slots.indexOf(op.missing), level, onCap ? 3 : intakeLane);
      }
      lastOperation = op;
    }
    const hole = tiles[selected ?? automaticTarget];
    const outward = dot(hole.normal, hole.normal) ? hole.normal : view.front;
    const band = 3 + ease((0.23 - Math.cos(cycle * tau + 0.5)) / 0.46);
    const topBand = 2 + ease((Math.sin(cycle * tau - 0.8) + 0.26) / 0.52);
    const activity = Math.sin(Math.PI * p);
    const recovery = beat === "restore" ? ease(p / LANDING) : 0;
    const afterLanding = clamp((p - LANDING) / (1 - LANDING));
    const assembled = beat === "assemble" ? ease((p - 0.58) / 0.38) : 1;
    let settling = false;
    const prisms: Prism[] = [];
    function prism(pos: Vec, axes: Axes, scale: number, blue: number, gold: number, alpha = 1, index = -1, signal = 0) {
      if (alpha > 0.012 && scale > 0.005)
        prisms.push({
          p: pos,
          axes,
          scale,
          blue: clamp(blue),
          gold: clamp(gold),
          signal,
          alpha,
          index,
          depth: dot(pos, view.front),
        });
    }
    for (const tile of tiles) {
      const { index, seat, faces, level, lane, drive } = tile;
      const underCursor = hovered === null ? 0 : pulse(distance(seat, tiles[hovered].seat), 1.04);
      const delta = underCursor - heat[index];
      if (Math.abs(delta) < 0.002 || dt > 1000) heat[index] = underCursor;
      else {
        heat[index] += delta * (1 - Math.exp(-dt / 80));
        settling = true;
      }
      const h = heat[index];
      const gapDistance = repairing ? distance(seat, hole.seat) : Infinity;
      const visible = faces.x * view.front.x > 0 || faces.y * view.front.y > 0 || faces.z * view.front.z > 0;
      // Only the exterior and the backing blocks exposed by a moving tile need paint.
      if (beat !== "assemble" && !visible && h < 0.05 && gapDistance > 1.5) continue;

      const parity = slots[drive] >= DATA;
      const belt = pulse(level - band, 0.57);
      const cap = faces.y > 0 ? pulse(lane - topBand, 0.55) : 0;
      const stripe = Math.max(belt, cap);
      let blue = 0.025 + 0.97 * stripe;
      let gold = parity ? stripe * 0.94 : 0;
      let lift = h * (0.13 + 0.19 * h);
      let pos = seat, alpha = 1, factor = 1, axes = axis;
      let signal = 0;

      if (beat === "write") {
        const flood = pulse(drive + lane * 0.26 - mix(-2, 9, p), 1.5) * activity;
        blue += flood * (0.27 + 0.7 * belt);
        lift += flood * belt * 0.1;
        signal = flood * stripe;
      } else if (beat === "encode" || beat === "distribute") {
        // Two fronts pass through one volume. Their intersections pick out the parity blocks.
        const coordinate = drive + lane * 0.52 + level * 0.28;
        const wave = pulse(coordinate - mix(-1.5, 12.6, p), 0.88) * activity;
        const echo = pulse(coordinate - mix(11.8, -1.4, p), 0.78) * activity;
        blue += wave * (0.32 + 0.56 * stripe) + echo * 0.09;
        if (parity) gold += (beat === "encode" ? echo : wave) * 0.68;
        lift += (wave + echo) * 0.085;
        signal = (parity ? echo : wave) * (0.22 + 0.78 * stripe);
      } else if (repairing) {
        const rim = pulse(gapDistance - cell.y, 0.39);
        const warning = beat === "loss" ? ease(p / 0.48) : beat === "rebuild" ? 1 : 1 - recovery;
        gold += rim * warning * 0.82;
        lift += rim * warning * 0.075;
        if (beat === "restore") {
          const ripple = pulse(gapDistance - afterLanding * 4.7, 0.67) * Math.sin(Math.PI * afterLanding);
          blue += ripple * 0.64;
          lift += ripple * 0.08;
          signal = index === hole.index ? pulse(p - LANDING, 0.1) : ripple;
        }
        if (index === hole.index) {
          if (beat === "loss") {
            const leave = ease(p / 0.56);
            pos = add(seat, mul(outward, -leave * 0.42));
            alpha = 1 - leave;
            factor = 1 - leave * 0.62;
          } else {
            const formed = beat === "rebuild" ? ease((p - 0.33) / 0.63) : 1;
            alpha = formed;
            factor = 0.35 + formed * 0.65;
            pos = add(seat, mul(outward, (1 - recovery) * (0.76 + 0.24 * (1 - formed))));
            blue += formed * (1 - recovery) * 0.83;
          }
        }
      }
      pos = add(pos, mul(tile.normal, lift));
      blue += h * 0.28;
      if (beat === "assemble") {
        const o = opening[index];
        const flight = clamp((p - o.delay) / 0.76);
        const land = 1 - (1 - ease(flight)) ** 1.55;
        const turn = 1 - ease(flight / 0.8);
        pos = lerp(lerp(o.start, o.bend, land), lerp(o.bend, pos, land), land);
        if (turn > 0.001) axes = orientation(o.spin * turn, o.tilt * turn);
        factor = mix(0.29 + 0.23 * o.depth, 1, land);
        alpha = mix(0.55 + 0.45 * o.depth, 1, ease(flight / 0.62));
      }
      prism(pos, axes, factor, blue, gold, alpha, index, signal);
    }

    if (beat === "write") {
      for (let slot = 0; slot < DATA; slot++) {
        const t = ease((p - slot * 0.055) / 0.72);
        if (t <= 0 || t >= 1) continue;
        const seat = tiles[indexAt(slots.indexOf(slot), Math.round(band), intakeLane)].seat;
        const face = Math.sign(seat.z);
        const from = vec(-3.55 + (slot % 2) * 0.34, seat.y + 1.1 + Math.floor(slot / 2) * 0.34, face * 4.85);
        const bend = vec(seat.x - 0.65, seat.y + 0.42, face * 4.4);
        const packet = lerp(lerp(from, bend, t), lerp(bend, seat, t), t);
        prism(packet, axis, 0.29, 1, 0, Math.sin(Math.PI * t));
      }
    } else if (beat === "rebuild") {
      op.sources.forEach((slot, j) => {
        const t = ease((p - j * 0.065) / 0.68);
        if (t <= 0 || t >= 1) return;
        const source = tiles[indexAt(slots.indexOf(slot), hole.level, hole.lane)].seat;
        const dest = add(hole.seat, mul(outward, 0.84));
        const bend = add(lerp(source, dest, 0.56), add(mul(outward, 2.15), vec(0, 0.72, 0)));
        for (let trail = 0; trail < 2; trail++) {
          const k = clamp(t - trail * 0.075);
          const packet = lerp(lerp(source, bend, k), lerp(bend, dest, k), k);
          const width = trail ? 0.12 : 0.27;
          const alpha = Math.sin(Math.PI * t) * (trail ? 0.5 : 1);
          prism(packet, axis, width, slot < DATA ? 1 : 0, slot >= DATA ? 1 : 0, alpha);
        }
      });
    }

    const dprX = ctx.canvas.width / WIDTH, dprY = ctx.canvas.height / HEIGHT;
    ctx.setTransform(dprX, 0, 0, dprY, 0, 0);
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    if (view.front.y > 0.001) {
      const floor = -side / 2 - 0.08;
      const extent = 4.65;
      const grounded = beat === "assemble" ? ease(p / 0.88) : 1;
      ctx.save();
      ctx.lineWidth = 0.65;
      for (let i = -6; i <= 6; i++) {
        const offset = i * cell.z;
        ctx.globalAlpha = (1 - (offset / extent) ** 2) * grounded;
        for (const along of [true, false]) {
          const a = project(along ? vec(-extent, floor, offset) : vec(offset, floor, -extent));
          const b = project(along ? vec(extent, floor, offset) : vec(offset, floor, extent));
          const line = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
          line.addColorStop(0, "transparent");
          line.addColorStop(0.5, isDark ? "#7996b630" : "#70889b39");
          line.addColorStop(1, "transparent");
          ctx.strokeStyle = line;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
      // Project the contact shadow onto the same floor as the grid.
      const foot = project(vec(0.3, floor, -0.12));
      ctx.transform(view.right.x * scale, -view.up.x * scale, view.right.z * scale, -view.up.z * scale, foot.x, foot.y);
      ctx.fillStyle = isDark ? "#294972" : "#243a53";
      for (let i = 12; i >= 0; i--) {
        const spread = i / 12;
        const half = side / 2 - 0.17 + 0.96 * spread;
        ctx.globalAlpha = (0.12 + 0.88 * grounded) * (1 - spread) ** 1.35 * 0.052;
        ctx.beginPath();
        ctx.roundRect(-half, -half, half * 2, half * 2, 0.08 + spread * 0.63);
        ctx.fill();
      }
      ctx.restore();
    }

    // Seated blocks share projected facets and a picking outline at each camera angle.
    function projectMesh(mesh: Facet[], axes: Axes) {
      const local = (v: Vec) => vec(dot(v, axes.along), dot(v, axes.across), dot(v, axes.normal));
      const right = local(view.right), up = local(view.up), front = local(view.front);
      const light = local(sun), reflection = local(sheen);
      const outline = new Path2D();
      const facets = [];
      for (const face of mesh) {
        const n = face.normal;
        if (dot(n, front) <= 0.0001) continue;
        const path = new Path2D();
        let start = Infinity, end = -Infinity;
        for (let i = 0; i < face.points.length; i++) {
          const x = dot(face.points[i], right) * scale, y = -dot(face.points[i], up) * scale;
          if (i === 0) path.moveTo(x, y);
          else path.lineTo(x, y);
          const alongLight = 0.48 * x + 0.88 * y;
          start = Math.min(start, alongLight);
          end = Math.max(end, alongLight);
        }
        path.closePath();
        outline.addPath(path);
        const specular = clamp(dot(n, reflection)) ** 9;
        facets.push({
          path, start, end, normal: n, bevel: face.bevel, specular,
          light: 0.39 + 0.57 * dot(n, light) + 0.14 * specular,
        });
      }
      return { facets, outline };
    }
    const seated = projectMesh(block, axis), packet = projectMesh(packetBlock, axis);
    const reflectionX = -1.25 + 0.65 * Math.sin(cycle * tau);
    hits = [];
    prisms.sort((a, b) => a.depth - b.depth);
    for (const b of prisms) {
      const center = project(b.p);
      const tile = tiles[b.index];
      let mesh = tile ? seated : packet;
      if (b.axes !== axis) {
        // Resolve the moving bevel once it spans a pixel at this viewport size.
        mesh = projectMesh(b.scale * bevelPixels < 1.1 ? distantBlock : block, b.axes);
      }
      const across = dot(b.p, view.right) + 0.35 * b.p.y - reflectionX;
      const softbox = pulse(across, 1.65);
      const glint = clamp(pulse(across, 0.66) * 0.65 + (tile ? heat[b.index] : 0) + b.signal);
      const tone = b.depth * 0.014 + b.p.y * 0.025 + softbox * 0.14 - (isDark ? 0.09 : 0.018);
      ctx.setTransform(dprX * b.scale, 0, 0, dprY * b.scale, dprX * center.x, dprY * center.y);
      ctx.globalAlpha = b.alpha;
      if (b.alpha >= 0.99) {
        ctx.fillStyle = paint(silver, b.blue, b.gold, 0.48 + tone);
        ctx.fill(mesh.outline);
      }
      for (const face of mesh.facets) {
        const recess = tile ? assembled * (1 - clamp(dot(face.normal, tile.faces))) : 0;
        const blue = b.blue * (1 - recess * 0.4), gold = b.gold * (1 - recess * 0.72);
        const shade = face.light + tone - recess * 0.33;
        if (face.bevel) {
          const rim = (0.06 + face.specular * 0.36 + glint * 0.25) * (1 - recess * 0.7);
          ctx.fillStyle = paint(silver, blue, gold, shade + 0.035, rim);
        } else {
          const finish = ctx.createLinearGradient(
            0.48 * face.start, 0.88 * face.start,
            0.48 * face.end, 0.88 * face.end,
          );
          const shine = face.specular * 0.07 + b.signal * (1 - recess) * 0.2;
          finish.addColorStop(0, paint(silver, blue, gold, shade + 0.085, shine));
          finish.addColorStop(1, paint(silver, blue, gold, shade - 0.065));
          ctx.fillStyle = finish;
        }
        ctx.fill(face.path);
      }
      if (tile && b.alpha > 0.5) hits.push({ index: b.index, center, scale: b.scale, outline: mesh.outline });
    }
    ctx.setTransform(dprX, 0, 0, dprY, 0, 0);
    ctx.globalAlpha = 1;
    return settling;
  }
  return {
    draw,
    pick,
    slotFor,
    scatter: () => {
      opening = scatter();
      heat.fill(0);
    },
  };
}
