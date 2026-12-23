// The lift library. One row per lift: [name, equipment, role, form cue, options]
// role: "compound" | "isolation" | "core"
// options: side = one-sided, sets/reps/rest = override the role's default,
// Lift names follow Free Exercise DB (https://github.com/yuhonas/free-exercise-db).
// Pictures are drawn in figures.js, keyed by id.

export const AREAS = {
  mid_chest: "Mid chest", upper_chest: "Upper chest", front_delts: "Front delts", side_delts: "Side delts",
  tri_overhead: "Triceps, overhead", tri_pushdown: "Triceps, pushdown", lats: "Lats", mid_back: "Mid-back",
  lower_back: "Lower back", rear_delts: "Rear delts", biceps: "Biceps", brachialis: "Brachialis and forearms",
  quads: "Quads", single_leg: "Single-leg (glutes, quads)", ham_curl: "Hamstring curl", standing_calves: "Standing calves",
  upper_abs: "Upper abs", lower_abs: "Lower abs", hinge: "Hip hinge (hamstrings)", glutes: "Glutes",
  quads2: "Quads, second lift", hip: "Inner or outer hip", seated_calves: "Seated calves", obliques: "Obliques and side core",
};

// Each slot lists the areas that can fill it.
export const TYPES = {
  push: { name: "Push", slots: [["mid_chest"], ["upper_chest"], ["front_delts"], ["side_delts"], ["tri_overhead"], ["tri_pushdown"]] },
  pull: { name: "Pull", slots: [["lats"], ["mid_back"], ["lower_back"], ["rear_delts"], ["biceps"], ["brachialis"]] },
  legs: { name: "Legs/abs", slots: [["quads"], ["single_leg"], ["ham_curl"], ["standing_calves"], ["upper_abs"], ["lower_abs"]] },
  upper: { name: "Upper", slots: [["mid_chest"], ["lats"], ["front_delts"], ["mid_back"], ["biceps"], ["tri_overhead", "tri_pushdown"]] },
  lower: { name: "Lower/abs", slots: [["hinge"], ["glutes"], ["quads2"], ["hip"], ["seated_calves"], ["obliques"]] },
};

const DEFAULTS = {
  main: { sets: 4, reps: "6–10", rest: "2–3 min" },
  compound: { sets: 3, reps: "8–10", rest: "2–3 min" },
  isolation: { sets: 3, reps: "10–15", rest: "60–90 sec" },
  core: { sets: 3, reps: "10–15", rest: "60 sec" },
};

const BB = "Barbell", DB = "Dumbbells", CA = "Cable", MA = "Machine", SM = "Smith machine", BW = "Bodyweight", BALL = "Exercise ball";
const C = "compound", I = "isolation", K = "core";
const side = { side: true };

