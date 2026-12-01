// node src/utils/slider.check.mjs
import assert from "node:assert/strict";
import { edgesOf, nextStop } from "./slider.js";

assert.deepEqual(edgesOf({ scrollLeft: 0, scrollWidth: 900, clientWidth: 900 }), { overflows: false, atStart: true, atEnd: true }, "everything fits");
assert.deepEqual(edgesOf({ scrollLeft: 0.5, scrollWidth: 1800, clientWidth: 900 }), { overflows: true, atStart: true, atEnd: false });
assert.deepEqual(edgesOf({ scrollLeft: 400, scrollWidth: 1800, clientWidth: 900 }), { overflows: true, atStart: false, atEnd: false });
assert.deepEqual(edgesOf({ scrollLeft: 898.6, scrollWidth: 1800, clientWidth: 900 }), { overflows: true, atStart: false, atEnd: true }, "part pixel short of the end");

// Seven cards 280 wide, 20 apart, three in view: two cards a tap.
const seven = [0, 300, 600, 900, 1200, 1500, 1800];
assert.equal(nextStop(seven, 280, 880, 0, 1), 600);
assert.equal(nextStop(seven, 280, 880, 600, 1), 1200);
assert.equal(nextStop(seven, 280, 880, 1200, 1), 1200, "no further than the end");
assert.equal(nextStop(seven, 280, 880, 900, 1), 1200, "one card left: stop flush with it");
assert.equal(nextStop(seven, 280, 880, 1200, -1), 600);
assert.equal(nextStop(seven, 280, 880, 600, -1), 0);
assert.equal(nextStop(seven, 280, 880, 300, -1), 0);
assert.equal(nextStop(seven, 280, 880, 0, -1), 0);
assert.equal(nextStop(seven, 280, 880, 450, 1), 900, "from part-way, on a whole card");

// Two in view: one card a tap.
assert.equal(nextStop(seven, 280, 580, 0, 1), 300);
assert.equal(nextStop(seven, 280, 580, 600, -1), 300);

// A phone: one card and a peek of the next. Each tap moves exactly one card.
const phone = [0, 312, 624];
assert.equal(nextStop(phone, 300, 358, 0, 1), 312);
assert.equal(nextStop(phone, 300, 358, 312, 1), 566);
assert.equal(nextStop(phone, 300, 358, 566, -1), 312);
assert.equal(nextStop(phone, 300, 358, 312, -1), 0);

// Fewer cards than fit, and none at all.
assert.equal(nextStop([0, 300], 280, 880, 0, 1), 0);
assert.equal(nextStop([], 0, 880, 0, 1), 0);

console.log("slider ok");
