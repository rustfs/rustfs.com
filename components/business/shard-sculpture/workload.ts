export const DATA = 4;
export const DRIVES = 6;
export const LABELS = ["D1", "D2", "D3", "D4", "P1", "P2"];

// The first drive's shard index is (CRC32(key) + 1) % 6,
// the zero-based equivalent of RustFS FileInfo::new's placement permutation.
export const objects = [
  { key: "models/weights.bin", firstShard: 2 },
  { key: "training/batch.bin", firstShard: 4 },
  { key: "vectors/index.bin", firstShard: 4 },
  { key: "checkpoints/epoch.bin", firstShard: 2 },
  { key: "models/config.json", firstShard: 5 },
  { key: "training/tokens.bin", firstShard: 5 },
  { key: "logs/events.jsonl", firstShard: 2 },
  { key: "vectors/embeddings.bin", firstShard: 3 },
];

export function slotAt(row: number, drive: number) {
  return (objects[row % objects.length].firstShard + drive) % DRIVES;
}

// One byte per shard keeps the browser demo small. These are the same field
// and evaluation points as the classic systematic RustFS Reed-Solomon codec.
const exp = new Uint8Array(510);
const log = new Uint8Array(256);
for (let i = 0, value = 1; i < 255; i++) {
  exp[i] = exp[i + 255] = value;
  log[value] = i;
  value <<= 1;
  if (value & 0x100) value ^= 0x11d;
}

type Stripe = (number | null)[];
const dataSlots = [0, 1, 2, 3];

// Evaluate the degree-three polynomial through four surviving symbols.
function interpolate(bytes: Stripe, sources: number[], at: number) {
  let result = 0;
  for (const i of sources) {
    let term = bytes[i]!;
    for (const j of sources) {
      if (i === j || !term) continue;
      const numerator = at ^ j;
      const power = log[term] + log[numerator] - log[i ^ j];
      term = numerator ? exp[(power + 255) % 255] : 0;
    }
    result ^= term;
  }
  return result;
}

export function encodeStripe(row: number, revision = 0): Stripe {
  const bytes = dataSlots.map((slot) => (row * 31 + revision * 17 + slot * slot * 13 + slot * 19) & 255);
  return [...bytes, interpolate(bytes, dataSlots, 4), interpolate(bytes, dataSlots, 5)];
}

type Method = "PUT" | "HEAL";
export interface Operation {
  method: Method;
  row: number;
  missing: number;
  sources: number[];
  bytes: Stripe;
}

export function startOperation(method: Method, row: number, stripe: Stripe, missing = 0): Operation {
  const bytes = stripe.slice();
  if (method === "HEAL") bytes[missing] = null;
  const sources = LABELS.map((_, i) => i)
    .filter((i) => bytes[i] !== null)
    .slice(0, DATA);
  return { method, row, bytes, missing, sources };
}

export function finishOperation(op: Operation) {
  if (op.method === "HEAL" && op.bytes[op.missing] === null) {
    op.bytes[op.missing] = interpolate(op.bytes, op.sources, op.missing);
  }
  return op.bytes;
}

export const beats = ["assemble", "write", "encode", "distribute", "loss", "rebuild", "restore"] as const;
export type Beat = (typeof beats)[number];
export const duration: Record<Beat, number> = {
  assemble: 1950,
  write: 1550,
  encode: 2400,
  distribute: 2100,
  loss: 1150,
  rebuild: 2400,
  restore: 1900,
};
// A representative still for each step when motion is paused or reduced.
const still: Record<Beat, number> = {
  assemble: 1,
  write: 0.54,
  encode: 0.56,
  distribute: 0.53,
  loss: 0.85,
  rebuild: 0.55,
  restore: 0.65,
};

export type Story = { beat: Beat; elapsed: number; cycle: number; op: Operation };
export const LANDING = 0.54;
export const returning = (story: Story) =>
  story.beat === "restore" && story.elapsed < duration.restore * LANDING;

export function createStory(cycle = 0): Story {
  const row = cycle % objects.length;
  return {
    beat: cycle ? "write" : "assemble",
    elapsed: 0,
    cycle,
    op: startOperation("PUT", row, encodeStripe(row, cycle)),
  };
}

export function seek(story: Story, beat: Beat, hold = false, slot = (story.cycle + 1) % DRIVES) {
  if (beat === "loss" || beat === "rebuild" || beat === "restore") {
    if (beat === "loss" || story.op.method !== "HEAL") {
      story.op = startOperation("HEAL", story.op.row, finishOperation(story.op), slot);
    }
    if (beat === "restore") finishOperation(story.op);
  } else if (story.op.method === "HEAL") {
    story.op = startOperation("PUT", story.op.row, finishOperation(story.op));
  }
  story.beat = beat;
  story.elapsed = hold ? still[beat] * duration[beat] : 0;
}

export function nextBeat(story: Story, hold = false) {
  if (story.beat === "restore") {
    Object.assign(story, createStory(story.cycle + 1));
    if (hold) seek(story, "write", true);
  } else {
    seek(story, beats[beats.indexOf(story.beat) + 1], hold);
  }
}

export function advance(story: Story, ms: number) {
  story.elapsed += ms;
  while (story.elapsed >= duration[story.beat]) {
    const remaining = story.elapsed - duration[story.beat];
    nextBeat(story);
    story.elapsed += remaining;
  }
}

export function describe(story: Story) {
  const { beat, op } = story;
  switch (beat) {
    case "assemble":
      return "Assembling six drives";
    case "write":
      return `Writing ${objects[op.row].key}`;
    case "encode":
      return "Encoding four data shards and two parity shards";
    case "distribute":
      return "Writing six shards to separate drives";
    case "loss":
      return `${LABELS[op.missing]} missing`;
    case "rebuild":
      return `Rebuilding ${LABELS[op.missing]} from ${op.sources.map((i) => LABELS[i]).join(", ")}`;
    case "restore":
      return returning(story)
        ? `Returning ${LABELS[op.missing]} to its drive`
        : `${LABELS[op.missing]} restored`;
  }
}
