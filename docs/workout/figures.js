// Stick-figure drawings, one start and one finish pose per lift. All drawn here; no image files.
//
// Canvas is 300 x 200, y down, floor at 178. Angles are degrees: 0 right, 90 down, 180 left, -90 up.
// Side view (default, facing right):
//   h hip | t torso angle, hip to shoulder | a [upper arm, forearm] angles, or hand [x,y] + e elbow side
//   l [thigh, shin] angles, or foot [x,y] + k knee side | a2/hand2/l2/foot2 the far limbs | fd toe angle
// Front view (v:1): h hip centre; limbs are given for the right of the picture and mirrored.
//   hand/foot are [distance from centre, y]; hands gives both hands as real points
//   tl torso, ts thigh, ss shin, as [upper, fore] scale lengths for limbs pointing at the viewer
// eq: equipment that stays put. m: equipment that differs per pose. load: [kind, joint, dx, dy] in red.

const L = { torso: 46, arm: 24, thigh: 36, shin: 36 };
const rad = (d) => (d * Math.PI) / 180;
const step = ([x, y], deg, len) => [x + len * Math.cos(rad(deg)), y + len * Math.sin(rad(deg))];
export const stretch = []; // limbs asked to reach too far; the tests expect none

function reach(from, to, a, b, side, note) {
  const dx = to[0] - from[0], dy = to[1] - from[1], d = Math.hypot(dx, dy) || 1;
  if (d > a + b + 1.5) stretch.push(`${note}: ${d.toFixed(0)} > ${a + b}`);
  const c = Math.min(d, a + b), along = (a * a - b * b + c * c) / (2 * c), off = Math.sqrt(Math.max(0, a * a - along * along));
  const ux = dx / d, uy = dy / d;
  return [[from[0] + ux * along - uy * off * side, from[1] + uy * along + ux * off * side], [from[0] + ux * c, from[1] + uy * c]];
}
const limb = (from, ang, to, a, b, side, note) => {
  if (to) return [from, ...reach(from, to, a, b, side, note)];
  const mid = step(from, ang[0], a);
  return [from, mid, step(mid, ang[1], b)];
};

function joints(p, id) {
  const { h, t = -90, k = -1, e = 1 } = p;
  if (!p.v) {
    const sh = step(h, t, L.torso);
    const arm = (a, hand, s) => limb(sh, a, hand, L.arm, L.arm, s, id + " arm");
    const leg = (l, foot, s) => limb(h, l, foot, L.thigh, L.shin, s, id + " leg");
    const A = arm(p.a, p.hand, e), G = leg(p.l, p.foot, k);
    return {
      sh, head: step(sh, t + (p.n ?? 0), 17), spine: [h, sh], arms: [A], legs: [G],
      far: [p.a2 || p.hand2 ? arm(p.a2, p.hand2, p.e2 ?? e) : null, p.l2 || p.foot2 ? leg(p.l2, p.foot2, p.k2 ?? k) : null],
      hip: h, hand: A[2], elbow: A[1], knee: G[1], ankle: G[2],
    };
  }
  const tl = p.tl ?? 1, [us, fs] = p.as ?? [1, 1], sh = [h[0], h[1] - L.torso * tl];
  const flip = (d) => 180 - d;
  const side = (s) => {
    const second = s < 0;
    const S = [sh[0] + 13 * s, sh[1] + 2], H = [h[0] + 7 * s, h[1]];
    const a = second && p.a2 ? p.a2 : p.a, l = second && p.l2 ? p.l2 : p.l;
    const hand = p.hands ? p.hands[second ? 1 : 0] : p.hand && !(second && p.a2) && [h[0] + p.hand[0] * s, p.hand[1]];
    const foot = p.foot && [h[0] + p.foot[0] * s, p.foot[1]];
    const ang = (x) => x && (second ? x.map(flip) : x);
    return [
      limb(S, ang(a), hand, L.arm * us, L.arm * fs, e * s, id + " arm"),
      limb(H, ang(l), foot, L.thigh * (p.ts ?? 1), L.shin * (p.ss ?? 1), k * s, id + " leg"),
    ];
  };
  const [A, G] = side(1), [B, F] = side(-1);
  return {
    sh, head: [sh[0], sh[1] - 17], spine: [h, sh], arms: [A, B], legs: [G, F], far: [],
    bones: [[A[0], B[0]], [G[0], F[0]]],
    hip: h, hand: A[2], hand2: B[2], elbow: A[1], knee: G[1], knee2: F[1], ankle: G[2], ankle2: F[2],
  };
}

