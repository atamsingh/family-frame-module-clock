// Clock: the time and date, five ways. Everything runs in the browser, so without settings it follows the screen's own
// time zone, language and 12 or 24 hour style (except "words", which is in English).
//
// Each tile has its own settings, listed in module.json. They arrive in frame.settings with the defaults filled in, and
// the view is mounted again when one changes, so there's nothing to listen for.
//
// Colours and fonts all come from the frame's theme, through CSS variables:
//   --ink           the time, the hands
//   --accent        what to notice: the day, AM/PM, the second hand, the hour in words
//   --dim, --line   small marks and the empty part of the bar
//   --on-accent     text on top of --accent
//   --font-display  digits and headings       (--font reaches everything else by itself)
//   --radius        corners of the calendar page

/** Between words, in em. */
const GAP = 0.28;

const css = `
  .clock { height: 100%; display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); }
  .clock.named { grid-template: auto minmax(0, 1fr) / minmax(0, 1fr); }
  .clock.named.low { grid-template: minmax(0, 1fr) / fit-content(45%) minmax(0, 1fr); align-items: center; }
  .clock > .area { min-width: 0; min-height: 0; height: 100%; }
  .name { min-width: 0; padding: .55em .5em .2em; display: flex; justify-content: center; line-height: 1.1; font-weight: 600; white-space: nowrap; }
  .name span:first-child { overflow: hidden; text-overflow: ellipsis; }
  .name span:last-child { flex: none; }
  .low .name { padding: 0 .4em 0 .7em; }

  .box { width: 100%; height: 100%; min-width: 0; min-height: 0; display: grid; place-items: center; overflow: hidden; }
  .fit { width: max-content; line-height: 1; white-space: nowrap; }
  .show { font-family: var(--font-display); font-weight: 700; }
  .accent { color: var(--accent); }
  [hidden] { display: none !important; }

  .digital { display: flex; align-items: center; }
  .digital.below { flex-direction: column; }
  .time { width: max-content; font-variant-numeric: tabular-nums; display: grid; align-items: baseline; }
  .time.line { grid-auto-flow: column; }
  .time .half { font-size: .34em; padding-left: .25em; color: var(--accent); }
  .time.pile { justify-items: center; line-height: .86; }
  .time.pile .between { display: none; }
  .time.pile .half { padding: .3em 0 0; line-height: 1; }

  .when { width: max-content; display: grid; gap: .25em; justify-items: center; }
  .right > .when.two { justify-items: end; }
  .when .short, .when .number, .when .month { display: none; }
  .when.two .long { font-size: 1.3em; }
  .when.line { grid-auto-flow: column; align-items: baseline; gap: .4em; }
  .when.three { gap: .1em; }
  .when.three .short, .when.three .number, .when.three .month { display: block; }
  .when.three .long, .when.three .date { display: none; }

  svg { display: block; width: 100%; height: 100%; }
  .pair { width: 100%; height: 100%; display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); }
  .pair > :last-child { display: none; }
  .pair.right { grid-template-columns: auto minmax(0, 1fr); }
  .pair.right > :first-child { width: auto; aspect-ratio: 1; }
  .pair.below { grid-template-rows: auto minmax(0, 1fr); }
  .pair.below > :first-child { height: auto; aspect-ratio: 1; }
  .pair.right > :last-child, .pair.below > :last-child { display: grid; }

  .words { display: grid; }
  .words > div { display: flex; }
  .words span:not(.glued) + span { margin-left: ${GAP}em; }

  .sheet { width: 100%; height: 100%; container-type: size; }
  .leaf { width: 100%; height: 100%; display: grid; grid-template: min(26%, 50cqw) minmax(0, 1fr) / minmax(0, 1fr); }
  @container (min-aspect-ratio: 2) { .leaf { grid-template: minmax(0, 1fr) / 42% minmax(0, 1fr); } }
  .leaf .top { background: var(--accent); color: var(--on-accent); }

  .day { width: 100%; height: 100%; padding: 0 5%; font-size: calc(1em / var(--text-scale, 1)); display: grid; grid-template-columns: minmax(0, 1fr); align-content: center; }
  .day.tall { grid-template-rows: minmax(0, 1fr) auto auto; padding-bottom: .5em; }
  .day.tall .track { margin-top: .4em; }
  .track { position: relative; height: 1em; border-radius: 1em; background: var(--line); }
  .gone { position: absolute; inset: 0 auto 0 0; min-width: 1em; border-radius: 1em; background: var(--accent); }
  .now { position: absolute; top: 50%; width: .5em; height: 1.7em; margin-left: -.25em; border-radius: .3em; background: var(--ink); transform: translateY(-50%); }
  .hours { position: relative; height: 1.2em; margin-top: .55em; color: var(--dim); }
  .hours span { position: absolute; transform: translateX(-50%); line-height: 1.2; white-space: nowrap; }

  .page { width: 100%; height: 100%; display: grid; padding: 4%; gap: 3%; }
  .page.tall { grid-template: 5fr 4fr 1fr / 1fr; }
  .page.flat { grid-template: 5fr 1fr / 1fr 1fr; }
  .page.flat > :last-child { grid-column: 1 / -1; }
  .page > div { min-width: 0; min-height: 0; }
`;

