// node src/utils/liquid.check.mjs
import assert from "node:assert/strict";
import { flowFrames } from "./liquid.js";

const num = (frame, side) => parseFloat(frame[side]);

// Moving right: starts where it was, stretches past either end width, finishes exactly on the target.
const right = flowFrames([0, 0, 50, 30], [200, 0, 60, 30]);
assert.deepEqual([num(right[0], "left"), num(right[0], "width")], [0, 50]);
assert.deepEqual([num(right.at(-1), "left"), num(right.at(-1), "width")], [200, 60]);
assert.ok(num(right[1], "width") > 150, "stretched mid-flight");
assert.ok(num(right[1], "height") < 30, "thinner while stretched");

// Moving up a vertical list: the top edge leads.
const up = flowFrames([0, 200, 180, 40], [0, 0, 180, 40]);
assert.ok(num(up[1], "top") < 100 && num(up[1], "height") > 100);
// A long jump stays a pill, not a stripe down the whole list.
const far = flowFrames([0, 0, 180, 40], [0, 900, 180, 40]);
assert.ok(num(far[1], "height") <= 140 && num(far[1], "top") > 600);

for (const frame of [...right, ...up, ...far]) assert.ok(num(frame, "width") > 0 && num(frame, "height") > 0);

console.log("liquid ok");