const f = (n) => Math.round(n * 10) / 10;
const line = (pts, cls) => `<polyline class="${cls}" points="${pts.map((q) => q.map(f).join(",")).join(" ")}"/>`;
const circle = ([x, y], r, cls) => `<circle class="${cls}" cx="${f(x)}" cy="${f(y)}" r="${r}"/>`;
const rect = (x, y, w, h, cls, rot = "") => `<rect class="${cls}" x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="2"${rot}/>`;
const dumbbell = ([x, y], deg) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(deg)})">${line([[-9, 0], [9, 0]], "wl")}${rect(-14, -6, 7, 12, "w")}${rect(7, -6, 7, 12, "w")}</g>`;

// Equipment that does not move
const gear = {
  pad: (j, ...c) => line([c.slice(0, 2), c.slice(2)], "pad"),
  post: (j, ...c) => line([c.slice(0, 2), c.slice(2)], "eq"),
  box: (j, x, y, w, h) => rect(x, y, w, h, "box"),
  ball: (j, x, y, r) => circle([x, y], r, "box"),
  bar: (j, x, y) => circle([x, y], 4, "eqf"),
  tower: (j, x, top = -8) => line([[x, 178], [x, top]], "eq") + rect(x - 8, 110, 16, 60, "box"),
};
// Weights, and whatever joins them to the machine
const loads = {
  plate: (j, q) => circle(q, 17, "w") + circle(q, 4, "hub"),
  small: (j, q) => circle(q, 12, "w") + circle(q, 3, "hub"),
  end: (j, q) => circle(q, 8, "w") + circle(q, 2.5, "hub"),
  db: (j, q) => dumbbell(q, 0),
  dbx: (j, q) => dumbbell(q, (Math.atan2(j.hand[1] - j.elbow[1], j.hand[0] - j.elbow[0]) * 180) / Math.PI + 90),
  kb: (j, q) => circle([q[0], q[1] + 7], 9, "w"),
  grip: (j, q) => circle(q, 5, "w"),
  rope: (j, q) => line([[q[0] - 4, q[1] + 8], q, [q[0] + 5, q[1] + 7]], "wl"),
  roller: (j, q) => circle(q, 7, "w"),
  sled: (j, q) => line([[q[0] - 14, q[1] - 14], [q[0] + 16, q[1] + 16]], "wt"),
  long: (j) => {
    const y = (j.hand[1] + j.hand2[1]) / 2, x = (j.hand[0] + j.hand2[0]) / 2;
    return line([[x - 88, y], [x + 88, y]], "wl") + [-82, -73, 66, 75].map((d, i) => rect(x + d, y - (i % 3 ? 17 : 13), 7, i % 3 ? 34 : 26, "w")).join("");
  },
  rod: (j) => line([[j.hand2[0] - 14, j.hand2[1] + 5], j.hand2, j.hand, [j.hand[0] + 14, j.hand[1] + 5]], "wl"),
};
const cable = (from, to) => circle(from, 4, "eqf") + line([from, to], "cable");

function scene(p, id) {
  const j = joints(p, id);
  const at = (name, dx = 0, dy = 0) => [j[name][0] + dx, j[name][1] + dy];
  let back = "", front = "";
  for (const [kind, ...c] of [...(p.eq ?? []), ...(p.m ?? [])]) back += gear[kind](j, ...c);
  for (const [x, y, to = "hand"] of p.cable ?? []) {
    const mid = to === "mid" ? [(j.hand[0] + j.hand2[0]) / 2, (j.hand[1] + j.hand2[1]) / 2] : j[to];
    back += cable([x, y], mid);
  }
  for (const [x, y, to = "hand"] of p.lever ?? []) back += line([[x, y], j[to]], "lever") + circle([x, y], 4, "eqf");
  for (const [kind, joint = "hand", dx, dy] of p.load ?? []) front += loads[kind](j, at(joint, dx, dy));
  const toe = (ankle, second) => line([ankle, step(ankle, p.v ? (second ? 160 : 20) : p.fd ?? 8, p.v ? 8 : 12)], "man");
  const [fa, fl] = j.far;
  return line([[0, 178], [300, 178]], "floor") + back
    + (fa ? line(fa, "far") : "") + (fl ? line(fl, "far") + line([fl[2], step(fl[2], p.fd2 ?? p.fd ?? 8, 12)], "far") : "")
    + (p.under ? front : "")
    + j.legs.map((g, i) => line(g, "man") + toe(g[2], i)).join("")
    + line(j.spine, "man") + (j.bones ?? []).map((b) => line(b, "man")).join("")
    + circle(j.head, 10, "face")
    + (p.under ? "" : front)
    + j.arms.map((a) => line(a, "man")).join("");
}