const make = (tag, className = "", text = "") => Object.assign(document.createElement(tag), { className, textContent: text });
const put = (parent, ...children) => (parent.append(...children), parent);

/**
 * Calls `fit(w, h)` when the room, the text or the font is different from last time. Measuring is the only way to fit text
 * that works in every theme, since each one brings its own font.
 */
function onChange(box, inner, fit) {
  let last = "";
  return (text = inner.textContent) => {
    const { clientWidth: w, clientHeight: h } = box;
    const looks = [text, w, h, getComputedStyle(inner).fontFamily, getComputedStyle(inner.querySelector(".show") ?? inner).fontFamily, document.fonts.status].join("|");
    if (looks === last || !w || !h) return;
    last = looks;
    fit(w, h);
  };
}

/** One form of a text: how wide and tall it is, in its own letters (em), with these classes and this text. */
function measure(el, className, text = null) {
  el.className = className;
  if (text !== null) el.textContent = text;
  el.style.fontSize = "100px";
  return { className, text, w: el.offsetWidth / 100, h: el.offsetHeight / 100 };
}

/** How large the small text can be, next to the big one. */
const SMALLER = [0.2, 0.24, 0.28, 0.33, 0.39, 0.46, 0.54, 0.64, 0.75];

/**
 * The best way to put a big text and a small one in a room: which form of each, the small one to the right, below or left
 * out, and how large. Forms are what `measure` gives, with how much they're worth: the largest letters win, but a form
 * worth 0.8 only when it's a quarter larger. `alone` is what a big text is worth without the small one, which is never
 * smaller than `least`. A big one with `joins: false` is always alone, and a small one with `right: false` only goes below.
 * `parts` limits how large the small one can be.
 */
export function arrange(bigs, smalls, w, h, least = 0) {
  let best = { score: 0 };
  const consider = (score, found) => { if (score > best.score && !(found.size * found.part < least)) best = { score, ...found }; };
  for (const big of bigs) {
    const { worth = 1, alone = 1 } = big;
    const size = Math.min(w / big.w, h / big.h);
    consider(size * worth * alone, { big, size, side: "" });
    if (big.joins !== false) for (const small of smalls) for (const part of small.parts ?? SMALLER) {
      const value = worth * (small.worth ?? 1) * part ** 0.25;
      const below = Math.min(w / Math.max(big.w, small.w * part), h / (big.h + 0.16 + small.h * part));
      consider(below * value, { big, small, size: below, part, side: "below", gap: 0.16 });
      const wide = big.w + 0.45 + small.w * part;
      const right = Math.min(w / wide, h / Math.max(big.h, small.h * part));
      // What's left over goes between them, up to a point. In one row the small text has to look smaller.
      if (small.right !== false && part < 0.6) consider(right * value, { big, small, size: right, part, side: "right", gap: 0.45 + Math.min(1, (w / right - wide) / 3) });
    }
  }
  return best;
}

/** How much more room larger letters may take: they can come closer to the sides. */
const CLOSER = 1.07;
/** How large the small text is next to the big one, where it's only there because the letters are smaller. */
const JOINED = 0.5;

/**
 * What `arrange` found, for someone who wants the letters at `scale`: this is where that's decided. `usual` is what it found for
 * these forms and this room, and stays as it is at 1. Smaller is exactly that much smaller, with a longer form, or with the small
 * text too, when there's room for it now. Larger goes as far as it fits: a shorter form or no small text comes before smaller letters.
 * A form with letters of its own size says so in `tall`.
 */
