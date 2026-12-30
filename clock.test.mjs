// Run with: node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { arrange, besideFace, cityOf, hoursApart, inLines, inWords, scaled, timeIn, wordsIn } from "./views.js";

const at = (h, m) => inWords(new Date(Date.UTC(2026, 11, 24, h, m))).join(" ");

test("the time in words", () => {
  assert.equal(at(10, 8), "It's ten past ten");
  assert.equal(at(23, 34), "It's twenty-five to twelve");
  assert.equal(at(15, 30), "It's half past three");
  assert.equal(at(9, 45), "It's quarter to ten");
  assert.equal(at(7, 2), "It's seven o'clock");
  assert.equal(at(6, 58), "It's seven o'clock");
  assert.equal(at(23, 59), "It's midnight");
  assert.equal(at(11, 58), "It's noon");
  assert.equal(at(12, 35), "It's twenty-five to one");
});

test("the time in other places, also across midnight and clock changes", () => {
  const there = (zone, iso) => timeIn(zone, new Date(iso)).toISOString().slice(0, 16);
  assert.equal(there("Asia/Kolkata", "2026-12-24T23:54:00Z"), "2026-12-25T05:24");
  assert.equal(there("Asia/Kathmandu", "2026-12-24T18:15:00Z"), "2026-12-25T00:00");
  assert.equal(there("Pacific/Honolulu", "2027-01-01T05:00:00Z"), "2026-12-31T19:00");
  // New York skips from 2:00 to 3:00 on March 14, 2027, and Delhi doesn't.
  assert.equal(there("America/New_York", "2027-03-14T06:59:00Z"), "2027-03-14T01:59");
  assert.equal(there("America/New_York", "2027-03-14T07:00:00Z"), "2027-03-14T03:00");
  assert.equal(there("Asia/Kolkata", "2027-03-13T21:00:00Z"), "2027-03-14T02:30");
});

test("without a time zone it's the screen's own", () => {
  const now = new Date(2027, 4, 14, 10, 8, 24);
  assert.equal(timeIn("", now).toISOString(), "2027-05-14T10:08:24.000Z");
});

test("a place is called by its city", () => {
  assert.equal(cityOf("Asia/Ho_Chi_Minh"), "Ho Chi Minh");
  assert.equal(cityOf("America/Argentina/Buenos_Aires"), "Buenos Aires");
});

// About what "10:08 AM" and "Friday, May 14" measure, in em.
const line = { className: "line", w: 3.4, h: 1 };
const pile = { className: "pile", w: 1.25, h: 2.3, worth: 0.74 };
const two = { className: "two", w: 4.2, h: 2.5 };
const best = (w, h, options = {}) => arrange([{ alone: 0.42, ...line, ...options }, { alone: 0.42, ...pile, ...options }], [two], w, h);

test("the date goes where there's room for it", () => {
  assert.equal(best(10, 2.2).side, "right");
  assert.equal(best(5, 3).side, "below");
  assert.equal(best(3.3, 0.7, { alone: 0.9 }).side, "");
});

test("in a tall, narrow tile the minutes go under the hours", () => {
  assert.equal(best(2.5, 5).big.className, "pile");
  assert.equal(best(5, 5).big.className, "line");
});

test("what's arranged always fits", () => {
  for (let w = 1; w <= 12; w++) for (let h = 0.5; h <= 8; h += 0.5) {
    const { big, small, part = 0, size, side, gap } = best(w, h);
    const [bw, bh, sw, sh] = [big.w, big.h, (small?.w ?? 0) * part, (small?.h ?? 0) * part];
    const [wide, high] = side === "right" ? [bw + gap + sw, Math.max(bh, sh)] : side === "below" ? [Math.max(bw, sw), bh + gap + sh] : [bw, bh];
    assert.ok(size > 0 && wide * size <= w + 1e-9 && high * size <= h + 1e-9, `${w} by ${h}`);
  }
});

test("a date too small to read is left out, and one that can't go to the right goes below", () => {
  assert.equal(arrange([line], [two], 3, 1, 0.5).side, "");
  assert.equal(arrange([{ ...line, alone: 0 }], [{ ...two, right: false }], 12, 1).side, "below");
  assert.equal(arrange([{ ...line, joins: false }], [two], 5, 3).side, "");
});