/* ---------- positions shared by several lifts ---------- */

const stand = { h: [140, 101], foot: [140, 172] };
const kneel = { h: [130, 136], l: [90, 180], fd: 180 };
const seat = { h: [120, 134], foot: [156, 172], eq: [["pad", 104, 144, 140, 144], ["post", 122, 146, 122, 178]] };
const backed = { ...seat, eq: [...seat.eq, ["pad", 107, 138, 107, 82]] };
const machineSeat = { h: [120, 118], a: [60, 100], eq: [["pad", 104, 128, 146, 128], ["post", 124, 130, 124, 178], ["pad", 107, 122, 107, 70]] };
const flat = { h: [128, 122], t: 0, foot: [100, 172], k: 1, fd: 172, eq: [["pad", 112, 131, 204, 131], ["post", 130, 133, 130, 178], ["post", 190, 133, 190, 178]] };
const incline = { h: [124, 136], t: -35, foot: [86, 172], k: 1, fd: 172, eq: [["pad", 104, 146, 130, 146], ["pad", 132, 143, 182, 108], ["post", 152, 130, 152, 178]] };
const press = { h: [106, 148], t: -140, hand: [104, 154], k: -1, fd: -45, eq: [["pad", 58, 124, 98, 158], ["post", 84, 148, 84, 178], ["post", 112, 178, 214, 70]] };
const supine = { h: [140, 166], t: 0, a: [176, 180], fd: 180 };
const front = { v: 1, h: [150, 101], l: [84, 89] };
const frontSeat = { v: 1, h: [150, 126], l: [70, 90], ts: 0.35, ss: 0.95, eq: [["pad", 128, 136, 172, 136], ["post", 150, 138, 150, 178]] };
const bentFront = { ...frontSeat, tl: 0.55 };
const hang = { v: 1, h: [150, 101], l: [88, 92], ss: 0.6, eq: [["post", 84, 10, 216, 10], ["post", 84, 10, 84, 178], ["post", 216, 10, 216, 178]] };
const rack = [120, -58]; // hand held at the shoulder
const lungeBack = [95, 172];