export function scaled(usual, bigs, smalls, w, h, scale, least = 0) {
  if (scale === 1 || !usual.big) return usual;
  const tall = (form) => form.tall ?? 1, want = usual.size * tall(usual.big) * scale, more = scale > 1 ? CLOSER : 1;
  const ratio = usual.small ? (usual.part * tall(usual.small)) / tall(usual.big) : JOINED;
  const joins = usual.small || (scale < 1 && usual.big.joins !== false);
  let best = { letters: 0, score: 0 }, together = 0;
  const consider = (score, room, found) => {
    const size = Math.min(room * more, want / tall(found.big)), letters = size * tall(found.big);
    // The small text isn't given up for letters that are hardly larger.
    if (found.small) together = Math.max(together, room * tall(found.big)); else if (room * tall(found.big) < together * 1.15) return;
    const gain = letters / want - best.letters / want;
    if (gain > 1e-6 || (gain > -1e-6 && score > best.score)) best = { ...found, letters, score, size };
  };
  if (joins) for (const big of bigs.filter((b) => b.joins !== false)) {
    const { worth = 1 } = big;
    for (const small of smalls) {
      const part = (ratio * tall(big)) / tall(small), value = 10 * worth * (small.worth ?? 1);
      if (!usual.small && usual.size * part < least) continue;
      const below = Math.min(w / Math.max(big.w, small.w * part), h / (big.h + 0.16 + small.h * part));
      consider(value * (usual.side === "below" ? 1.01 : 1), below, { big, small, part, side: "below", gap: 0.16 });
      const right = Math.min(w / (big.w + 0.45 + small.w * part), h / Math.max(big.h, small.h * part));
      if (small.right !== false && part < 0.6) consider(value, right, { big, small, part, side: "right", gap: usual.side === "right" ? usual.gap : 0.45 });
    }
  }
  for (const big of bigs) if (big.alone !== 0) consider(big.worth ?? 1, Math.min(w / big.w, h / big.h), { big, side: "" });
  return best;
}

/** Gives an element the form it was measured with, in letters of `size` pixels. */
function wear(el, form, size) {
  el.className = form.className;
  if (form.text !== null) el.textContent = form.text;
  el.style.fontSize = `${size}px`;
}

/** Puts what `arrange` found on the elements. */
function place(inner, big, small, found) {
  wear(big, found.big, found.size);
  small.hidden = !found.small;
  if (!found.small) return;
  inner.classList.toggle("below", found.side === "below");
  inner.classList.toggle("right", found.side === "right");
  inner.style.gap = `${found.gap * found.size}px`;
  wear(small, found.small, found.part * found.size);
}

/**
 * What a clock on the wall reads in a time zone ("" is the screen's own), as a Date whose UTC fields hold it. Reading
 * those, and never the local ones, keeps it right when either place changes its clocks.
 */
export function timeIn(zone, now) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone || undefined, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",
  }).formatToParts(now);
  const p = Object.fromEntries(parts.map(({ type, value }) => [type, Number(value)]));
  return new Date(Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second));
}

const formatter = (options) => new Intl.DateTimeFormat([], { timeZone: "UTC", ...options });
const say = (time, options) => formatter(options).format(time);
const cycle = (hours) => (hours === "12" ? { hourCycle: "h12" } : hours === "24" ? { hourCycle: "h23" } : {});

/** "America/Argentina/Buenos_Aires" is Buenos Aires. */
export const cityOf = (zone) => zone.split("/").at(-1).replaceAll("_", " ");

/** The weekday and the date, in one line, in two, or in three short ones. */
function whenText() {
  const el = make("div", "when two");
  const [long, short, date, number, month] = ["long show accent", "short show accent", "date", "number show", "month"].map((c) => make("span", c));
  put(el, long, short, date, number, month);
  const forms = () => [{ ...measure(el, "when two"), tall: 1.3 }, { ...measure(el, "when line"), worth: 0.88 }, { ...measure(el, "when three"), worth: 0.72 }];
  const write = (now) => {
    long.textContent = say(now, { weekday: "long" });
    short.textContent = say(now, { weekday: "short" });
    date.textContent = say(now, { month: "long", day: "numeric" });
    number.textContent = now.getUTCDate();
    month.textContent = say(now, { month: "short" });
  };
  return { el, forms, write };
}