test("words share lines for the largest letters, and twenty-five is only broken up in a narrow tile", () => {
  const lines = (text, w, h) => {
    const words = wordsIn(text);
    const { lines } = inLines(words, words.map((t) => t.length * 0.55), words.length - 1, w, h);
    const left = [...words];
    return lines.map((n) => left.splice(0, n).join(" ").replaceAll("- ", "-"));
  };
  assert.deepEqual(lines("It's ten past ten", 10, 1.5), ["It's ten past ten"]);
  assert.deepEqual(lines("It's ten past ten", 10, 3), ["It's ten past", "ten"]);
  assert.deepEqual(lines("It's ten past ten", 1.5, 5), ["It's", "ten", "past", "ten"]);
  assert.deepEqual(lines("It's twenty-five to twelve", 10, 3), ["It's twenty-five", "to twelve"]);
  assert.deepEqual(lines("It's twenty-five to twelve", 2.5, 5), ["It's", "twenty-", "five to", "twelve"]);
});

test("the hours on the day bar don't run into each other", () => {
  const labels = [50, 50, 50, 60, 50, 50, 50]; // 3 AM to 9 PM, in pixels
  assert.equal(hoursApart(labels, 900), 3);
  assert.equal(hoursApart(labels, 320), 6);
  assert.equal(hoursApart(labels, 200), 12);
  assert.equal(hoursApart(labels, 100), 24);
});

test("a face has the date next to it only when a tile is clearly wider or taller", () => {
  assert.equal(besideFace(360, 360, 90), "");
  assert.equal(besideFace(360, 320, 90), "");
  assert.equal(besideFace(720, 360, 90), "right");
  assert.equal(besideFace(180, 360, 90), "below");
  assert.equal(besideFace(810, 720, 90), "", "a cell next to a large face is too little");
});

const EVERY = [0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6];

test("smaller letters are exactly that much smaller, and larger ones never go the other way", () => {
  const times = [{ alone: 0.42, ...line }, { alone: 0.42, ...pile }], dates = [{ ...two, tall: 1.3 }];
  for (let w = 1; w <= 12; w++) for (let h = 0.5; h <= 8; h += 0.5) {
    const usual = arrange(times, dates, w, h, 0.28), at = EVERY.map((scale) => scaled(usual, times, dates, w, h, scale, 0.28));
    assert.equal(at[4], usual, "nothing changes at 100 percent");
    at.forEach(({ big, small, size, part = 0, side, gap }, i) => {
      if (EVERY[i] < 1) assert.ok(Math.abs(size - usual.size * EVERY[i]) < 1e-3, `${w} by ${h} at ${EVERY[i]}`);
      if (i) assert.ok(size >= at[i - 1].size - 0.01, `${w} by ${h}: ${EVERY[i]} is smaller than the step before`);
      if (usual.small && small) assert.ok(Math.abs(part - usual.part) < 1e-9, "the date follows the time");
      const wide = side === "right" ? big.w + 0.45 + small.w * part : Math.max(big.w, (small?.w ?? 0) * part);
      const high = side === "below" ? big.h + gap + small.h * part : Math.max(big.h, (small?.h ?? 0) * part);
      assert.ok(wide * size <= w * 1.07 + 1e-3 && high * size <= h * 1.07 + 1e-3, `${w} by ${h} at ${EVERY[i]} fits`);
    });
  }
});

test("smaller letters make room for the date, and larger ones take its place", () => {
  const at = (w, h, scale) => { const room = [[{ alone: 0.52, ...line }], [{ ...two, tall: 1.3 }], w, h]; return scaled(arrange(...room, 0.28), ...room, scale, 0.28).side; };
  assert.deepEqual([at(3.4, 1.4, 0.6), at(3.4, 1.4, 1)], ["below", ""]);
  assert.deepEqual([at(3.4, 1.6, 0.6), at(3.4, 1.6, 1), at(3.4, 1.6, 1.6)], ["below", "below", ""]);
});

test("the words get smaller on the same lines, and larger on any", () => {
  const text = wordsIn("It's twenty-five to twelve"), widths = text.map((t) => t.length * 0.55), at = (w, h, scale) => inLines(text, widths, text.length - 1, w, h, scale);
  for (const [w, h] of [[10, 3], [2.5, 5], [5, 2], [12, 1]]) {
    const usual = at(w, h, 1), all = EVERY.map((s) => at(w, h, s));
    assert.deepEqual(all[0].lines, usual.lines);
    all.forEach((x, i) => { if (EVERY[i] < 1) assert.ok(Math.abs(x.size - usual.size * EVERY[i]) < 1e-9); if (i) assert.ok(x.size >= all[i - 1].size - 0.001); });
  }
});
