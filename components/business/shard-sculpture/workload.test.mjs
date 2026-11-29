import assert from "node:assert/strict";
import test from "node:test";
import {
  DATA,
  DRIVES,
  advance,
  beats,
  createStory,
  duration,
  encodeStripe,
  finishOperation,
  nextBeat,
  objects,
  seek,
  slotAt,
  startOperation,
} from "./workload.ts";

test("an unattended object is encoded, distributed, lost and recovered before the next write", () => {
  const story = createStory();
  for (let cycle = 0; cycle < DRIVES + 1; cycle++) {
    const expected = encodeStripe(story.op.row, cycle);
    for (const beat of cycle ? beats.slice(1) : beats) {
      assert.equal(story.beat, beat);
      assert.equal(story.cycle, cycle);
      if (beat === "loss" || beat === "rebuild") {
        assert.equal(story.op.bytes[story.op.missing], null);
        assert.ok(!story.op.sources.includes(story.op.missing));
      } else {
        assert.deepEqual(story.op.bytes, expected);
      }
      advance(story, duration[beat] - 1);
      assert.equal(story.beat, beat);
      advance(story, 1);
    }
  }
});

test("stage selection and reduced-motion stepping recover the selected byte across interruptions", () => {
  const story = createStory();
  const expected = story.op.bytes.slice();
  for (let slot = 0; slot < DRIVES; slot++) {
    seek(story, "loss", true, slot);
    assert.equal(story.op.bytes[slot], null);
    assert.equal(story.op.bytes.filter((b) => b === null).length, 1);
  }
  nextBeat(story, true);
  assert.equal(story.beat, "rebuild");
  assert.ok(story.elapsed > 0);
  nextBeat(story, true);
  assert.equal(story.beat, "restore");
  assert.deepEqual(story.op.bytes, expected);
  seek(story, "loss", false, 0);
  seek(story, "encode", true);
  assert.deepEqual(story.op.bytes, expected);
  assert.equal(story.op.method, "PUT");
});

test("advancing over phase boundaries preserves time and does not replay the entrance", () => {
  const story = createStory();
  advance(story, Object.values(duration).reduce((sum, n) => sum + n, 0) + 123);
  assert.equal(story.beat, "write");
  assert.equal(story.elapsed, 123);
  assert.equal(story.cycle, 1);
});

test("the 4+2 sample stripes match rustfs-erasure-codec 9.1.0", () => {
  assert.deepEqual(encodeStripe(0), [0, 32, 90, 174, 106, 136]);
  assert.deepEqual(encodeStripe(58), [6, 38, 96, 180, 94, 124]);
  assert.deepEqual(encodeStripe(31, 27), [140, 172, 230, 58, 92, 78]);
});

test("every missing byte is reconstructed from four other drives in its stripe", () => {
  for (let row = 0; row < objects.length; row++) {
    const stripe = encodeStripe(row, row);
    const slots = Array.from({ length: DRIVES }, (_, drive) => slotAt(row, drive));
    assert.equal(new Set(slots).size, DRIVES);
    for (const missing of slots) {
      const op = startOperation("HEAL", row, stripe, missing);
      assert.equal(op.bytes[missing], null);
      assert.equal(new Set(op.sources).size, DATA);
      assert.ok(!op.sources.includes(missing));
      assert.deepEqual(finishOperation(op), stripe);
    }
  }
});