function digital(el, { rows, cell, settings, dateParts, text: scale = 1 }) {
  const box = make("div", "box");
  const inner = make("div", "digital fit");
  const time = make("div", "time show");
  const [hour, between, minute, half] = ["hour", "between", "minute", "half"].map((c) => make("span", c));
  const when = whenText();
  put(el, put(box, put(inner, put(time, hour, between, minute, half), when.el)));
  let dated = false;
  const fit = onChange(box, inner, (w, h) => {
    when.el.hidden = false;
    // In a tall, narrow tile the minutes go under the hours, and AM or PM under those.
    const times = [measure(time, "time show line"), { ...measure(time, "time show pile"), worth: 0.74 }];
    // In one or two rows, large digits matter more than the date.
    const alone = rows > 2 ? 0.42 : 0.52;
    const room = [times.map((t) => ({ ...t, alone })), settings.date ? when.forms().map((f) => ({ ...f, parts: dateParts })) : [], w * 0.88, h * 0.8];
    const found = scaled(arrange(...room, cell * 0.28), ...room, scale, cell * 0.28);
    place(inner, time, when.el, found);
    dated = Boolean(found.small);
  });
  return (now) => {
    const parts = formatter({ hour: "numeric", minute: "2-digit", ...cycle(settings.hours) }).formatToParts(now);
    const part = (type) => parts.find((p) => p.type === type)?.value ?? "";
    // Measured with zeros, so that it doesn't change size every minute in a font whose digits aren't equally wide.
    const write = (text) => { hour.textContent = text(part("hour")); minute.textContent = text(part("minute")); };
    between.textContent = parts[parts.findIndex((p) => p.type === "minute") - 1].value;
    half.textContent = part("dayPeriod");
    when.write(now);
    write((t) => t.replace(/\p{Nd}/gu, "0"));
    fit();
    write((t) => t);
    return dated;
  };
}

/** Where there's room for the date next to a round face: "right", "below" or, with less than a cell left over, nowhere. */
export function besideFace(w, h, cell) {
  const [side, over] = [Math.min(w, h), Math.abs(w - h)];
  return over < Math.max(cell * 0.9, side * 0.24) ? "" : w > h ? "right" : "below";
}

function face(el, { cols, rows, cell, settings, only, text: scale = 1 }) {
  // Small faces keep only the quarter marks, so they still read from across the room.
  const small = Math.min(cols, rows) <= 3;
  const marks = Array.from({ length: 12 }, (_, i) => {
    const quarter = i % 3 === 0;
    if (small && !quarter) return "";
    return `<line x1="50" y1="${quarter ? 7 : 8}" x2="50" y2="${quarter ? 16 : 12}" stroke="var(${quarter ? "--ink" : "--dim"})" stroke-width="${small ? 5 : quarter ? 2.8 : 1.5}" transform="rotate(${i * 30} 50 50)"/>`;
  }).join("");
  const hand = (name, from, to, width, color) =>
    `<line data-hand="${name}" x1="50" y1="${from}" x2="50" y2="${to}" stroke="var(${color})" stroke-width="${width}"/>`;
  const box = make("div", "box");
  // Larger: without the room around the marks, which is all there is.
  const edge = Math.min(3.5, Math.max(0, 50 - 50 / scale));
  box.innerHTML = `<svg viewBox="${edge} ${edge} ${100 - 2 * edge} ${100 - 2 * edge}" role="img" stroke-linecap="round">${marks}
    ${hand("hour", 50, 29, small ? 8 : 5.2, "--ink")}${hand("minute", 50, 17, small ? 6 : 3.6, "--ink")}
    ${small || !settings.seconds ? "" : hand("second", 59, 14, 1.3, "--accent")}<circle cx="50" cy="50" r="${small ? 5.5 : 3.4}" fill="var(--accent)"/></svg>`;
  const pair = make("div", "pair");
  if (scale < 1) pair.style.scale = scale; // all of it, in the middle
  const rest = make("div", "box");
  const inner = make("div", "fit");
  const when = whenText();
  put(el, put(pair, box, put(rest, put(inner, when.el))));
  const svg = box.firstElementChild;
  const turn = (name, degrees) => svg.querySelector(`[data-hand=${name}]`)?.setAttribute("transform", `rotate(${degrees} 50 50)`);
  const fit = onChange(rest, inner, (w, h) => {
    const room = [when.forms(), [], w * 0.84, h * 0.8], { big, size } = scaled(arrange(...room), ...room, Math.max(scale, 1));
    wear(when.el, big, size);
  });
  return (now) => {
    const [h, m, s] = [now.getUTCHours(), now.getUTCMinutes(), now.getUTCSeconds()];
    turn("hour", h * 30 + m / 2);
    turn("minute", m * 6 + s / 10);
    turn("second", s * 6);
    svg.setAttribute("aria-label", say(now, { hour: "numeric", minute: "2-digit" }));
    const side = only ? "" : besideFace(pair.clientWidth, pair.clientHeight, cell);
    pair.className = `pair ${side}`;
    when.write(now);
    if (side) fit();
    return Boolean(side);
  };
}