const P = {
  // Mid chest
  "Barbell_Bench_Press_-_Medium_Grip": [{ ...flat, a: [-92, -92], load: [["plate"]] }, { a: [150, -88] }],
  "Dumbbell_Bench_Press": [{ ...flat, a: [-92, -92], load: [["end"]] }, { a: [140, -88] }],
  "Machine_Bench_Press": [{ ...backed, a: [125, -25], load: [["grip"]], lever: [[150, 20]] }, { a: [5, 0] }],
  "Dips_-_Chest_Version": [{ h: [138, 92], t: -78, hand: [148, 95], l: [100, 165], fd: 200, eq: [["post", 110, 97, 200, 97], ["post", 194, 97, 194, 178]] }, { h: [124, 112], t: -52 }],
  // Upper chest
  "Incline_Dumbbell_Press": [{ ...incline, a: [-90, -90], load: [["end"]] }, { a: [140, -88] }],
  "Barbell_Incline_Bench_Press_-_Medium_Grip": [{ ...incline, a: [-94, -92], load: [["plate"]] }, { a: [150, -88] }],
  "Incline_Cable_Flye": [{ ...frontSeat, a: [-5, -25], cable: [[270, 172], [30, 172, "hand2"]], load: [["grip"], ["grip", "hand2"]] }, { a: [-60, -118] }],
  "Smith_Machine_Incline_Bench_Press": [{ ...incline, hand: [152, 62], e: -1, eq: [...incline.eq, ["post", 152, 178, 152, -8]], load: [["plate"]] }, { hand: [152, 100] }],
  // Front delts
  "Dumbbell_Shoulder_Press": [{ ...frontSeat, a: [35, -92], load: [["db"], ["db", "hand2"]] }, { a: [-70, -100] }],
  "Barbell_Shoulder_Press": [{ ...frontSeat, a: [48, -72], load: [["long"]] }, { a: [-66, -84] }],
  "Arnold_Dumbbell_Press": [{ ...frontSeat, a: [88, -92], as: [0.6, 1], load: [["db"], ["db", "hand2"]] }, { a: [-70, -100], as: [1, 1] }],
  "Leverage_Shoulder_Press": [{ ...backed, a: [75, -80], load: [["grip"]], lever: [[80, 40]] }, { a: [-70, -86] }],
  // Side delts
  "Side_Lateral_Raise": [{ ...front, a: [80, 86], load: [["db"], ["db", "hand2"]] }, { a: [4, -4] }],
  "Cable_Seated_Lateral_Raise": [{ ...bentFront, a: [82, 108], cable: [[30, 172], [270, 172, "hand2"]], load: [["grip"], ["grip", "hand2"]] }, { a: [4, -4] }],
  "Seated_Side_Lateral_Raise": [{ ...frontSeat, a: [76, 86], load: [["db"], ["db", "hand2"]] }, { a: [4, -4] }],
  "One-Arm_Incline_Lateral_Raise": [{ ...incline, a: [140, 134], load: [["end"]] }, { a: [-118, -112] }],
  // Triceps
  "Cable_Rope_Overhead_Triceps_Extension": [{ ...stand, a: [-72, 150], eq: [["tower", 30]], cable: [[40, 40]], load: [["rope"]] }, { a: [-66, -58] }],
  "Standing_Dumbbell_Triceps_Extension": [{ ...stand, a: [-86, -90], load: [["end", "hand", 0, -4]] }, { a: [-78, 128] }],
  "Dumbbell_One-Arm_Triceps_Extension": [{ ...front, a: [-80, -92], a2: [55, 130], load: [["db"]] }, { a: [-78, 150] }],
  "Triceps_Pushdown": [{ ...stand, a: [98, -30], eq: [["tower", 205]], cable: [[178, -4]], load: [["grip"]] }, { a: [92, 72] }],
  "Triceps_Pushdown_-_Rope_Attachment": [{ ...stand, a: [98, -30], eq: [["tower", 205]], cable: [[178, -4]], load: [["rope"]] }, { a: [92, 82] }],
  "Dips_-_Triceps_Version": [{ h: [146, 92], t: -90, hand: [148, 95], l: [88, 160], fd: 200, eq: [["post", 110, 97, 200, 97], ["post", 194, 97, 194, 178]] }, { h: [140, 114], t: -84 }],
  "Close-Grip_Barbell_Bench_Press": [{ ...flat, a: [-92, -92], load: [["plate"]] }, { a: [168, -72] }],
  // Lats
  "Pullups": [{ ...hang, hand: [32, 12] }, { h: [150, 68] }],
  "Chin-Up": [{ h: [148, 102], t: -92, hand: [150, 10], l: [84, 140], fd: 170, eq: [["post", 150, 10, 215, 10], ["post", 215, 10, 215, 178], ["bar", 150, 10]] }, { h: [136, 70], t: -84 }],
  "Wide-Grip_Lat_Pulldown": [{ ...frontSeat, hand: [43, 44], cable: [[150, -6, "mid"]], load: [["rod"]] }, { hand: [45, 76] }],
  "One_Arm_Lat_Pulldown": [{ ...seat, a: [-58, -52], a2: [70, 20], eq: [...seat.eq, ["tower", 215]], cable: [[186, -4]], load: [["grip"]] }, { a: [112, -46] }],
  "Kneeling_Single-Arm_High_Pulley_Row": [{ ...kneel, t: -84, a: [-42, -38], a2: [70, 30], eq: [["tower", 230]], cable: [[215, 4]], load: [["grip"]] }, { a: [135, -30] }],
  // Mid-back
  "Dumbbell_Incline_Row": [{ h: [112, 118], t: -38, foot: [64, 170], a: [90, 90], eq: [["pad", 116, 130, 164, 92], ["post", 140, 112, 140, 178]], load: [["end"]] }, { a: [172, 92] }],
  "Seated_Cable_Rows": [{ h: [108, 154], t: -78, foot: [177, 160], a: [8, 5], fd: -80, eq: [["pad", 92, 164, 134, 164], ["post", 186, 178, 186, 140], ["tower", 240, 60]], cable: [[228, 122]], load: [["grip"]] }, { t: -96, a: [128, 0] }],
  "Lying_T-Bar_Row": [{ h: [112, 112], t: -42, foot: [82, 172], a: [84, 84], eq: [["pad", 118, 124, 160, 86], ["post", 132, 110, 122, 178], ["box", 66, 174, 34, 4]], lever: [[96, 170]], load: [["plate", "hand", 20, 0], ["grip"]] }, { a: [168, 72] }],
  "One-Arm_Dumbbell_Row": [{ h: [116, 100], t: -4, foot: [106, 171], l2: [86, 180], hand2: [174, 141], a: [92, 92], fd2: 180, eq: [["pad", 78, 146, 200, 146], ["post", 90, 148, 90, 178], ["post", 188, 148, 188, 178]], load: [["db"]] }, { a: [188, 92] }],
  // Lower back
  "Hyperextensions_Back_Extensions": [{ h: [130, 112], t: 48, foot: [74, 156], a: [165, 20], fd: 60, eq: [["pad", 112, 134, 132, 122], ["post", 118, 132, 118, 178], ["post", 60, 160, 118, 178], ["pad", 62, 166, 78, 172]] }, { t: -38, a: [70, -75] }],
  "Reverse_Hyperextension": [{ h: [158, 86], t: 180, l: [96, 100], hand: [114, 118], e: -1, fd: 180, eq: [["pad", 96, 96, 158, 96], ["post", 106, 98, 96, 178], ["post", 136, 98, 136, 178]], load: [["roller", "ankle"]] }, { l: [8, 4], fd: 80 }],
  "Superman": [{ h: [155, 168], t: 180, a: [180, 180], l: [0, 0], fd: 10 }, { t: 198, a: [204, 206], l: [-16, -18] }],
  "Stiff_Leg_Barbell_Good_Morning": [{ ...stand, a: rack, under: 1, load: [["plate", "sh", -5, -2]] }, { h: [120, 104], t: -18, a: [192, 14] }],
  // Rear delts
  "Face_Pull": [{ ...stand, a: [-4, -4], eq: [["tower", 250]], cable: [[238, 48]], load: [["rope"]] }, { a: [188, -14] }],
  "Reverse_Flyes": [{ ...bentFront, a: [96, 98], load: [["db"], ["db", "hand2"]] }, { a: [-4, -12] }],
  "Cable_Rear_Delt_Fly": [{ ...front, a: [-52, -128], cable: [[34, 0], [266, 0, "hand2"]], load: [["grip"], ["grip", "hand2"]] }, { a: [2, 0] }],
  "Reverse_Machine_Flyes": [{ ...frontSeat, a: [-4, -30], as: [0.4, 0.5], lever: [[158, 14], [142, 14, "hand2"]], load: [["grip"], ["grip", "hand2"]] }, { a: [2, -4], as: [1, 1] }],
  // Biceps
  "Incline_Dumbbell_Curl": [{ ...incline, a: [96, 98], load: [["end"]] }, { a: [98, -132] }],
  "Preacher_Curl": [{ h: [108, 134], t: -72, foot: [146, 172], a: [44, 38], eq: [["pad", 94, 144, 124, 144], ["post", 108, 146, 108, 178], ["pad", 122, 104, 148, 132], ["post", 142, 128, 142, 178]], load: [["small"]] }, { a: [44, -82] }],
  "Barbell_Curl": [{ ...stand, a: [90, 84], load: [["small"]] }, { a: [90, -58] }],
  "Standing_Biceps_Cable_Curl": [{ ...stand, a: [90, 70], eq: [["tower", 230]], cable: [[214, 170]], load: [["grip"]] }, { a: [90, -52] }],
  // Brachialis and forearms
  "Hammer_Curls": [{ ...stand, a: [90, 86], load: [["dbx"]] }, { a: [90, -52] }],
  "Cross_Body_Hammer_Curl": [{ ...front, a: [82, 87], load: [["db"], ["db", "hand2"]] }, { a: [84, -142], a2: [82, 87] }],
  "Cable_Hammer_Curls_-_Rope_Attachment": [{ ...stand, a: [90, 70], eq: [["tower", 230]], cable: [[214, 170]], load: [["rope"]] }, { a: [90, -52] }],
  "Reverse_Barbell_Curl": [{ ...stand, a: [90, 84], load: [["small"]] }, { a: [88, -34] }],
  // Quads
  "Barbell_Squat": [{ ...stand, a: rack, under: 1, load: [["plate", "sh", -5, -2]] }, { h: [110, 140], t: -52, a: [158, -20] }],
  "Leg_Press": [{ ...press, foot: [156, 99], load: [["sled", "ankle", 5, -5], ["plate", "ankle", 26, -4]] }, { foot: [134, 122] }],
  "Hack_Squat": [{ h: [122, 100], t: -112, foot: [152, 165], a: [50, -112], fd: -18, eq: [["pad", 88, 48, 134, 162], ["post", 78, 30, 140, 178], ["pad", 140, 176, 184, 161]], load: [["roller", "sh", 4, -8]] }, { h: [134, 131] }],
  "Goblet_Squat": [{ ...stand, a: [74, -42], load: [["kb"]] }, { h: [112, 142], t: -64, a: [84, -38] }],
  // Single-leg
  "Dumbbell_Lunges": [{ h: [112, 101], foot: [112, 172], a: [90, 90], load: [["db"]] }, { h: [146, 134], foot: [190, 172], l2: lungeBack, fd2: 60 }],
  "Split_Squat_with_Dumbbells": [{ h: [140, 103], foot: [152, 172], foot2: [84, 136], fd2: 150, a: [90, 90], eq: [["pad", 58, 146, 100, 146], ["post", 78, 148, 78, 178]], load: [["db"]] }, { h: [130, 132] }],
  "Dumbbell_Step_Ups": [{ h: [134, 101], t: -84, foot: [174, 131], foot2: [130, 172], a: [90, 90], eq: [["box", 156, 140, 60, 38]], load: [["db"]] }, { h: [176, 62], t: -90, foot: [176, 132], foot2: [172, 132] }],
  "Dumbbell_Rear_Lunge": [{ h: [178, 101], foot: [178, 172], a: [90, 90], load: [["db"]] }, { h: [136, 134], foot: [178, 172], l2: lungeBack, fd2: 60 }],
  // Hamstring curl
  "Lying_Leg_Curls": [{ h: [142, 118], t: 180, l: [4, 6], hand: [100, 148], e: -1, fd: 80, eq: [["pad", 80, 128, 172, 128], ["post", 96, 130, 96, 178], ["post", 160, 130, 160, 178]], lever: [[178, 121, "ankle"]], load: [["roller", "ankle", 0, -7]] }, { l: [4, -104], fd: -10 }],
  "Seated_Leg_Curl": [{ ...machineSeat, l: [0, 6], fd: -80, lever: [[156, 120, "ankle"]], load: [["roller", "ankle", -2, 8]] }, { l: [0, 118], fd: 30 }],
  "Standing_Leg_Curl": [{ h: [136, 101], t: -72, l: [92, 92], foot2: [136, 172], a: [70, -15], eq: [["post", 188, 178, 188, 66], ["pad", 158, 108, 158, 80], ["post", 158, 94, 188, 94]], load: [["roller", "ankle", -8, 0]] }, { l: [92, 192], fd: 260 }],
  "Ball_Leg_Curl": [{ h: [142, 146], t: 25, n: -25, foot: [74, 136], a: [172, 178], k: 1, fd: -110, m: [["ball", 74, 158, 20]] }, { h: [138, 134], t: 43, n: -43, foot: [106, 136], m: [["ball", 104, 158, 20]] }],
  // Standing calves
  "Standing_Calf_Raises": [{ h: [140, 98], foot: [140, 169], fd: -12, a: [40, -70], eq: [["box", 146, 168, 34, 10], ["post", 80, 178, 80, 40]], lever: [[80, 60, "sh"]], load: [["roller", "sh", 0, -7]] }, { h: [142, 83], foot: [142, 154], fd: 52 }],
  "Standing_Dumbbell_Calf_Raise": [{ h: [140, 98], foot: [140, 169], fd: -12, a: [90, 90], eq: [["box", 146, 168, 34, 10]], load: [["db"]] }, { h: [142, 83], foot: [142, 154], fd: 52 }],
  "Smith_Machine_Calf_Raise": [{ h: [140, 98], foot: [140, 169], fd: -12, a: rack, eq: [["box", 146, 168, 34, 10], ["post", 135, 178, 135, -8]], under: 1, load: [["plate", "sh", -5, -2]] }, { h: [142, 83], foot: [142, 154], fd: 52 }],
  "Calf_Press_On_The_Leg_Press_Machine": [{ ...press, foot: [156, 99], fd: -88, load: [["sled", "ankle", 5, -5], ["plate", "ankle", 26, -4]] }, { fd: -12, load: [["sled", "ankle", 14, -12], ["plate", "ankle", 35, -11]] }],
  // Upper abs
  "Cable_Crunch": [{ ...kneel, t: -62, hand: [172, 84], eq: [["tower", 235]], cable: [[212, -4]], load: [["rope"]] }, { h: [122, 139], t: 6, l: [80, 178], hand: [184, 140], e: 1 }],
  "Ab_Crunch_Machine": [{ ...backed, t: -96, a: [30, -112], lever: [[96, 60]], load: [["grip"]] }, { t: -50, a: [70, -72] }],
  "Decline_Crunch": [{ h: [130, 124], t: 20, foot: [82, 122], k: 1, a: [-40, 30], fd: 110, eq: [["pad", 112, 128, 200, 162], ["post", 118, 132, 118, 178], ["post", 118, 132, 76, 132], ["pad", 70, 132, 82, 132]] }, { t: -14, a: [-74, -4] }],
  "Exercise_Ball_Crunch": [{ h: [128, 128], t: 18, foot: [84, 172], k: 1, a: [-42, 28], fd: 172, eq: [["ball", 148, 151, 26]] }, { t: -14, a: [-74, -4] }],
  // Lower abs
  "Hanging_Leg_Raise": [{ h: [148, 90], hand: [150, -4], l: [88, 90], eq: [["post", 150, -4, 215, -4], ["post", 215, -4, 215, 178], ["bar", 150, -4]] }, { l: [-8, 78], t: -96 }],
  "Reverse_Crunch": [{ ...supine, l: [-104, 176], fd: 230 }, { h: [146, 152], t: 18, l: [-52, -150], fd: 250 }],
  "Flat_Bench_Lying_Leg_Raise": [{ ...flat, foot: null, h: [138, 122], a: [168, 172], l: [180, 178], fd: 250 }, { l: [-94, -92], fd: 200 }],
  "Decline_Reverse_Crunch": [{ h: [126, 140], t: -24, a: [-60, 10], l: [-150, 130], fd: 170, eq: [["pad", 112, 154, 200, 114], ["post", 120, 152, 120, 178], ["post", 186, 122, 186, 178]] }, { h: [134, 128], t: -12, l: [-78, -112], fd: 220 }],
  // Hip hinge
  "Romanian_Deadlift": [{ ...stand, a: [88, 88], load: [["plate"]] }, { h: [114, 106], t: -20, a: [98, 98] }],
  "Stiff-Legged_Dumbbell_Deadlift": [{ ...stand, a: [88, 88], load: [["end"]] }, { h: [114, 106], t: -12, a: [92, 92] }],
  "Barbell_Deadlift": [{ h: [104, 134], t: -32, foot: [138, 172], hand: [148, 158], load: [["plate"]] }, { h: [138, 101], t: -90, hand: [142, 103] }],
  "Sumo_Deadlift": [{ v: 1, h: [150, 138], tl: 0.68, foot: [46, 172], hand: [15, 156], load: [["long"]] }, { h: [150, 110], tl: 1, hand: [16, 113] }],
  // Glutes
  "Barbell_Hip_Thrust": [{ h: [142, 158], t: -36, foot: [96, 172], k: 1, hand: [150, 148], fd: 172, eq: [["pad", 176, 142, 222, 142], ["post", 200, 144, 200, 178]], load: [["plate", "hip", -2, -10]] }, { h: [136, 130], t: 0, hand: [144, 120] }],
  "Barbell_Glute_Bridge": [{ ...supine, foot: [92, 172], a: null, hand: [146, 154], k: 1, fd: 172, load: [["plate", "hip", -2, -10]] }, { h: [142, 142], t: 32, n: -32, hand: [148, 132] }],
  "Single_Leg_Glute_Bridge": [{ ...supine, foot: [94, 172], k: 1, l2: [-134, -134], fd: 172, fd2: 250 }, { h: [142, 142], t: 32, n: -32, l2: [-146, -146], a: [170, 180] }],
  "Pull_Through": [{ h: [120, 108], t: -22, foot: [142, 172], hand: [130, 126], eq: [["tower", 28]], cable: [[42, 168]], load: [["rope"]] }, { h: [142, 101], t: -92, hand: [150, 100] }],
  // Quads, second lift
  "Leg_Extensions": [{ ...machineSeat, l: [0, 100], lever: [[156, 120, "ankle"]], load: [["roller", "ankle", 8, -2]] }, { l: [0, -2], fd: -80, load: [["roller", "ankle", 0, -8]] }],
  "Single-Leg_Leg_Extension": [{ ...machineSeat, l: [0, 100], l2: [0, 100], fd2: 8, lever: [[156, 120, "ankle"]], load: [["roller", "ankle", 8, -2]] }, { l: [0, -2], fd: -80, load: [["roller", "ankle", 0, -8]] }],
  "Narrow_Stance_Leg_Press": [{ ...press, foot: [156, 99], load: [["sled", "ankle", 5, -5], ["plate", "ankle", 26, -4]] }, { foot: [132, 124] }],
  "Front_Barbell_Squat": [{ ...stand, a: [4, -168], load: [["plate", "sh", 9, -3]] }, { h: [110, 140], t: -68, a: [10, -164] }],
  // Inner or outer hip
  "Thigh_Abductor": [{ ...frontSeat, a: [70, 95], ts: 0.6, ss: 0.8, l: [82, 92], load: [["roller", "knee", 9, 0], ["roller", "knee2", -9, 0]] }, { l: [22, 84], ts: 0.9, ss: 0.9 }],
  "Thigh_Adductor": [{ ...frontSeat, a: [70, 95], ts: 0.9, l: [22, 84], load: [["roller", "knee", -8, 2], ["roller", "knee2", 8, 2]] }, { l: [70, 90], ts: 0.6, ss: 0.8 }],
  "Cable_Hip_Adduction": [{ ...front, a: [50, 140], l: [58, 58], l2: [88, 90], eq: [["tower", 278]], cable: [[262, 168, "ankle"]], load: [["roller", "ankle"]] }, { l: [100, 104] }],
  "Band_Hip_Adductions": [{ ...front, a: [50, 140], l: [84, 88], l2: [88, 90], eq: [["post", 40, 178, 40, 80]], cable: [[40, 166, "ankle"]], load: [["roller", "ankle"]] }, { l: [54, 54] }],
  // Seated calves
  "Seated_Calf_Raise": [{ ...seat, foot: [154, 169], fd: -12, a: [50, 20], eq: [...seat.eq, ["box", 160, 168, 34, 10]], lever: [[214, 150, "knee"]], load: [["roller", "knee", 0, -8]] }, { foot: [155, 158], fd: 42 }],
  "Barbell_Seated_Calf_Raise": [{ ...seat, foot: [154, 169], fd: -12, a: [50, 25], eq: [...seat.eq, ["box", 160, 168, 34, 10]], load: [["plate", "knee", -6, -9]] }, { foot: [155, 158], fd: 42 }],
  "Dumbbell_Seated_One-Leg_Calf_Raise": [{ ...seat, foot: [154, 169], foot2: [140, 172], fd2: 8, fd: -12, a: [50, 25], eq: [...seat.eq, ["box", 160, 168, 34, 10]], load: [["end", "knee", -4, -10]] }, { foot: [155, 158], fd: 42 }],
  // Obliques and side core
  "Pallof_Press": [{ ...front, hand: [3, 70], eq: [["tower", 265]], cable: [[252, 72]], load: [["grip"]] }, { hand: [2, 98], load: [["end"]] }],
  "Side_Bridge": [{ h: [134, 168], t: -36, foot: [64, 172], a: [84, 0], a2: [150, 160], fd: -60 }, { h: [136, 153], t: -16, foot: [68, 172], a2: [-90, -90] }],
  "Russian_Twist": [{ v: 1, h: [150, 152], tl: 0.9, l: [15, 105], ts: 0.7, ss: 0.5, hands: [[152, 122], [148, 122]] }, { hands: [[196, 140], [176, 138]] }],
  "Cable_Russian_Twists": [{ v: 1, h: [150, 136], tl: 0.8, foot: [30, 172], ts: 0.7, ss: 0.8, hands: [[153, 56], [147, 56]], eq: [["ball", 150, 148, 28], ["tower", 270]], cable: [[256, 92]], load: [["grip"]] }, { hands: [[118, 84], [100, 92]] }],
  "Standing_Cable_Wood_Chop": [{ ...front, l: [74, 86], hands: [[188, 30], [172, 34]], eq: [["tower", 265]], cable: [[250, 0]], load: [["grip"]] }, { hands: [[134, 94], [114, 94]] }],
};