const ROWS = {
  mid_chest: [
    ["Barbell Bench Press - Medium Grip", BB, C, "Pin your shoulder blades back and lower the bar to mid-chest."],
    ["Dumbbell Bench Press", DB, C, "Keep wrists stacked over elbows and press up and slightly in."],
    ["Machine Bench Press", MA, C, "Set the seat so the handles line up with mid-chest."],
    ["Dips - Chest Version", BW, C, "Lean forward and let your elbows flare slightly as you lower."],
  ],
  upper_chest: [
    ["Incline Dumbbell Press", DB, C, "Set the bench around 30° and lower to the sides of your upper chest."],
    ["Barbell Incline Bench Press - Medium Grip", BB, C, "Touch the bar just below your collarbones, elbows under the bar."],
    ["Incline Cable Flye", CA, I, "Keep a soft bend in the elbows and hug the handles together."],
    ["Smith Machine Incline Bench Press", SM, C, "Place the bench so the bar comes down to your upper chest."],
  ],
  front_delts: [
    ["Dumbbell Shoulder Press", DB, C, "Keep your ribs down and press without arching your lower back."],
    ["Barbell Shoulder Press", BB, C, "Lower the bar to chin height in front, then press straight up."],
    ["Arnold Dumbbell Press", DB, C, "Start palms facing you and rotate them forward as you press."],
    ["Leverage Shoulder Press", MA, C, "Keep your back on the pad and stop just short of locking out."],
  ],
  side_delts: [
    ["Side Lateral Raise", DB, I, "Lead with your elbows and stop at shoulder height."],
    ["Cable Seated Lateral Raise", CA, I, "Rest your torso on your thighs and sweep your arms out wide."],
    ["Seated Side Lateral Raise", DB, I, "Sit tall and raise without swinging your torso."],
    ["One-Arm Incline Lateral Raise", DB, I, "Lie side-on to the bench and lift with a nearly straight arm.", side],
  ],
  tri_overhead: [
    ["Cable Rope Overhead Triceps Extension", CA, I, "Keep your elbows by your ears and only move your forearms."],
    ["Standing Dumbbell Triceps Extension", DB, I, "Lower behind your head until you feel a stretch, elbows in."],
    ["Dumbbell One-Arm Triceps Extension", DB, I, "Point your elbow at the ceiling and keep it still.", side],
  ],
  tri_pushdown: [
    ["Triceps Pushdown", CA, I, "Pin your elbows to your sides and squeeze at the bottom."],
    ["Triceps Pushdown - Rope Attachment", CA, I, "Spread the rope apart at the bottom of each rep."],
    ["Dips - Triceps Version", BW, C, "Stay upright and keep your elbows close to your body."],
    ["Close-Grip Barbell Bench Press", BB, C, "Grip at shoulder width and tuck your elbows as you lower."],
  ],
  lats: [
    ["Pullups", BW, C, "Start from a full hang and drive your elbows down to your ribs."],
    ["Chin-Up", BW, C, "Use an underhand grip and pull your chest toward the bar."],
    ["Wide-Grip Lat Pulldown", CA, C, "Pull the bar to your upper chest without rocking back."],
    ["One Arm Lat Pulldown", CA, C, "Let your shoulder reach up, then pull your elbow to your side.", { side: true, reps: "8–12" }],
    ["Kneeling Single-Arm High Pulley Row", CA, C, "Brace, then drive your elbow down and back without twisting.", { side: true, reps: "8–12" }],
  ],
  mid_back: [
    ["Dumbbell Incline Row", DB, C, "Keep your chest on the pad and squeeze your shoulder blades."],
    ["Seated Cable Rows", CA, C, "Sit tall and pull the handle to your navel."],
    ["Lying T-Bar Row", MA, C, "Keep your chest on the pad and pull your elbows behind you."],
    ["One-Arm Dumbbell Row", DB, C, "Keep a flat back and pull the dumbbell toward your hip.", side],
  ],
  lower_back: [
    ["Hyperextensions (Back Extensions)", BW, I, "Hinge at the hips and stop when your body is in a straight line."],
    ["Reverse Hyperextension", MA, I, "Lift with your glutes and stop before your lower back arches."],
    ["Superman", BW, I, "Lift arms, chest and legs together and hold for 2 seconds."],
    ["Stiff Leg Barbell Good Morning", BB, C, "Go light, push your hips back and keep your spine flat.", { reps: "10–12" }],
  ],
  rear_delts: [
    ["Face Pull", CA, I, "Pull the rope to your forehead with your elbows high."],
    ["Reverse Flyes", DB, I, "Keep your chest on the pad and open your arms wide."],
    ["Cable Rear Delt Fly", CA, I, "Cross the cables and sweep your arms out with elbows soft."],
    ["Reverse Machine Flyes", MA, I, "Set the handles at shoulder height and lead with your elbows."],
  ],
  biceps: [
    ["Incline Dumbbell Curl", DB, I, "Let your arms hang straight down and keep your upper arms still."],
    ["Preacher Curl", BB, I, "Keep your upper arms on the pad and lower all the way."],
    ["Barbell Curl", BB, I, "Keep your elbows at your sides and don’t swing your hips."],
    ["Standing Biceps Cable Curl", CA, I, "Stand tall and keep your elbows fixed in place."],
  ],
  brachialis: [
    ["Hammer Curls", DB, I, "Keep your palms facing each other the whole way."],
    ["Cross Body Hammer Curl", DB, I, "Curl across your body toward the opposite shoulder.", side],
    ["Cable Hammer Curls - Rope Attachment", CA, I, "Keep your thumbs up and your elbows at your sides."],
    ["Reverse Barbell Curl", BB, I, "Use an overhand grip and keep your wrists straight."],
  ],
  quads: [
    ["Barbell Squat", BB, C, "Brace hard and keep your knees in line with your toes."],
    ["Leg Press", MA, C, "Lower until your hips want to lift off the pad, then press."],
    ["Hack Squat", MA, C, "Keep your back flat on the pad and press through your whole foot."],
    ["Goblet Squat", "Kettlebell", C, "Hold the weight at your chest and sit down between your knees.", { reps: "8–12" }],
  ],
  single_leg: [
    ["Dumbbell Lunges", DB, C, "Step forward, drop the back knee and push through the front heel.", side],
    ["Split Squat with Dumbbells", DB, C, "Rest your back foot on a bench and lower straight down.", side],
    ["Dumbbell Step Ups", DB, C, "Drive through the foot on the bench, not the one on the floor.", side],
    ["Dumbbell Rear Lunge", DB, C, "Step back softly and keep your weight on the front foot.", side],
  ],
  ham_curl: [
    ["Lying Leg Curls", MA, I, "Keep your hips pressed into the pad as you curl."],
    ["Seated Leg Curl", MA, I, "Lock the thigh pad down and control the way back up."],
    ["Standing Leg Curl", MA, I, "Keep your thigh still and curl your heel toward your glutes.", side],
    ["Ball Leg Curl", BALL, I, "Keep your hips up the whole time as you pull the ball in."],
  ],
  standing_calves: [
    ["Standing Calf Raises", MA, I, "Drop your heels for a full stretch and pause at the top."],
    ["Standing Dumbbell Calf Raise", DB, I, "Put the balls of your feet on a step and rise slowly."],
    ["Smith Machine Calf Raise", SM, I, "Stand on a block and keep your knees nearly straight."],
    ["Calf Press On The Leg Press Machine", MA, I, "Push with the balls of your feet and keep your knees soft."],
  ],
  upper_abs: [
    ["Cable Crunch", CA, K, "Curl your ribs toward your hips and keep your hips still."],
    ["Ab Crunch Machine", MA, K, "Pull with your abs, not your arms, and return slowly."],
    ["Decline Crunch", BW, K, "Lift your shoulder blades without pulling on your neck."],
    ["Exercise Ball Crunch", BALL, K, "Let your back stretch over the ball, then curl up."],
  ],
  lower_abs: [
    ["Hanging Leg Raise", BW, K, "Tilt your pelvis up at the top and don’t swing."],
    ["Reverse Crunch", BW, K, "Roll your hips off the floor and lower them slowly."],
    ["Flat Bench Lying Leg Raise", BW, K, "Press your lower back into the bench as your legs come down."],
    ["Decline Reverse Crunch", BW, K, "Hold the bench behind your head and curl your hips up."],
  ],
  hinge: [
    ["Romanian Deadlift", BB, C, "Push your hips back and keep the bar close to your legs."],
    ["Stiff-Legged Dumbbell Deadlift", DB, C, "Keep a slight knee bend and lower until your hamstrings stretch."],
    ["Barbell Deadlift", BB, C, "Brace, pull the slack out of the bar, then push the floor away."],
    ["Sumo Deadlift", BB, C, "Take a wide stance with knees out and keep your chest up."],
  ],
  glutes: [
    ["Barbell Hip Thrust", BB, C, "Tuck your chin and squeeze your glutes at the top."],
    ["Barbell Glute Bridge", BB, C, "Push through your heels and finish with your hips fully open."],
    ["Single Leg Glute Bridge", BW, I, "Keep your hips level as you push through one heel.", side],
    ["Pull Through", CA, I, "Hinge back to the cable, then snap your hips forward."],
  ],
  quads2: [
    ["Leg Extensions", MA, I, "Pause with your legs straight and lower slowly."],
    ["Single-Leg Leg Extension", MA, I, "Stay seated square and pause at the top.", side],
    ["Narrow Stance Leg Press", MA, C, "Keep your feet close together and your knees over your toes."],
    ["Front Barbell Squat", BB, C, "Keep your elbows high and your torso upright."],
  ],
  hip: [
    ["Thigh Abductor", MA, I, "Push out with your knees and control the way back in."],
    ["Thigh Adductor", MA, I, "Squeeze your thighs together and don’t let the weight drop."],
    ["Cable Hip Adduction", CA, I, "Stand tall and sweep the cuffed leg across your body.", side],
    ["Band Hip Adductions", "Bands", I, "Stand tall, keep your knee straight and lift your leg out to the side.", side],
  ],
  seated_calves: [
    ["Seated Calf Raise", MA, I, "Lower your heels all the way and pause at the top."],
    ["Barbell Seated Calf Raise", BB, I, "Rest the bar just above your knees and use a block."],
    ["Dumbbell Seated One-Leg Calf Raise", DB, I, "Hold the dumbbell just above your knee and rise slowly.", side],
  ],
  obliques: [
    ["Pallof Press", CA, K, "Press straight out and don’t let the cable turn you.", side],
    ["Side Bridge", BW, K, "Keep a straight line from shoulders to feet.", { side: true, reps: "30–45 sec" }],
    ["Russian Twist", BW, K, "Turn your shoulders, not just your arms.", side],
    ["Cable Russian Twists", CA, K, "Keep your hips up on the ball and rotate slowly.", side],
    ["Standing Cable Wood Chop", CA, K, "Pull across your body with straight arms and turn through your hips.", side],
  ],
};

// Ids are saved in past workouts, so never change them, e.g. "Hyperextensions_Back_Extensions".
const idOf = (name) => name.replace(/[()]/g, "").replace(/ /g, "_");

export const LIFTS = Object.entries(ROWS).flatMap(([area, rows]) =>
  rows.map(([name, equipment, role, cue, o = {}]) => {
    const id = idOf(name);
    return {
      id, name, area, equipment, role, cue, side: !!o.side,
      sets: o.sets, reps: o.reps, rest: o.rest,
    };
  }));

export const byId = Object.fromEntries(LIFTS.map((l) => [l.id, l]));

/** Sets, reps and rest for a lift in a slot. Slot 0 is always the main lift. */
export function dose(lift, slot) {
  const d = DEFAULTS[slot === 0 ? "main" : lift.role];
  return {
    sets: lift.sets ?? d.sets,
    reps: (lift.reps ?? d.reps) + (lift.side ? " per side" : ""),
    rest: lift.rest ?? d.rest,
  };
}