const HOURS = ["twelve", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven"];
const PAST = ["", "five", "ten", "quarter", "twenty", "twenty-five", "half"];

/** To the nearest five minutes, as two lines: what comes before the hour, and the hour itself. */
export function inWords(now) {
  const near = new Date(now);
  near.setUTCMinutes(Math.round(now.getUTCMinutes() / 5) * 5, 0, 0);
  const step = near.getUTCMinutes() / 5;
  const hour = near.getUTCHours();
  if (step === 0) return hour === 0 ? ["It's", "midnight"] : hour === 12 ? ["It's", "noon"] : ["It's", `${HOURS[hour % 12]} o'clock`];
  return step <= 6 ? [`It's ${PAST[step]} past`, HOURS[hour % 12]] : [`It's ${PAST[12 - step]} to`, HOURS[(hour + 1) % 12]];
}

/** The words of a sentence. "twenty-five" is two, because it can go on two lines. */
export const wordsIn = (text) => text.replaceAll("-", "- ").split(" ");

/**
 * Which words go on a line together, for the largest letters in a room. `widths` are the words' own, in em. Gives the size
 * and the number of words on each line. The hour, which starts at word `hour`, has a line of its own unless another way is
 * clearly larger, and the same goes for keeping "twenty-five" whole. Larger letters than usual, at a `scale` above 1, may come closer
 * to the sides, and get any lines that make them larger.
 */
export function inLines(words, widths, hour, w, h, scale = 1) {
  const ways = [];
  for (let breaks = 0; breaks < 2 ** (words.length - 1); breaks++) {
    const lines = [];
    let worth = breaks === 1 << (hour - 1) ? 1.15 : 1;
    words.forEach((_, i) => {
      const glued = i > 0 && words[i - 1].endsWith("-");
      if (i > 0 && !(breaks & (1 << (i - 1)))) {
        lines.at(-1).w += (glued ? 0 : GAP) + widths[i];
        lines.at(-1).count += 1;
        return;
      }
      if (glued) worth *= 0.8;
      lines.push({ w: widths[i], count: 1 });
    });
    const size = Math.min(w / Math.max(...lines.map((l) => l.w)), h / (lines.length * 1.12));
    ways.push({ worth, size, lines: lines.map((l) => l.count) });
  }
  const best = (score) => ways.reduce((a, b) => (score(b) > score(a) ? b : a)), usual = best((x) => x.size * x.worth);
  if (scale <= 1) return { ...usual, size: usual.size * scale };
  const reach = (x) => Math.min(x.size * CLOSER, usual.size * scale), way = best((x) => reach(x) + x.worth / 1000);
  return { ...way, size: reach(way) };
}

function words(el, { text: scale = 1 }) {
  const box = make("div", "box");
  const inner = make("div", "fit show words");
  put(el, put(box, inner));
  let text = "";
  let spans = [];
  let hour = 1;
  const fit = onChange(box, inner, (w, h) => {
    inner.style.fontSize = "100px";
    const { size, lines } = inLines(spans.map((s) => s.textContent), spans.map((s) => s.offsetWidth / 100), hour, w * 0.88, h * 0.86, scale);
    const left = [...spans];
    inner.replaceChildren(...lines.map((n) => put(make("div"), ...left.splice(0, n))));
    inner.style.fontSize = `${size}px`;
  });
  return (now) => {
    const [lead, last] = inWords(now).map(wordsIn);
    if (text !== (text = [...lead, ...last].join(" "))) {
      hour = lead.length;
      spans = [...lead, ...last].map((t, i) => make("span", `${i < hour ? "" : "accent"}${t.endsWith("-") ? " glued" : ""}`, t));
      inner.replaceChildren(put(make("div"), ...spans));
    }
    fit(text);
  };
}

function date(el, { text: scale = 1 }) {
  const leaf = make("div", "leaf");
  const [top, rest] = [make("div", "box top"), make("div", "box")];
  const weekday = make("div");
  const inner = make("div", "digital fit");
  const [number, month] = [make("div"), make("div")];
  put(el, put(make("div", "sheet"), put(leaf, put(top, weekday), put(rest, put(inner, number, month)))));
  let time;
  // Short names, like Wed and Sep, only when they're a lot larger.
  const fitTop = onChange(top, weekday, (w, h) => {
    const [long, short] = ["long", "short"].map((weekday) => say(time, { weekday }));
    const room = [[measure(weekday, "fit show", long), { ...measure(weekday, "fit show", short), worth: 0.45 }], [], w * 0.84, h * 0.6];
    const { big, size } = scaled(arrange(...room), ...room, scale);
    wear(weekday, big, size);
  });
  const fitRest = onChange(rest, inner, (w, h) => {
    month.hidden = false;
    const [long, short] = ["long", "short"].map((name) => ({ ...measure(month, "fit show", say(time, { month: name })), right: false }));
    // Low and wide is one line, like "May 14". Everything else is the number with the month under it.
    const [line, brief] = ["long", "short"].map((month) => ({ ...measure(number, "fit show", say(time, { month, day: "numeric" })), joins: false, alone: 0.8 }));
    const day = { ...measure(number, "fit show", time.getUTCDate()), alone: 0 };
    const smalls = [long, { ...short, worth: 0.85 }], room = [w * 0.84, h * 0.84];
    place(inner, number, month, scaled(arrange([day, line], smalls, ...room), [day, line, { ...brief, worth: 0.85 }], smalls, ...room, scale));
  });
  return (now) => {
    time = now;
    const today = now.toISOString().slice(0, 10);
    fitTop(today);
    fitRest(today);
    return true;
  };
}

/** How many hours to leave between labels, so that they don't run into each other. `widths` are of the labels for 3, 6, 9… */
export function hoursApart(widths, bar) {
  return [3, 6, 12].find((every) => Math.max(...widths.filter((_, i) => ((i + 1) * 3) % every === 0)) * 1.2 <= (bar * every) / 24) ?? 24;
}

function day(el, { cols, rows, cell, settings, bar = rows > 1 ? 0.4 : 0.34, text: scale = 1 }) {
  const box = make("div", `day${rows > 2 ? " tall" : ""}`);
  // From three rows there's room for the time above the bar.
  const above = rows > 2 && make("div", "box");
  if (above) box.append(above);
  const time = above && digital(above, { rows, cell, settings: { ...settings, date: true }, text: scale });
  const track = make("div", "track");
  // The bar and its labels get larger or smaller in their own place, so the time above keeps the same room.
  const thick = cell * bar, high = cell * Math.min(0.38, cols * 0.065);
  let height = -1;
  const grow = () => {
    if (height === (height = box.clientHeight)) return;
    // What's free above or below them, without a time there.
    const free = rows > 1 && !above ? Math.max(0, (height - thick - high * 1.75) / 2) : Infinity;
    const barScale = Math.min(scale, above ? 1.2 : 1.35, Math.max(1, (free + thick) / (thick * 1.35)));
    const hourScale = Math.min(scale, above ? 1.3 : 1.6, 1 + free / (high * 1.2));
    track.style.fontSize = `${thick * barScale}px`;
    hours.style.fontSize = `${high * hourScale}px`;
    if (scale === 1 || rows < 2) return;
    track.style.marginTop = `${thick * ((above ? 1.4 : 1) - barScale)}px`;
    hours.style.margin = `${high * 0.55}px 0 ${high * 1.2 * (1 - hourScale)}px`;
  };
  const [gone, mark] = [make("div", "gone"), make("div", "now")];
  put(box, put(track, gone, mark));
  track.setAttribute("role", "img");
  const hours = make("div", "hours");
  const labels = [3, 6, 9, 12, 15, 18, 21].map((h) => {
    const label = make("span", "", say(new Date(Date.UTC(2000, 0, 1, h)), { hour: "numeric", ...cycle(settings.hours) }));
    label.style.left = `${(h / 24) * 100}%`;
    return label;
  });
  if (rows > 1) box.append(put(hours, ...labels));
  put(el, box);
  const fit = onChange(hours, hours, (w) => {
    for (const label of labels) label.hidden = false;
    const every = hoursApart(labels.map((l) => l.offsetWidth), w);
    labels.forEach((label, i) => (label.hidden = ((i + 1) * 3) % every !== 0));
  });
  return (now) => {
    const part = ((now.getUTCHours() * 60 + now.getUTCMinutes()) / 1440) * 100;
    gone.style.width = mark.style.left = `${part}%`;
    track.setAttribute("aria-label", `${Math.round(part)}% of today has gone`);
    grow();
    fit();
    return time ? time(now) : false;
  };
}

/** The full page: a face, the time and date, and the day so far. */
function page(el, { cols, rows, cell }) {
  const tall = rows >= cols;
  const box = make("div", `page ${tall ? "tall" : "flat"}`);
  const [a, b, c] = [make("div"), make("div"), make("div")];
  put(el, put(box, a, b, c));
  const settings = { hours: "auto", date: true, seconds: true };
  const draws = [face(a, { cols: 8, rows: 8, settings, only: true }), digital(b, { rows, cell, settings, dateParts: [0.23] }), day(c, { cols, rows: 2, cell, settings, bar: 0.34 })];
  return (now) => draws.forEach((draw) => draw(now));
}

const VIEWS = { digital, face, words, date, day, page };

export function mount(el, frame) {
  const { view, cols, rows, cell, settings, text: scale = 1 } = frame;
  const zone = settings.timezone;
  const title = settings.name.trim() || (zone && cityOf(zone));

  // In a low tile the name goes on the left. Not next to a bar or a sentence, which need the width more.
  const low = rows === 1 || (cols / rows >= 4 && !["day", "words"].includes(view));
  const box = make("div", `clock${title ? " named" : ""}${low ? " low" : ""}`);
  const name = make("div", "name");
  const [who, when] = [make("span"), make("span")];
  put(name, who, when);
  const area = make("div", "area");
  put(el, make("style", "", css), put(box, ...(title ? [name] : []), area));

  let last = "";
  const label = (day) => {
    const looks = [day, name.clientWidth, getComputedStyle(name).fontFamily, document.fonts.status].join("|");
    if (looks === last) return;
    last = looks;
    who.textContent = title;
    when.textContent = day && `, ${day}`;
    // A long name gets smaller, down to a point, and only then is cut short. The day never is.
    name.style.width = name.style.height = name.style.padding = "";
    let size = Math.min(0.24 + Math.min(rows, cols) * 0.06, 0.6) * cell;
    name.style.fontSize = `${size}px`;
    const over = who.scrollWidth - who.clientWidth;
    if (over > 0) name.style.fontSize = `${(size *= Math.max(0.6, 0.97 * (name.clientWidth - size) / (name.clientWidth - size + over)))}px`;
    if (scale === 1) return;
    // It gets larger or smaller in the room it has, so the clock keeps the same room.
    const cut = () => who.scrollWidth > who.clientWidth;
    const { width, height } = name.getBoundingClientRect();
    if (low) name.style.width = `${width}px`; else name.style.height = `${height}px`;
    for (let part = Math.min(scale, 1.3); ; part -= 0.1) {
      part = Math.max(part, Math.min(scale, 1), Math.min(9 / size, 1)); // no smaller than can be read
      name.style.fontSize = `${size * part}px`;
      name.style.padding = low ? `0 ${size * 0.3}px 0 ${size * 0.5}px` : `${size * (1.65 - 1.1 * part)}px ${size * 0.5}px ${size * 0.2}px`;
      if (part <= 1 || !cut()) return;
    }
  };

  const draw = VIEWS[view](area, frame);
  let dated = true;
  const tick = () => {
    const now = new Date();
    const time = timeIn(zone, now);
    // Say so when it's already tomorrow there, or still yesterday, and nothing else on the tile does.
    const name = () => title && label(!dated && time.getUTCDate() !== now.getDate() ? say(time, { weekday: "short" }) : "");
    name();
    dated = Boolean(draw(time));
    name();
  };
  tick();
  const timer = setInterval(tick, 1000);
  return () => clearInterval(timer);
}