/** One crop for both poses, so nothing jumps when they switch. Always 3:2. */
function crop(poses, id) {
  const pts = poses.flatMap((p) => {
    const j = joints(p, id);
    return [...j.arms, ...j.legs, ...j.far.filter(Boolean)].flat().concat([[j.head[0], j.head[1] - 8]], (p.cable ?? []).map((c) => [c[0], Math.max(c[1], j.head[1] - 30)]),
      (p.load ?? []).some(([k]) => k === "long") ? [[62, 100], [238, 100]] : [],
      (p.load ?? []).some(([k]) => k === "sled") ? [[j.ankle[0] + 34, j.ankle[1] - 10]] : []);
  });
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]), pad = 22;
  const x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, y0 = Math.max(-14, Math.min(...ys) - pad), y1 = 186;
  const h = Math.min(200, Math.max(y1 - y0, (x1 - x0) / 1.5, 112)), w = h * 1.5;
  const x = Math.min(300 - w, Math.max(0, (x0 + x1 - w) / 2));
  return [x, y1 - h, w, h].map(f).join(" ");
}

const cache = {};
/** SVG for a lift: n 0 is the start, 1 the finish. */
export function figure(id, n) {
  if (!P[id]) return "";
  if (!cache[id]) {
    const poses = [P[id][0], { ...P[id][0], ...P[id][1] }], box = crop(poses, id);
    cache[id] = poses.map((p) => `<svg class="fig" viewBox="${box}" aria-hidden="true">${scene(p, id)}</svg>`);
  }
  return cache[id][n];
}
export const hasFigure = (id) => P[id]?.length === 2;
export const figureIds = Object.keys(P);
