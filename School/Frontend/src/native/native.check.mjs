// Run: npx vite-node src/native/native.check.mjs
import assert from "node:assert/strict";
import { closeTopLayer, isApp } from "./index.js";

let closed = 0, escaped = 0;
globalThis.KeyboardEvent = class { constructor(type, init) { Object.assign(this, { type }, init); } };
const dialog = { querySelector: () => ({ click: () => (closed += 1) }) };
const menu = { querySelector: () => null, dispatchEvent: (e) => (escaped += e.key === "Escape" ? 1 : 0) };
assert.equal(isApp, false, "the web is not the app");
assert.equal(closeTopLayer({ querySelectorAll: () => [] }), false, "nothing open: let back navigate");
assert.equal(closeTopLayer({ querySelectorAll: () => [menu, dialog] }), true);
assert.deepEqual([closed, escaped], [1, 0], "the last layer closes first");
closeTopLayer({ querySelectorAll: () => [menu] });
assert.equal(escaped, 1, "a layer without a close button gets Escape");
const { toHex } = await import("./index.js");
assert.equal(toHex(" 11 17 32 "), "#0b1120");
assert.equal(toHex(""), "", "an unset colour is not sent to the phone");
console.log("native checks passed");

const { milestoneToShow } = await import("../utils/streak.js");
assert.equal(milestoneToShow(2, 0), 0);
assert.equal(milestoneToShow(8, 0), 7, "the highest milestone reached");
assert.equal(milestoneToShow(8, 7), 0, "shown once");
assert.equal(milestoneToShow(14, 7), 14);
console.log("milestone checks passed");
