/* The page: drag points, expressions, timeline, export. */
"use strict";
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h !== undefined) e.textContent = h; return e; };
  const HOST = new URLSearchParams(location.search).has("comfy"); // opened from the ComfyUI node: the node keeps the work, not this browser
  Lip.setModel(Lip.unpackNet(LIP_NET)); const F = Face, CI = F.CI, J = F.J, FPS = 24, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = x => x * x * x * (x * (6 * x - 15) + 10);

  /* ---- ready-made expressions: control amounts, head/eyes, and the words for the prompt ---- */
  const both = (n, a) => ({ [n + "_L"]: a, [n + "_R"]: a });
  const PRE = [
    ["Neutral", {}, {}, "a calm neutral face, looking at the camera"],
    ["Smile", { ...both("smile", .95), cheek_raise: .3, ...both("squint", .35), upper_lip_up: .15 }, {}, "a warm closed smile, cheeks lifted"],
    ["Laugh", { ...both("smile", 1.1), jaw_open: .55, upper_lip_up: .5, cheek_raise: .5, ...both("squint", .8), ...both("brow_up", .25) }, { pitch: 5 }, "a big open laugh showing the teeth, eyes narrowed with joy"],
    ["Smirk", { smile_R: 1.3, mouth_left: -.45, sneer_R: .25, cheek_raise: .15, brow_up_L: .6, ...both("squint", .4), lips_press: .4 }, { yaw: 6, roll: -4 }, "a cheeky one-sided smirk, the mouth corner on the left side of the picture pulled up"],
    ["Wink", { blink_L: 1, ...both("smile", .55), smile_L: .95, squint_L: .8, brow_down_L: .3 }, { roll: 6 }, "a playful wink: only the eye on the right side of the picture is shut, the other eye stays open, with a grin"],
    ["Kiss", { pucker: .95, funnel: .4, ...both("squint", .5), ...both("brow_up", .3) }, { pitch: 3 }, "lips pushed forward into a kiss"],
    ["Shocked", { jaw_open: .85, funnel: .3, ...both("eye_wide", 1.25), ...both("brow_up", 1.15) }, { pitch: 2 }, "shocked: eyebrows high, eyes wide open, mouth a round open O"],
    ["Scared", { ...both("eye_wide", 1.25), brow_inner_up: 1.2, ...both("brow_up", .3), mouth_stretch: 1.1, jaw_open: .22, lower_lip_down: .6 }, { pitch: -3 }, "scared: eyes wide, inner eyebrows raised, mouth stretched sideways"],
    ["Sad", { frown: 1.1, brow_inner_up: 1.25, ...both("squint", .3), ...both("blink", .15) }, { lookY: -9, pitch: -7 }, "sad: mouth corners pulled down, inner eyebrows raised, eyes lowered"],
    ["Angry", { ...both("brow_down", 1.3), ...both("eye_wide", .75), ...both("squint", .4), ...both("sneer", .45), nose_wrinkle: .9, lips_press: .5, frown: .45 }, { pitch: -6 }, "angry: eyebrows pulled down hard together, eyes narrowed, lips pressed, chin down"],
    ["Scream", { jaw_open: 1.2, mouth_stretch: .6, upper_lip_up: .7, lower_lip_down: .5, ...both("squint", .8), ...both("brow_down", 1), ...both("blink", .1), nose_wrinkle: .8 }, { pitch: 6 }, "screaming: mouth wide open showing teeth, eyes squeezed, eyebrows down"],
    ["Disgusted", { ...both("sneer", 1.1), nose_wrinkle: 1.3, ...both("brow_down", .8), ...both("squint", .8), frown: .6, jaw_open: .08 }, { yaw: -9, pitch: 4 }, "disgusted: nose wrinkled, upper lip raised, eyes narrowed"],
    ["Suspicious", { brow_down_L: 1.1, brow_up_R: 1.15, ...both("squint", .8), ...both("blink", .15), lips_press: .5, mouth_left: .35 }, { lookX: 9, yaw: -10 }, "suspicious: one eyebrow raised, the other lowered, eyes narrowed"],
    ["Puffed cheeks", { cheek_puff: 1.25, lips_press: .7, ...both("eye_wide", .8), ...both("brow_up", .5) }, {}, "both cheeks puffed full of air, lips closed, eyes wide"],
    ["Tongue out", { tongue_out: 1.15, jaw_open: .45, ...both("smile", .45), ...both("squint", .4), ...both("brow_up", .3) }, {}, "sticking the tongue out, playful"],
    ["Goofy", { tongue_out: 1, tongue_side: .8, jaw_open: .5, ...both("smile", .5), ...both("eye_wide", 1), ...both("brow_up", .8) }, { cross: 17, roll: 8 }, "a goofy cross-eyed face with the tongue hanging out to one side"],
    ["Pout", { pucker: .6, frown: .85, brow_inner_up: .9, lower_lip_down: -0, cheek_puff: .3 }, { pitch: -8, lookY: 8 }, "pouting like a child, lower lip pushed out, looking up"],
    ["Sleepy", { ...both("blink", .62), ...both("brow_up", .4), jaw_open: .1, frown: .2 }, { pitch: -9, roll: 5 }, "sleepy: eyelids half closed, head sinking"],
  ].map(([name, c, j, say]) => { const p = F.newPose(); for (const k in c) p.c[CI[k]] = c[k]; for (const k in j) p.j[J[k]] = j[k]; return { name, say, pose: p }; });

  /* ---- sliders: [label, control or pair or joint] ---- */
  const ROWS = [
    ["Mouth", [["Smile", "smile*"], ["Corners down", "frown"], ["Open mouth", "jaw_open"], ["Kiss", "pucker"], ["Round O", "funnel"], ["Stretch wide", "mouth_stretch"], ["Slide sideways", "mouth_left"], ["Upper lip up", "upper_lip_up"], ["Lower lip down", "lower_lip_down"], ["Press lips", "lips_press"], ["Jaw sideways", "jaw_side"], ["Jaw forward", "jaw_forward"]]],
    ["Eyes", [["Close", "blink*"], ["Squint", "squint*"], ["Open wide", "eye_wide*"], ["Look sideways", "@lookX", 35], ["Look up / down", "@lookY", 28], ["Cross-eyed", "@cross", 25], ["Pupil size", "pupil_size"]]],
    ["Eyebrows", [["Raise", "brow_up*"], ["Lower", "brow_down*"], ["Raise inner ends", "brow_inner_up"]]],
    ["Cheeks and nose", [["Puff cheeks", "cheek_puff"], ["Lift cheeks", "cheek_raise"], ["Sneer", "sneer*"], ["Wrinkle nose", "nose_wrinkle"]]],
    ["Tongue", [["Stick out", "tongue_out"], ["Sideways", "tongue_side"], ["Up / down", "tongue_up"], ["Wide / narrow", "tongue_wide"], ["Curl tip", "tongue_curl"]]],
    ["Head", [["Turn", "@yaw", 60], ["Nod", "@pitch", 35], ["Tilt", "@roll", 35]]],
    ["Camera", [["Zoom", "@zoom", 2], ["Move sideways", "@panX", .5], ["Move up / down", "@panY", .5]]],
  ];

  /* ---- state ---- */
  const MAXLEN = 120 * FPS, H3 = n => Math.max(124, Math.min(362, 5 + 17 * Math.ceil((n - 5) / 17))); // H3 clip lengths: 5 + 17 x k frames, 15 seconds at most
  let S, cur = 0, sel = 0, playing = false, view = "shot", orbit = null, zoomv = null, mirror = true, dots = true, uid = 1, undo = [], redo = [], hot = -1, act = null;
  const block = (name, say, pose, f, n) => ({ id: uid++, name, say, amt: 1, pose: F.copyPose(pose), f, n });
  const fresh = () => ({ head: 0, shape: F.META.shapes.map(() => 0), len: 124, asp: "1:1", blinks: true, sway: true, who: "the person in <Picture 1>", size: "448", talk: null, fit: [0, 0, 0], blocks: [block("Neutral", PRE[0].say, PRE[0].pose, 0, 18)] });
  const enc = p => ({ c: [...p.c].map(x => +x.toFixed(4)), f: [...p.f].map(x => +x.toFixed(4)), j: [...p.j].map(x => +x.toFixed(4)) });
  const pack = () => JSON.stringify({ app: "h3-face-editor", v: 1, controls: F.META.controls.map(c => c.name), ...S, blocks: S.blocks.map(b => ({ ...b, pose: enc(b.pose) })) });
  function unpack(t) {
    const d = JSON.parse(t); if (d.app !== "h3-face-editor" || !Array.isArray(d.blocks) || !d.blocks.length) throw new Error("This is not a face editor project.");
    const s = fresh();
    for (const k of ["asp", "who", "size"]) if (typeof d[k] === "string") s[k] = d[k];
    for (const k of ["blinks", "sway"]) s[k] = !!d[k];
    if (d.talk && typeof d.talk.text === "string" && Array.isArray(d.talk.words)) {
      const k = d.talk, wd = k.words.filter(w => w && Array.isArray(w.s) && w.s.length).map(w => ({ w: String(w.w || ""), s: w.s.filter(q => q[0] in Lip.PI).map(q => [q[0], +q[1] || 0, +q[2] || 0]) })).filter(w => w.s.length);
      s.talk = { text: k.text, words: wd, start: clamp(+k.start || 0, 0, 60), amt: clamp(+k.amt || 1, 0, 1.5), rate: clamp(+k.rate || 1, .6, 1.6), clip: k.clip ? String(k.clip) : null };
    }
    s.head = clamp(d.head | 0, 0, F.META.heads.length - 1); s.len = d.len >= 60 && d.len <= MAXLEN ? Math.round(d.len) : 124; s.shape = s.shape.map((_, i) => clamp(+d.shape?.[i] || 0, -1.5, 1.5)); s.fit = [1.5, .5, .5].map((m, i) => clamp(+d.fit?.[i] || 0, -m, m));
    s.blocks = d.blocks.map(b => {
      const p = F.newPose(); (d.controls || []).forEach((n, i) => { if (n in CI) p.c[CI[n]] = +b.pose.c[i] || 0; });
      p.f.forEach((_, i) => p.f[i] = +b.pose.f[i] || 0); p.j.forEach((_, i) => p.j[i] = +b.pose.j[i] || 0);
      return { ...block(String(b.name), String(b.say || ""), p, b.f | 0, Math.max(1, b.n | 0)), amt: +b.amt || 1 };
    });
    return s;
  }
  const keep = () => { undo.push(pack()); if (undo.length > 120) undo.shift(); redo = []; };
  const store = () => { track(); if (HOST) { window.FaceApp && FaceApp.onChange && FaceApp.onChange(); return; } try { localStorage.setItem("h3face", pack()); } catch { } };
  function restore(t) { S = unpack(t); if (sel >= S.blocks.length) sel = S.blocks.length - 1; cur = Math.min(cur, S.len - 1); headChanged(); sync(); }

  /* ---- pose over time ---- */
  const eff = b => { if (b.amt === 1) return b.pose; const p = F.copyPose(b.pose); for (const k of ["c", "f"]) for (let i = 0; i < p[k].length; i++) p[k][i] *= b.amt; return p; };
  const at = t => S.blocks.findIndex(b => t >= b.f && t < b.f + b.n);
  function poseAt(t) {
    const B = S.blocks; let i = B.findIndex(b => t < b.f + b.n);
    if (i < 0) return eff(B[B.length - 1]); if (t >= B[i].f || i === 0) return eff(B[i]);
    const a = B[i - 1], e = a.f + a.n - 1; return F.mixPose(eff(a), eff(B[i]), smooth((t - e) / (B[i].f - e)));
  }
  const PULSE = [.25, .75, 1, .85, .45, .15];
  function partPose(p, i) { const t = p.f + i, last = p.cut - 1; if (t <= last) return finalPose(t); const k = TR; TR = null; const q = finalPose(Math.min(t, S.len - 1)), z = F.copyPose(q); TR = k; if (!k) return q; const e = finalPose(last), w = Math.min(1, (t - last) / 4); return F.mixPose(e, z, w); }
  function finalPose(t) { // what the video shows: the faces plus the optional natural blinks and small movement
    const p = F.copyPose(poseAt(t));
    if (S.sway) { const s = t / FPS; p.j[J.yaw] += 1.3 * Math.sin(s * 1.3 + .4) + .6 * Math.sin(s * 2.9); p.j[J.pitch] += .8 * Math.sin(s * 1.7 + 1) + .4 * Math.sin(s * 3.7); p.j[J.roll] += .7 * Math.sin(s * 1.1 + 2); }
    if (S.blinks) {
      const k = Math.floor((t - 30) / 76), t0 = 30 + k * 76 + (k * 37 % 19), a = k >= 0 ? PULSE[t - t0] : 0;
      if (a) { const m = poseAt(t0 + 2), L = CI.blink_L, R = CI.blink_R; if (m.c[L] < .25 && m.c[R] < .25 && m.c[CI.eye_wide_L] < .6) { p.c[L] = Math.max(p.c[L], a); p.c[R] = Math.max(p.c[R], a); } }
    }
    return speakInto(p, t);
  }

  /* ---- talking: the voice moves the mouth on top of the faces ---- */
  const clips = new Map(); let TR = null, trKey = "", tab = "faces";
  const HUSH = Object.entries({ jaw_open: .92, pucker: .9, funnel: .9, mouth_stretch: .85, lips_press: .95, upper_lip_up: .75, lower_lip_down: .85, tongue_out: 1, tongue_side: 1, tongue_up: 1, tongue_wide: 1, tongue_curl: 1, cheek_puff: .97, frown: .35, mouth_left: .4, smile_L: .35, smile_R: .35, sneer_L: .3, sneer_R: .3 }).map(([n, v]) => [CI[n], v]);
  const TUCK = F.drag(F.newPose(), ["lower lip mid", "lower lip L", "lower lip R"].filter(n => n in F.HI).map(n => ({ i: F.HI[n], d: [0, .0065, -.0075] })), true); // lower lip under the teeth, for F and V
  const LOW = F.META.free.map((r, i) => r === "lower" ? i : -1).filter(i => i >= 0);
  function track() { const k = S.talk; if (!k || !k.words.length) { TR = null; trKey = ""; return; } const c = clips.get(k.clip), key = JSON.stringify([k.words, k.start, S.len, k.clip, !!c]); if (key === trKey) return; trKey = key; TR = Lip.track(k.words, S.len, FPS, k.start, c ? c.loud : null); }
  function speakInto(p, t) {
    if (!TR || !TR.out[t]) return p; const w = TR.own[t], o = TR.out[t], a = S.talk.amt; if (w < .01) return p;
    for (const [i, v] of HUSH) p.c[i] *= 1 - v * w; for (const i of LOW) p.f[i] *= 1 - .7 * w;
    Lip.CH.forEach((n, i) => { const v = o[i] * (n === "lips_press" || n === "tuck" ? 1 : a); if (!v) return; if (n === "tuck") { for (let k = 0; k < p.c.length; k++) p.c[k] += TUCK.c[k] * v; for (let k = 0; k < p.f.length; k++) p.f[k] += TUCK.f[k] * v; } else if (n === "smile") { p.c[CI.smile_L] += v; p.c[CI.smile_R] += v; } else p.c[CI[n]] += v; });
    for (const [i] of HUSH) { const [lo, hi] = F.limits(i); p.c[i] = clamp(p.c[i], lo, hi); }
    const shut = clamp(o[Lip.CX.lips_press] / .6, 0, 1); if (shut > .02) F.seal(p, shut * w); // M, B, P: the lips really meet, whatever the face is doing
    return p;
  }

  /* ---- picture ---- */
  const pic = $("#pic"), over = $("#over"), px = pic.getContext("2d"), ox = over.getContext("2d"), box = $("#box");
  const ratio = () => { const [a, b] = S.asp.split(":"); return a / b; };
  let cam = null, shown = null;
  function layout() {
    const r = $("#wrap").getBoundingClientRect(), W = r.width - 24, H = r.height - 12, a = ratio(), w = Math.max(80, Math.floor(Math.min(W, H * a))), h = Math.floor(w / a), d = window.devicePixelRatio || 1;
    box.style.width = w + "px"; box.style.height = h + "px"; for (const c of [pic, over]) { c.width = Math.round(w * d); c.height = Math.round(h * d); } dirty = true;
  }
  const fitted = p => { if (!S.fit.some(x => x)) return p; const q = F.copyPose(p); q.j[J.zoom] += S.fit[0]; q.j[J.panX] += S.fit[1]; q.j[J.panY] += S.fit[2]; return q; }; // same size and place for every face
  let guide = null, seeGuide = false; // your own picture, only to line things up: never part of the video
  function draw() {
    const live = playing, p = live ? finalPose(Math.floor(cur)) : F.copyPose(poseAt(cur)); if (!live && tab === "talk") speakInto(p, Math.floor(cur)); shown = p;
    let q = fitted(p); const p1 = q;
    if (zoomv && !live) { // editing close-up: centre on the eyes or the mouth, not part of the video
      q = F.copyPose(p1); const m = view === "eyes" ? [0, .305, .115] : [0, .228, .125], w = F.headPoint(p, m), c0 = F.camera(p1.j, ratio(), orbit), s = F.project(c0, w);
      q.j[J.zoom] += zoomv; q.j[J.panX] = (q.j[J.panX]) * 1 - 0; const c1 = F.camera(q.j, ratio(), orbit), s1 = F.project(c1, w); q.j[J.panX] -= s1[0] - .5; q.j[J.panY] += s1[1] - .5; void s;
    }
    const r = F.render(q, pic.width * 2, pic.height * 2, live ? null : orbit); cam = r.cam;
    px.imageSmoothingQuality = "high"; px.drawImage(r.canvas, 0, 0, pic.width, pic.height); if (guide && seeGuide && view === "shot") { const k = Math.max(pic.width / guide.width, pic.height / guide.height), gw = guide.width * k, gh = guide.height * k; px.globalAlpha = .5; px.drawImage(guide, (pic.width - gw) / 2, (pic.height - gh) / 2, gw, gh); px.globalAlpha = 1; } points(p);
  }
  const COLR = { mouth: "#f2c06a", jaw: "#f2c06a", tongue: "#e5895f", brows: "#6fd3df", eyes: "#6fd3df", gaze: "#ffffff", cheeks: "#5ccf8a", nose: "#c9a5f2", tilt: "#c9a5f2" };
  let spots = [];
  function points(p) {
    const w = over.width, h = over.height, d = window.devicePixelRatio || 1; ox.clearRect(0, 0, w, h); spots = []; if (!dots || playing || (tab === "talk" && TR)) return;
    const up = F.at(F.HI["upper lip mid"]), lo = F.at(F.HI["lower lip mid"]), gap = Math.hypot(up[0] - lo[0], up[1] - lo[1], up[2] - lo[2]), open = p.c[CI.tongue_out] > .15 || gap > .026;
    const eye = F.tr(cam.R), cpos = F.app(eye, [0, 0, cam.dist]).map((x, i) => x + F.AIM[i]);
    for (const k of F.handles) {
      if (k.region === "tongue" && !open) continue;
      if (k.region === "gaze" && p.c[CI["blink_" + k.name.slice(-1)]] > .55) continue;
      const v = F.at(k.i), n = F.normalAt(k.i), e = cpos.map((x, i) => x - v[i]), l = Math.hypot(...e); if ((n[0] * e[0] + n[1] * e[1] + n[2] * e[2]) / l < (k.region === "tongue" ? -.6 : .02)) continue;
      const s = F.project(cam, v); spots.push({ i: k.i, k, x: s[0] * w, y: s[1] * h, z: s[2], name: k.name, region: k.name === "nose tip" ? "nose" : k.region });
    }
    const s = F.project(cam, F.headPoint(p, [0, .428, .03])); spots.push({ i: 1000, x: s[0] * w, y: s[1] * h, z: s[2], name: "tilt head", region: "tilt" });
    for (const s of spots) {
      const on = s.i === hot, r = (on ? 7.5 : s.region === "nose" || s.region === "tilt" ? 6 : 4.6) * d;
      ox.beginPath(); ox.arc(s.x, s.y, r, 0, 7); ox.fillStyle = COLR[s.region]; ox.globalAlpha = on ? 1 : .92; ox.fill(); ox.globalAlpha = 1; ox.lineWidth = 1.6 * d; ox.strokeStyle = on ? "#fff" : "rgba(0,0,0,.75)"; ox.stroke();
      if (on) { const t = LABEL(s.name); ox.font = `600 ${13 * d}px Inter,sans-serif`; const tw = ox.measureText(t).width, tx = clamp(s.x + 14 * d, 0, w - tw - 16 * d), ty = clamp(s.y - 26 * d, 4 * d, h - 30 * d); ox.fillStyle = "rgba(10,12,15,.9)"; ox.beginPath(); ox.roundRect(tx, ty, tw + 14 * d, 23 * d, 6 * d); ox.fill(); ox.fillStyle = "#f3eddd"; ox.fillText(t, tx + 7 * d, ty + 16 * d); }
    }
  }
  const LABEL = n => n === "nose tip" ? "Turn the head" : n === "tilt head" ? "Tilt the head" : n.startsWith("pupil") ? "Look around" : (n[0].toUpperCase() + n.slice(1)).replace(/ [LR]$/, "").replace("outer", "outer end").replace("inner", "inner end").replace(/^Brow/, "Eyebrow").replace("lip mid", "lip").replace(/ mid$/, "");

  /* ---- editing the current face ---- */
  function target() { // the block under the playhead, or a new one made there
    let i = at(cur); if (i < 0) { const b = block("My face", "", poseAt(cur), cur, 10); i = place(b); } sel = i; const b = S.blocks[i];
    if (b.amt !== 1) { b.pose = F.copyPose(eff(b)); b.amt = 1; } return b;
  }
  const custom = b => { if (PRE.some(p => p.name === b.name)) { b.name = b.name === "Neutral" ? "My face" : "My " + b.name.toLowerCase(); } b.say = ""; };
  const GAP = 5, MIN = 3;
  function place(b) { // put a block into the timeline; the others make room
    const B = S.blocks, k = B.findIndex(o => b.f >= o.f && b.f < o.f + o.n);
    if (k >= 0) { const o = B[k], left = b.f - o.f - GAP; if (left >= 8) o.n = left; else b.f = o.f + o.n + GAP; }
    B.push(b); settle(b); return B.indexOf(b);
  }
  function settle(pin) { // keep order, gaps and the end of the video
    const B = S.blocks; B.sort((a, c) => a.f - c.f || (a === pin ? 1 : -1)); if (B[0].f < 0) B[0].f = 0;
    for (let i = 1; i < B.length; i++) B[i].f = Math.max(B[i].f, B[i - 1].f + B[i - 1].n + GAP);
    let end = S.len; for (let i = B.length - 1; i >= 0; i--) { const b = B[i]; if (b.f + b.n > end) { b.f = end - b.n; if (b.f < 0) { b.n = Math.max(MIN, b.n + b.f); b.f = 0; } } end = b.f - GAP; }
    for (let i = 1; i < B.length; i++) { const lim = B[i - 1].f + B[i - 1].n + 1; if (B[i].f < lim) { const e = Math.max(lim + 1, B[i].f + B[i].n); B[i].f = lim; B[i].n = e - lim; } }
    while (B.length > 1 && B[B.length - 1].f >= S.len) B.pop();
  }
  function applyPreset(k) {
    keep(); const b = target(), zoom = [...b.pose.j].slice(6); b.pose = F.copyPose(PRE[k].pose); zoom.forEach((x, i) => b.pose.j[6 + i] = x); b.name = PRE[k].name; b.say = PRE[k].say; sync();
  }
  function insertPreset(k, f) { keep(); const j = poseAt(clamp(f, 0, S.len - 1)).j, b = block(PRE[k].name, PRE[k].say, PRE[k].pose, clamp(f, 0, S.len - 18), 18); for (let i = 6; i < 9; i++) b.pose.j[i] = j[i]; sel = place(b); cur = S.blocks[sel].f + Math.floor(S.blocks[sel].n / 2); sync(); }
  const nextFree = () => { const b = S.blocks[Math.max(0, at(cur) < 0 ? sel : at(cur))]; return b.f + b.n + 10; };

  /* ---- dragging on the picture ---- */
  const local = e => { const r = over.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * over.width, (e.clientY - r.top) / r.height * over.height]; };
  const nearest = (x, y) => { const d = window.devicePixelRatio || 1; let b = null, bd = 17 * d; for (const s of spots) { const q = Math.hypot(s.x - x, s.y - y); if (q < bd) { bd = q; b = s; } } return b; };
  over.addEventListener("pointerdown", e => {
    if (playing) { stopPlay(); return; } const [x, y] = local(e), s = nearest(x, y); over.setPointerCapture(e.pointerId);
    if (!s) { act = { kind: "orbit", x, y, o: orbit || { yaw: 0, pitch: 0 } }; return; }
    keep(); const b = target(); custom(b); act = { kind: "pt", s, x, y, p0: F.copyPose(b.pose), b, cam, moved: false }; hot = s.i; dirty = true;
  });
  over.addEventListener("pointermove", e => {
    const [x, y] = local(e);
    if (!act) { const s = nearest(x, y), h = s ? s.i : -1; if (h !== hot) { hot = h; over.style.cursor = s ? "grab" : "default"; dirty = true; } return; }
    const dx = x - act.x, dy = y - act.y;
    if (act.kind === "orbit") { orbit = { yaw: clamp(act.o.yaw + dx / over.width * 200, -100, 100), pitch: clamp(act.o.pitch + dy / over.height * 120, -50, 50) }; if (Math.hypot(orbit.yaw, orbit.pitch) < 1) orbit = null; view = zoomv ? view : orbit ? "free" : "shot"; marks(); dirty = true; return; }
    act.moved = true; act.dx = dx; act.dy = dy; dirty = true;
  });
  function moveDrag() { // runs once per screen frame
    if (!act || act.kind !== "pt" || !act.moved) return; const { s, p0, b, cam: c, dx, dy } = act, H = over.height;
    if (s.region === "nose" || s.region === "tilt") {
      const p = F.copyPose(p0); if (s.region === "nose") { p.j[J.yaw] = clamp(p0.j[J.yaw] + dx / H * 150 / Math.pow(2, zoomv || 0), -60, 60); p.j[J.pitch] = clamp(p0.j[J.pitch] - dy / H * 130 / Math.pow(2, zoomv || 0), -35, 35); } else p.j[J.roll] = clamp(p0.j[J.roll] + dx / H * 120, -35, 35);
      b.pose = p; return;
    }
    const m = s.z / c.f * 2 / H, w = F.app(F.tr(c.R), [dx * m, -dy * m, 0]), d = F.app(F.tr(F.headRot(p0)), w); // metres, head space
    if (s.region === "gaze") { const p = F.copyPose(p0), k = 57.3 / .0135; p.j[J.lookX] = clamp(p0.j[J.lookX] + d[0] * k, -35, 35); p.j[J.lookY] = clamp(p0.j[J.lookY] + d[1] * k, -28, 28); b.pose = p; return; }
    const front = !orbit || Math.abs(orbit.yaw) < 30;
    if (s.region === "tongue" && front && d[1] < 0) d[2] += -d[1] * 2.4; // pulling the tongue down from the front brings it out over the lip
    const l = Math.hypot(...d), cap = s.region === "tongue" ? .04 : .03; if (l > cap) d.forEach((v, i) => d[i] = v * cap / l);
    const mv = [{ i: s.i, d }]; if (mirror) { const o = s.name.endsWith(" L") ? s.name.slice(0, -1) + "R" : s.name.endsWith(" R") ? s.name.slice(0, -1) + "L" : null; if (o && F.HI[o] !== undefined) mv.push({ i: F.HI[o], d: [-d[0], d[1], d[2]] }); }
    b.pose = F.drag(p0, mv, mirror);
    if (s.region === "tongue") b.pose.c[CI.jaw_open] = Math.max(p0.c[CI.jaw_open], Math.min(.45, b.pose.c[CI.tongue_out] * .42)); // room for the tongue
  }
  const endDrag = () => { if (act) { if (act.kind === "pt" && !act.moved) undo.pop(); const pt = act.kind === "pt"; act = null; if (pt) sync(); } };
  over.addEventListener("pointerup", endDrag); over.addEventListener("pointercancel", endDrag);
  over.addEventListener("pointerleave", () => { if (!act && hot !== -1) { hot = -1; dirty = true; } });
  const setView = v => { view = v; orbit = v === "side" ? { yaw: 48, pitch: 0 } : null; zoomv = v === "eyes" || v === "mouth" ? 1.45 : null; marks(); refresh(); };
  $$("[data-v]").forEach(b => b.onclick = () => setView(b.dataset.v));
  function marks() { $$("[data-v]").forEach(b => b.classList.toggle("on", b.dataset.v === view)); }

  /* ---- panels ---- */
  const thumb = (cv, p, s = 96) => { cv.width = cv.height = s; const c = cv.getContext("2d"); c.imageSmoothingQuality = "high"; c.drawImage(F.render(p, s * 2, s * 2).canvas, 0, 0, s, s); };
  const close = p => { const q = F.copyPose(p); q.j[J.zoom] = .72; q.j[J.panX] = 0; q.j[J.panY] = .03; return q; };
  F.META.heads.forEach((h, i) => { const b = el("button", "tile"); b.append(el("canvas")); b.title = b.ariaLabel = h.name; b.onclick = () => { keep(); S.head = i; headChanged(); sync(); }; $("#heads").append(b); });
  const ghost = $("#ghost");
  PRE.forEach((p, k) => {
    const b = el("button", "tile"), plus = el("i", "", "+"); plus.title = "Add after this face"; b.append(el("canvas"), el("span", "", p.name), plus); $("#faces").append(b); let d = null;
    b.addEventListener("pointerdown", e => { d = { x: e.clientX, y: e.clientY, go: false, plus: e.target === plus }; b.setPointerCapture(e.pointerId); });
    b.addEventListener("pointermove", e => {
      if (!d) return; if (!d.go && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 7) { d.go = true; const c = el("canvas"); ghost.replaceChildren(c); c.width = c.height = 96; c.getContext("2d").drawImage(b.querySelector("canvas"), 0, 0); ghost.style.display = "block"; }
      if (d.go) { ghost.style.left = e.clientX + "px"; ghost.style.top = e.clientY + "px"; }
    });
    b.addEventListener("pointerup", e => {
      if (!d) return; const q = d; d = null; ghost.style.display = "none"; if (!q.go) { b.dataset.done = "1"; q.plus ? insertPreset(k, nextFree()) : applyPreset(k); return; }
      b.dataset.done = "1"; const r = line.getBoundingClientRect(); if (e.clientY > r.top - 30 && e.clientX > r.left && e.clientX < r.right) insertPreset(k, Math.round((e.clientX - r.left) / r.width * S.len));
    });
    b.addEventListener("pointercancel", () => { d = null; ghost.style.display = "none"; });
    b.addEventListener("click", () => { if (b.dataset.done) { delete b.dataset.done; return; } applyPreset(k); }); // keyboard
  });
  function headChanged() {
    F.META.heads.forEach((_, i) => { F.setHead(i, S.shape.map(() => 0)); const t = $("#heads").children[i]; thumb(t.firstChild, close(PRE[0].pose), 72); t.classList.toggle("on", i === S.head); });
    F.setHead(S.head, S.shape); PRE.forEach((p, i) => thumb($("#faces").children[i].firstChild, close(p.pose))); dirty = true;
  }
  let thumbTimer = 0; const headSoon = () => { F.setHead(S.head, S.shape); dirty = true; clearTimeout(thumbTimer); thumbTimer = setTimeout(() => { headChanged(); sync(); }, 180); };
  const slider = (label, lo, hi, get, set) => {
    const r = el("label", "row"), i = el("input"), o = el("output"); i.type = "range"; i.min = lo; i.max = hi; i.step = (hi - lo) / 200; r.append(el("span", "", label), i, o); let live = false;
    i.addEventListener("input", () => { if (!live) { keep(); live = true; } set(+i.value); show(); dirty = true; }); i.addEventListener("change", () => { live = false; sync(); });
    i.addEventListener("dblclick", () => { keep(); set(0); sync(); }); r.title = "Double-click the slider to reset it";
    const show = () => { const v = get(); if (document.activeElement !== i || Math.abs(+i.value - v) > (hi - lo) / 150) i.value = v; const k = hi > 3 ? v.toFixed(0) + "°" : Math.round(v * 100) + ""; o.textContent = k === "-0" ? "0" : k; r.classList.toggle("set", Math.abs(v) > (hi - lo) / 300); }; r.show = show; return r;
  };
  const shapeRows = F.META.shapes.map((s, i) => { const r = slider(s.name, -1.5, 1.5, () => S.shape[i], v => { S.shape[i] = v; headSoon(); }); $("#shape").append(r); return r; });
  let tuneRows = [];
  function buildTune() {
    const host = $("#sliders"); host.replaceChildren(); tuneRows = [];
    const cur_ = () => poseAt(cur), edit = fn => { const b = target(); custom(b); fn(b.pose); };
    for (const [title, rows] of ROWS) {
      host.append(el("h2", "", title));
      for (const [label, key, r] of rows) {
        const mk = (lb, get, set, lo, hi) => { const s = slider(lb, lo, hi, get, set); host.append(s); tuneRows.push(s); };
        if (key[0] === "@") { const j = J[key.slice(1)]; mk(label, () => cur_().j[j], v => edit(p => p.j[j] = v), key === "@cross" ? 0 : key === "@zoom" ? -.6 : -r, r); }
        else if (key.endsWith("*")) {
          const L = CI[key.slice(0, -1) + "_L"], R = CI[key.slice(0, -1) + "_R"]; // the subject's right is on the left of the picture
          if (mirror) mk(label, () => (cur_().c[L] + cur_().c[R]) / 2, v => edit(p => p.c[L] = p.c[R] = v), 0, 1.3);
          else { mk(label + " (left)", () => cur_().c[R], v => edit(p => p.c[R] = v), 0, 1.3); mk(label + " (right)", () => cur_().c[L], v => edit(p => p.c[L] = v), 0, 1.3); }
        } else { const i = CI[key], [lo, hi] = F.limits(i); mk(label, () => cur_().c[i], v => edit(p => p.c[i] = v), lo, hi); }
      }
    }
    const a = slider("Strength", 0, 1.5, () => { const i = at(cur); return i < 0 ? 1 : S.blocks[i].amt; }, v => { const i = at(cur); if (i >= 0) S.blocks[i].amt = v; }), base = a.show; a.show = () => { base(); const off = at(cur) < 0; a.querySelector("input").disabled = off; a.style.opacity = off ? .4 : 1; }; $("#amt").replaceChildren(a); tuneRows.push(a);
  }

  /* ---- talk panel ---- */
  const tmsg = (t, bad) => { $("#tmsg").textContent = t; $("#tmsg").className = bad ? "bad" : ""; };
  const b64 = u => { let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }, unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function addClip(bytes, name, id) { // decode a sound file once: full quality for playback and export, 16 kHz for the lips
    let buf; try { buf = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(bytes.slice().buffer); } catch { throw new Error("This file has no sound this browser can read. Try an MP3 or WAV."); }
    const n = Math.max(1, Math.min(Math.ceil(buf.duration * Lip.SR), 121 * Lip.SR)), o = new OfflineAudioContext(1, n, Lip.SR), s = o.createBufferSource(); s.buffer = buf; s.connect(o.destination); s.start(); const pcm = (await o.startRendering()).getChannelData(0);
    id = id || "v" + Date.now().toString(36); clips.set(id, { id, name, bytes, buf, pcm, dur: buf.duration, loud: Lip.loud(pcm) }); return id;
  }
  const talk = () => S.talk || (S.talk = { text: "", words: [], start: .3, amt: 1, rate: 1, clip: null });
  const voiceOf = () => S.talk && clips.get(S.talk.clip);
  function fitLen(end) { // the video grows to hold the voice; a long one shrinks back when nothing is left out there
    const size = s => [124, 192, 243, 362].find(n => n / FPS >= s - .15) || Math.min(MAXLEN, Math.ceil((s + .25) * FPS)), need = size(end), last = Math.max(0, ...S.blocks.map(b => b.f + b.n));
    if (need > S.len) S.len = need; else if (S.len > 362) { S.len = Math.min(S.len, Math.max(need, size(last / FPS))); cur = Math.min(cur, S.len - 1); }
  }
  function relip() { // words and voice -> timed sounds
    const k = S.talk; if (!k) { tmsg(""); fitLen(0); return sync(); } const c = clips.get(k.clip), W = Lip.read(k.text); let note = "", bad = false;
    if (c && W.length) {
      c.ft = c.ft || Lip.hear(c.pcm); const m = Lip.match(c.ft, W); if (!m) { k.words = []; note = "There are more words than this recording can hold. Check the text."; bad = true; }
      else { k.words = m.words; const free = Lip.listen(c.ft), gap = free.score - m.score; bad = gap > GAPMAX; note = bad ? "These words do not seem to match the recording. Check the text, or clear it to follow the sound only." : `${W.length} words matched to the voice.`; }
    } else if (c) { c.ft = c.ft || Lip.hear(c.pcm); k.words = Lip.listen(c.ft).words; note = "The mouth follows your recording. Type the same words to make it sharper."; }
    else { k.words = Lip.speak(W, k.rate); note = W.length ? `${W.length} words. Add a voice file to match a real recording.` : ""; }
    if (!k.words.length && !c && !k.text.trim()) { S.talk = null; fitLen(0); }
    else if (k.words.length) { const w = k.words[k.words.length - 1], end = k.start + (c ? c.dur : w.s[w.s.length - 1][2] + .3); fitLen(end); const ps = parts(); if (ps.length > 1) note += ` The whole video is ${clockOf(S.len)}. H3 makes 15 seconds at a time, so Export saves it in ${ps.length} parts, cut at pauses.`; if (end > MAXLEN / FPS + .3) { note += " Only the first two minutes are used."; bad = true; } }
    tmsg(note, bad); sync();
  }
  const clockOf = f => { const s = Math.round(f / FPS); return s < 60 ? s + " seconds" : `${s / 60 | 0}:${String(s % 60).padStart(2, "0")}`; };
  /* long videos: cut into clips H3 can make, each cut in the longest quiet moment available */
  function parts() {
    const k = S.talk, W = k ? k.words : [], gaps = []; for (let i = 1; i < W.length; i++) { const a = W[i - 1].s[W[i - 1].s.length - 1][2] + k.start, b = W[i].s[0][1] + k.start; if (b - a > .1) gaps.push([a * FPS, b * FPS]); }
    const o = []; let f = 0; while (S.len - f > 362) { let best = null; for (const [a, b] of gaps) { const c = Math.round((a + b) / 2), n = c - f; if (n < 110 || n > 362 || S.len - c < 40) continue; const v = Math.min(b - a, 24) + n / 8 - (H3(n) - n) * .1; if (!best || v > best.v) best = { v, c }; } const c = best ? best.c : f + 362; o.push({ f, cut: c, n: H3(c - f) }); f = c; }
    o.push({ f, cut: S.len, n: H3(S.len - f) }); return o;
  }
  const GAPMAX = 1.1;
  let sayTimer = 0, saying = false; $("#say").addEventListener("input", e => { if (!saying) { keep(); saying = true; } talk().text = e.target.value; clearTimeout(sayTimer); sayTimer = setTimeout(() => { saying = false; relip(); }, 450); });
  /* the voice file stays in the browser's own storage, so a reload keeps even a long WAV */
  const voiceStore = (mode, f) => new Promise((ok, no) => { const r = indexedDB.open("h3face", 1); r.onupgradeneeded = () => r.result.createObjectStore("voice"); r.onerror = () => no(r.error); r.onsuccess = () => { const db = r.result, x = db.transaction("voice", mode), q = f(x.objectStore("voice")); x.oncomplete = () => { db.close(); ok(q.result); }; x.onerror = x.onabort = () => { db.close(); no(x.error); }; }; });
  const keepVoice = async () => { if (HOST) return; const c = voiceOf(); try { await voiceStore("readwrite", s => c ? s.put({ id: c.id, name: c.name, bytes: c.bytes }, "now") : s.delete("now")); localStorage.removeItem("h3face_voice"); } catch { try { if (c && c.bytes.length < 3e6) localStorage.setItem("h3face_voice", JSON.stringify({ id: c.id, name: c.name, data: b64(c.bytes) })); } catch { } } };
  const bringVoice = async () => { if (HOST) return; const want = S.talk && S.talk.clip; if (!want || clips.has(want)) return; let v = null; try { v = await voiceStore("readonly", s => s.get("now")); } catch { } if (!v || v.id !== want) try { const o = JSON.parse(localStorage.getItem("h3face_voice") || "null"); v = o && { ...o, bytes: unb64(o.data) }; } catch { } if (v && v.id === want) { try { await addClip(v.bytes, v.name, v.id); } catch { } sync(); } };
  async function useVoice(bytes, name, text) { tmsg("Listening..."); await new Promise(r => setTimeout(r, 30)); try { const id = await addClip(bytes, name); keep(); const k = talk(); k.clip = id; if (text !== undefined) k.text = text; relip(); keepVoice(); } catch (e) { tmsg(e.message, true); } }
  $("#voice").onclick = () => $("#vfile").click(); $("#vfile").onchange = async e => { const f = e.target.files[0]; e.target.value = ""; if (f) await useVoice(new Uint8Array(await f.arrayBuffer()), f.name, S.talk && !voiceOf() ? undefined : ""); }; // words typed before the first recording stay
  $("#sample").onclick = () => useVoice(unb64(SAMPLE_VOICE.data), SAMPLE_VOICE.name, SAMPLE_VOICE.text);
  $("#novoice").onclick = () => { if (!S.talk) return; keep(); S.talk.clip = null; relip(); keepVoice(); }; $("#notalk").onclick = () => { if (!S.talk) return; stopPlay(); keep(); S.talk = null; relip(); keepVoice(); };
  const talkRows = [slider("Movement", 0, 1.5, () => S.talk ? S.talk.amt : 1, v => talk().amt = v), slider("Start at", 0, 5, () => S.talk ? S.talk.start : 0, v => { talk().start = v; track(); }), slider("Speed", .6, 1.6, () => S.talk ? S.talk.rate : 1, v => { talk().rate = v; if (!voiceOf()) { S.talk.words = Lip.speak(Lip.read(S.talk.text), v); track(); } })];
  talkRows.forEach(r => $("#talkrows").append(r)); talkRows[1].show = (f => () => { f(); talkRows[1].querySelector("output").textContent = (S.talk ? S.talk.start : 0).toFixed(1) + " s"; })(talkRows[1].show);
  function talkPanel() { const k = S.talk, c = voiceOf(); if (!saying) $("#say").value = k ? k.text : ""; $("#vname").textContent = c ? `${c.name}, ${c.dur.toFixed(1)} s` : k && k.clip ? "The voice file is missing. Add it again." : "No voice yet"; $("#novoice").hidden = !c; $("#notalk").hidden = !k; talkRows.forEach(r => { r.show(); r.querySelector("input").disabled = !k; r.style.opacity = k ? 1 : .4; }); talkRows[2].hidden = !!c; }

  /* ---- timeline ---- */
  const line = $("#line"), blks = $("#blks"), pc = f => f / S.len * 100 + "%";
  function timeline() {
    const t = $("#ticks"); t.replaceChildren(); for (let s = 0; s * FPS < S.len; s++) { if (S.len > 1500 && s % 2) continue; const e = el("span", "", s + "s"); e.style.left = pc(s * FPS); t.append(e); }
    blks.replaceChildren(); S.blocks.forEach((b, i) => {
      const e = el("div", "blk" + (i === sel ? " sel" : "")), c = el("canvas"); e.style.left = pc(b.f); e.style.width = pc(b.n); thumb(c, close(eff(b)), 72); e.append(c, el("span", "", b.name), el("u"), el("u")); e.title = b.name; blks.append(e);
      e.addEventListener("pointerdown", ev => { ev.stopPropagation(); stopPlay(); e.setPointerCapture(ev.pointerId); const r = line.getBoundingClientRect(), us = e.querySelectorAll("u"); tl = { b, x: ev.clientX, r, f: b.f, n: b.n, part: ev.target === us[0] ? "l" : ev.target === us[1] ? "r" : "m", went: false, at: Math.round((ev.clientX - r.left) / r.width * S.len) }; });
      e.addEventListener("pointermove", ev => {
        if (!tl || tl.b !== b) return; const d = Math.round((ev.clientX - tl.x) / tl.r.width * S.len); if (!tl.went && Math.abs(ev.clientX - tl.x) < 4) return; if (!tl.went) { keep(); tl.went = true; }
        const k = S.blocks.indexOf(b), lo = k ? S.blocks[k - 1].f + S.blocks[k - 1].n + 2 : 0, hi = k < S.blocks.length - 1 ? S.blocks[k + 1].f - 2 : S.len;
        if (tl.part === "m") b.f = clamp(tl.f + d, lo, hi - b.n); else if (tl.part === "l") { const f = clamp(tl.f + d, lo, tl.f + tl.n - MIN); b.f = f; b.n = tl.f + tl.n - f; } else b.n = clamp(tl.n + d, MIN, hi - b.f);
        e.style.left = pc(b.f); e.style.width = pc(b.n); paths(); sel = k; cur = clamp(cur, b.f, b.f + b.n - 1); headline(); dirty = true;
      });
      e.addEventListener("pointerup", () => { if (!tl) return; if (!tl.went) { sel = S.blocks.indexOf(b); cur = clamp(tl.at, b.f, b.f + b.n - 1); } tl = null; sync(); });
    }); lane(); paths(); headline();
  }
  let wl = null;
  function lane() { // the voice under the faces: its loudness, and every word where it is spoken
    const k = S.talk, on = !!(k && k.words.length), was = document.body.classList.contains("talking"); document.body.classList.toggle("talking", on); if (on !== was) layout(); const host = $("#words"); host.replaceChildren(); if (!on) return;
    const cv = $("#wave"), r = cv.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 16000 / Math.max(1, r.width)); cv.width = Math.max(1, r.width * d); cv.height = Math.max(1, r.height * d); const x = cv.getContext("2d"), c = clips.get(k.clip);
    if (c) { x.fillStyle = "#2b7f8b"; for (let i = 0; i < cv.width; i += 2 * d) { const t = i / cv.width * S.len / FPS - k.start, v = t < 0 ? 0 : c.loud[Math.round(t * 100)] || 0, h = Math.max(d, v * cv.height * .8); if (t >= 0 && t < c.dur) x.fillRect(i, (cv.height - h) / 2, 1.2 * d, h); } }
    const px_ = r.width / (S.len / FPS), put = (e, w) => { const a = w.s[0][1] + k.start, b = w.s[w.s.length - 1][2] + k.start; e.style.left = a / S.len * FPS * 100 + "%"; e.style.width = Math.max(3, (b - a) * px_ - 1) + "px"; };
    k.words.forEach((w, i) => {
      const e = el("div", "wd", w.w); e.title = w.w ? `${w.w}: drag to move, drag an edge to stretch` : "Drag to move"; put(e, w); host.append(e);
      e.addEventListener("pointerdown", ev => { ev.stopPropagation(); stopPlay(); e.setPointerCapture(ev.pointerId); const q = e.getBoundingClientRect(), g = Math.min(7, q.width / 4); wl = { w, x: ev.clientX, s: w.s.map(z => [...z]), part: ev.clientX - q.left < g ? "l" : q.right - ev.clientX < g ? "r" : "m", went: false }; });
      e.addEventListener("pointermove", ev => {
        if (!wl || wl.w !== w) { const q = e.getBoundingClientRect(), g = Math.min(7, q.width / 4); e.style.cursor = ev.clientX - q.left < g || q.right - ev.clientX < g ? "ew-resize" : "grab"; return; } if (!wl.went && Math.abs(ev.clientX - wl.x) < 3) return; if (!wl.went) { keep(); wl.went = true; }
        const s = wl.s, a0 = s[0][1], b0 = s[s.length - 1][2], pv = k.words[i - 1], nx = k.words[i + 1], lo = pv ? pv.s[pv.s.length - 1][2] : -k.start, hi = nx ? nx.s[0][1] : S.len / FPS - k.start, m = (ev.clientX - wl.x) / px_, least = .04 * s.length; let a = a0, b = b0;
        if (wl.part === "m") { const v = clamp(m, lo - a0, Math.max(lo - a0, hi - b0)); a += v; b += v; } else if (wl.part === "l") a = clamp(a0 + m, Math.min(lo, a0), b0 - least); else b = clamp(b0 + m, a0 + least, Math.max(hi, b0));
        const f = (b - a) / (b0 - a0 || 1); w.s = s.map(z => [z[0], a + (z[1] - a0) * f, a + (z[2] - a0) * f]); put(e, w); track(); cur = clamp(Math.round((a + k.start) * FPS), 0, S.len - 1); headline(); dirty = true;
      });
      e.addEventListener("pointerup", () => { const went = wl && wl.went; wl = null; if (!went) { cur = clamp(Math.round((w.s[0][1] + w.s[w.s.length - 1][2]) / 2 * FPS + k.start * FPS), 0, S.len - 1); const j = at(cur); if (j >= 0) sel = j; } sync(); });
    });
  }
  let tl = null;
  function paths() { const m = $("#move"); m.setAttribute("viewBox", `0 0 ${S.len} 100`); m.innerHTML = S.blocks.slice(1).map((b, i) => { const a = S.blocks[i], x0 = a.f + a.n, x1 = b.f, k = (x1 - x0) / 2; return `<path d="M${x0} 74C${x0 + k} 74 ${x1 - k} 50 ${x1} 50" fill="none" stroke="#6b717a" stroke-width="1.5" vector-effect="non-scaling-stroke" stroke-dasharray="4 4"/>`; }).join(""); }
  function headline() { $("#head").style.left = pc(cur); $("#clock").textContent = (cur / FPS).toFixed(2) + " / " + (S.len / FPS).toFixed(1) + " s"; }
  const scrub = e => { const r = line.getBoundingClientRect(); cur = clamp(Math.round((e.clientX - r.left) / r.width * S.len), 0, S.len - 1); const i = at(cur); if (i >= 0) sel = i; headline(); refresh(); };
  line.addEventListener("pointerdown", e => { stopPlay(); line.setPointerCapture(e.pointerId); line.dataset.on = 1; scrub(e); }); line.addEventListener("pointermove", e => { if (line.dataset.on) scrub(e); });
  line.addEventListener("pointerup", () => { delete line.dataset.on; timeline(); }); line.addEventListener("pointercancel", () => delete line.dataset.on);
  let t0 = 0, c0 = 0, ac = null, snd = null; const mute = () => { if (snd) { try { snd.stop(); } catch { } snd = null; } };
  function sound(from) { // start the voice at this frame; returns how late the speakers are, in ms
    mute(); const k = S.talk, c = k && clips.get(k.clip); if (!c || !k.words.length) return 0; ac = ac || new AudioContext(); if (ac.state === "suspended") ac.resume(); const t = from / FPS - k.start, left = S.len / FPS - Math.max(from / FPS, k.start); if (t >= c.dur || left <= 0) return 0;
    snd = ac.createBufferSource(); snd.buffer = c.buf; snd.connect(ac.destination); snd.start(ac.currentTime + Math.max(0, -t), Math.max(0, t), left); return Math.min(200, (ac.outputLatency || ac.baseLatency || 0) * 1000);
  }
  function stopPlay() { if (!playing) return; playing = false; mute(); cur = clamp(Math.floor(cur), 0, S.len - 1); $("#play").textContent = "Play"; const i = at(cur); if (i >= 0) sel = i; sync(); }
  function play() { if (playing) return stopPlay(); setView("shot"); playing = true; if (cur >= S.len - 2) cur = 0; c0 = Math.floor(cur); t0 = performance.now() + sound(c0); $("#play").textContent = "Pause"; }

  function lengthMenu() { const m = $("#len"); let o = m.querySelector("[data-own]"); const own = ![124, 192, 243, 362].includes(S.len); if (own) { if (!o) { o = el("option"); o.dataset.own = 1; m.append(o); } o.value = S.len; o.textContent = clockOf(S.len); } else if (o) o.remove(); m.value = S.len; line.style.width = Math.max(100, S.len / 362 * 100) + "%"; }
  function follow() { const s = $("#scroll"), w = line.offsetWidth; if (w <= s.clientWidth + 2) return; const x = cur / S.len * w; if (x < s.scrollLeft + 20 || x > s.scrollLeft + s.clientWidth - 60) s.scrollLeft = x - s.clientWidth * .15; }

  /* ---- keep everything in step ---- */
  function refresh() {
    tuneRows.forEach(r => r.show()); const i = at(cur), b = S.blocks[i]; if (document.activeElement !== $("#name")) $("#name").value = b ? b.name : ""; $("#name").disabled = !b;
    const n = $("#note"); n.replaceChildren(); if (view !== "shot" || orbit) n.append(el("b", "", "Editing view. "), "The video always uses the shot view."); else { const w = tab === "talk" && S.talk && S.talk.words.find(w => { const s = cur / FPS - S.talk.start; return s >= w.s[0][1] && s < w.s[w.s.length - 1][2]; }); n.append(w && w.w ? `Saying "${w.w}"` : b ? b.name : "Moving between two faces"); } $("#del").disabled = S.blocks.length < 2 || !b; $("#dup").disabled = !b;
    $$("#faces .tile").forEach((t, k) => t.classList.toggle("on", !!b && b.name === PRE[k].name)); dirty = true;
  }
  function sync() { $("#undo").disabled = !undo.length; $("#redo").disabled = !redo.length; $("#blinks").checked = S.blinks; $("#sway").checked = S.sway; lengthMenu(); if ($("#asp").value !== S.asp) $("#asp").value = S.asp; $("#who").value = S.who; $("#size").value = S.size; FIT.forEach(f => f()); shapeRows.forEach(r => r.show()); track(); talkPanel(); timeline(); refresh(); store(); }
  let dirty = true; function loop(now) {
    if (playing) { const c = c0 + Math.max(0, now - t0) / 1000 * FPS; if (c >= S.len) { c0 = 0; cur = 0; t0 = now + sound(0); } else cur = c; const f = cur; cur = Math.floor(f); headline(); follow(); draw(); cur = f; }
    else if (dirty && !busy) { dirty = false; moveDrag(); if (act && act.kind === "pt") tuneRows.forEach(r => r.show()); draw(); }
    requestAnimationFrame(loop);
  }

  /* ---- prompt ---- */
  function words(b) { // describe a hand-made face from its strongest controls
    if (b.say) return b.say; const p = eff(b), v = n => p.c[CI[n]], o = [], pair = (n, t, l, r, k = .35) => { const a = v(n + "_L") > k, c = v(n + "_R") > k; if (a && c) o.push(t); else if (a) o.push(r); else if (c) o.push(l); };
    const S_ = " on the left side of the picture", R_ = " on the right side of the picture";
    pair("blink", "both eyes closed", "only the eye" + S_ + " closed", "only the eye" + R_ + " closed", .6); pair("eye_wide", "eyes wide open", "one eye wide open", "one eye wide open", .5);
    pair("brow_up", "eyebrows raised", "the eyebrow" + S_ + " raised", "the eyebrow" + R_ + " raised"); pair("brow_down", "eyebrows pulled down", "the eyebrow" + S_ + " pulled down", "the eyebrow" + R_ + " pulled down"); if (v("brow_inner_up") > .4) o.push("inner ends of the eyebrows raised");
    pair("squint", "eyes narrowed", "one eye narrowed", "one eye narrowed", .5); pair("smile", "smiling", "a one-sided smile, the mouth corner" + S_ + " up", "a one-sided smile, the mouth corner" + R_ + " up"); pair("sneer", "upper lip raised in a sneer", "a one-sided sneer", "a one-sided sneer", .4);
    for (const [n, t, k] of [["frown", "mouth corners pulled down", .4], ["tongue_out", "tongue sticking out", .35], ["cheek_puff", "cheeks puffed full of air", .4], ["pucker", "lips pushed forward", .4], ["funnel", "lips rounded", .4], ["mouth_stretch", "mouth stretched wide", .5], ["nose_wrinkle", "nose wrinkled", .5], ["lips_press", "lips pressed together", .5]]) if (v(n) > k) o.push(t);
    if (v("jaw_open") > .6) o.push("mouth wide open"); else if (v("jaw_open") > .22) o.push("mouth open");
    if (Math.abs(v("mouth_left")) > .4) o.push("mouth pulled to one side"); const j = p.j; if (Math.abs(j[J.lookX]) > 9) o.push(`eyes looking to the ${j[J.lookX] > 0 ? "right" : "left"} side of the picture`); if (j[J.lookY] > 9) o.push("eyes looking up"); if (j[J.lookY] < -9) o.push("eyes looking down"); if (j[J.cross] > 8) o.push("cross-eyed");
    if (Math.abs(j[J.yaw]) > 9) o.push(`head turned to the ${j[J.yaw] > 0 ? "right" : "left"} side of the picture`); if (j[J.pitch] > 8) o.push("chin up"); if (j[J.pitch] < -8) o.push("chin down"); if (Math.abs(j[J.roll]) > 6) o.push("head tilted");
    return o.join(", ") || "a calm neutral face";
  }
  const calm = w => { const o = w.replace("closed smile", "smile").split(/(?<=:) |, /).filter(x => !/\b(mouth|lips?|teeth|jaw|tongue|chewing)\b/.test(x) || /corner/.test(x)).join(", ").replace(/:,/g, ":").replace(/[:,]\s*$/, ""); return o || "a relaxed face"; }; // while talking, the voice decides what the mouth does
  function spoken(ws) { // the typed text between the first and last word of a part, with its own punctuation
    const all = S.talk.words, t = S.talk.text, i0 = all.indexOf(ws[0]), i1 = all.indexOf(ws[ws.length - 1]); if (!t.trim()) return ""; let at_ = 0, a = 0, b = t.length; all.forEach((w, i) => { const k = w.w ? t.indexOf(w.w, at_) : -1; if (k < 0) return; if (i === i0) a = k; at_ = k + w.w.length; if (i === i1) { b = at_; while (b < t.length && /[^\s\p{L}\p{N}]/u.test(t[b])) b++; } }); return t.slice(a, b).replace(/\s+/g, " ").trim();
  }
  let mode = "plain"; const sec = f => (f / FPS).toFixed(1) + "s";
  let part = 0; function prompt() {
    const PS = parts(), pt = PS[part = Math.min(part, PS.length - 1)], B_ = S.blocks.filter((b, i) => { const nx = S.blocks[i + 1]; return b.f < pt.cut && (nx ? nx.f : S.len) > pt.f; }), say_ = (S.talk ? S.talk.words : []).filter(w => { const m = (w.s[0][1] + w.s[w.s.length - 1][2]) / 2 + S.talk.start; return m * FPS >= pt.f && m * FPS < pt.cut; }), rel = f => clamp(f - pt.f, 0, pt.n);
    const who = S.who.trim() || "the person in <Picture 1>", beats = B_.map((b, i) => { const a = i ? rel(Math.round((B_[i - 1].f + B_[i - 1].n + b.f) / 2)) : 0, e = i < B_.length - 1 ? rel(Math.round((b.f + b.n + B_[i + 1].f) / 2)) : pt.n; const w = words(b); return [sec(a), sec(e), S.talk && S.talk.words.length ? calm(w) : w, a, e, w]; }).filter((b, i, l) => l.length < 2 || b[4] - b[3] >= 10); // a face cut off at the edge of a part is not worth a line
    const T = say_.length ? S.talk : null, snd_ = T && voiceOf(), line_ = T && (PS.length > 1 ? spoken(say_) : T.text.replace(/\s+/g, " ").trim()), lang = T && /[\u0900-\u097f]/.test(line_) ? "Hindi" : "English", s0 = T && sec(Math.max(0, (say_[0].s[0][1] + T.start) * FPS - pt.f)), s1 = T && sec(Math.min(pt.n, (say_[say_.length - 1].s.slice(-1)[0][2] + T.start) * FPS - pt.f));
    // H3 spreads the listed faces evenly over the clip and ignores written seconds, so the list has one line for every equal slice of time
    const slices = (() => { const talks = b => say_.some(w => { const m = ((w.s[0][1] + w.s[w.s.length - 1][2]) / 2 + S.talk.start) * FPS - pt.f; return m >= b[3] && m < b[4]; }), runs = []; for (const b of beats) { const w = talks(b) ? b[2] : b[5], q = runs[runs.length - 1]; if (q && q.w === w) q.e = b[4]; else runs.push({ w, a: q ? b[3] : 0, e: b[4] }); }
      if (runs.length < 2) return runs.map(r => [sec(0), sec(pt.n), r.w]); let best = null; // the number of slices whose edges sit closest to the real changes, but no shorter than half a second each
      for (let N = Math.max(runs.length, Math.round(pt.n / 40)); N <= Math.max(runs.length, pt.n / 12); N++) { const in_ = Array.from({ length: N }, (_, n) => runs.findIndex(r => (n + .5) * pt.n / N < r.e)), first = runs.map((_, i) => in_.indexOf(i)); if (first.includes(-1) && N < pt.n / 13) continue; const off = Math.max(...runs.map((r, i) => first[i] < 0 ? 99 : Math.abs(first[i] * pt.n / N - r.a))) + N * .8; if (!best || off < best.off) best = { off, N, in_ }; }
      let last = -1; return best.in_.map((k, n) => { const o = [sec(n * pt.n / best.N), sec((n + 1) * pt.n / best.N), (k === last ? "still " : "") + runs[k].w]; last = k; return o; }); })();
    const says = !T ? "<Subject 1> does not speak." : `From ${s0} to ${s1}, <Subject 1> (S1) speaks to the camera${line_ ? `: <d>[${lang}] ${line_}</d>` : "."} The lips, jaw and tongue form every word exactly as the head in <Video 1> does, in sync with ${snd_ ? "<Audio 1>" : "the voice"}, and the expressions above stay on the face while speaking.`, room = T ? (snd_ ? "The voice from <Audio 1>, unchanged, in a quiet studio." : "A clear, natural speaking voice in a quiet studio.") : "Quiet studio room tone, soft breathing.";
    if (mode === "lora") return `face_motion:\nsubject_definitions:\n<Subject 1> is ${who.replace(/,? *(in|from) <Picture 1>/, "")}, as seen in <Picture 1>.\ndetailed_description: Live-action, soft studio lighting, natural skin. [Shot 1] A static medium close-up of <Subject 1>, facing the camera. ${slices.map(([a, e, w]) => `From ${a} to ${e}: ${w}.`).join(" ")} ${says}\noverall_soundscape: ${room}\nnon_diegetic_music: N/A`;
    return `subject_definitions:\n<Subject 1> is ${who}.\n<Video 1> is the performance reference: a plain 3D head. Only its facial performance is used: every expression, eyebrow, eyelid, eye, mouth, tongue, cheek and head movement with the same timing, plus the framing. Its blue skin, bald head, flat drawn eyebrows, black background and 3D look are not used.${snd_ ? "\n<Audio 1> is the synchronized audio track of <Video 1> and is reused in the target video." : ""}\n\nsummary:\n[reference generation] <Subject 1> performs to the camera, copying the facial performance of <Video 1> moment by moment.\n\nretention_analysis:\n<Subject 1> (appears in [Shot 1]): fully_preserved - the face, hair, clothes and background from <Picture 1> stay the same.\n<Video 1> (performance reference): reference - only the expressions, head movement, timing and framing, not the 3D head.${snd_ ? "\n<Audio 1>: fully_copy - the source soundtrack is kept as it is." : ""}\n\ndetailed_description:\nRealistic live-action footage, soft light, natural skin with visible pores.\n[Shot 1] One continuous close-up, the whole head and shoulders in frame, static camera. <Subject 1> faces the camera and moves the face exactly as the head in <Video 1> does, at the same moments and with the same strength:\n${slices.map(([a, e, w]) => `${a} to ${e}, ${w}.`).join("\n")}\n${says}\n\noverall_soundscape:\n${room}\n\nnon_diegetic_music:\nNone.`;
  }

  /* ---- export ---- */
  let busy = false, halt = false; const msg = (t, bad) => { $("#msg").textContent = t; $("#msg").className = bad ? "bad" : ""; };
  const save = (blob, name) => { const a = el("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); };
  function dims() { const s = +S.size, r = ratio(), k = x => Math.round(x / 32) * 32; return r >= 1 ? [k(s * r), s] : [s, k(s / r)]; }
  const frameCanvas = () => { const [w, h] = dims(), c = el("canvas"); c.width = w; c.height = h; const x = c.getContext("2d", { alpha: false }); x.imageSmoothingQuality = "high"; return (i, p) => { x.drawImage(F.render(fitted(p ? partPose(p, i) : finalPose(i)), w * 2, h * 2).canvas, 0, 0, w, h); return c; }; };
  async function makeVideo(progress, p = parts()[0]) { const [w, h] = dims(), g = frameCanvas(); return Mp4.encode(p.n, w, h, FPS, i => g(i, p), progress, () => halt, await voiceTrack(p)); }
  async function voiceTrack(p = parts()[0]) { const c = voiceOf(); if (!c || !S.talk.words.length) return null; const o = new OfflineAudioContext(2, Math.round(p.n / FPS * 48000), 48000), s = o.createBufferSource(), g = o.createGain(), at0 = S.talk.start - p.f / FPS, end = (p.cut - p.f) / FPS; s.buffer = c.buf; s.connect(g); g.connect(o.destination); if (p.cut < S.len) { g.gain.setValueAtTime(1, Math.max(0, end - .02)); g.gain.linearRampToValueAtTime(0, end); } s.start(Math.max(0, at0), Math.max(0, -at0)); const b = await o.startRendering(); return { rate: 48000, ch: [b.getChannelData(0), b.getChannelData(1)] }; }
  $("#vid").onclick = async () => {
    if (busy) return; if (HOST) return sendOut(); busy = true; halt = false; $("#prog").style.visibility = "visible"; $("#stop").hidden = false; $("#vid").disabled = true; msg("Making the video...");
    try { const PS = parts(), many = PS.length > 1, list = many && $("#allparts").checked ? PS.map((_, i) => i) : [Math.min(part, PS.length - 1)]; let b = null, name = ""; for (const [k, i] of list.entries()) { if (list.length > 1) msg(`Making part ${i + 1} of ${PS.length}...`); b = await makeVideo(p => { $("#prog div").style.width = (k + p) / list.length * 100 + "%"; }, PS[i]); if (!b) break; name = many ? `face_part_${i + 1}.mp4` : "face_performance.mp4"; save(b, name); if (k < list.length - 1) await new Promise(r => setTimeout(r, 350)); } if (b && list.length > 1) msg(`Saved ${list.length} parts with the voice. Use each one with its own prompt.`); else if (b) { const [w, h] = dims(); msg(`Saved ${name}: ${w}x${h}, ${PS[list[0]].n} frames, 24 fps${voiceOf() && S.talk.words.length ? ", with the voice" : ""}, ${(b.size / 1e6).toFixed(1)} MB.`); } else msg("Stopped."); } catch (e) { msg(e.message, true); }
    busy = false; dirty = true; $("#stop").hidden = true; $("#vid").disabled = false;
  };
  const project = () => { const c = voiceOf(), d = JSON.parse(pack()); if (c) d.voice = { name: c.name, data: b64(c.bytes) }; return JSON.stringify(d); };
  const promptOf = (m, i) => { const a = mode, b = part; mode = m; part = i; const t = prompt(); mode = a; part = b; return t; };
  async function sendOut() { // every part as a video with its voice and both prompts, handed to the node
    busy = true; halt = false; stopPlay(); $("#prog").style.visibility = "visible"; $("#stop").hidden = false; $("#vid").disabled = true;
    try {
      const PS = parts(), [w, h] = dims(), out = []; for (const [i, p] of PS.entries()) { msg(PS.length > 1 ? `Making part ${i + 1} of ${PS.length}...` : "Making the face video..."); const b = await makeVideo(q => { $("#prog div").style.width = (i + q) / PS.length * 100 + "%"; }, p); if (!b) break; out.push({ blob: b, frames: p.n, use: p.cut - p.f, plain: promptOf("plain", i), lora: promptOf("lora", i) }); }
      if (out.length < PS.length) msg("Stopped."); else { msg("Sending to ComfyUI..."); await FaceApp.onSend({ parts: out, w, h, len: S.len, voice: !!(voiceOf() && S.talk.words.length), faces: S.blocks.map(b => b.name), project: project() }); msg(""); $("#export").classList.remove("open"); }
    } catch (e) { msg(e.message || String(e), true); }
    busy = false; dirty = true; $("#prog").style.visibility = "hidden"; $("#stop").hidden = true; $("#vid").disabled = false;
  }
  $("#stop").onclick = () => halt = true;
  $("#png").onclick = () => frameCanvas()(cur).toBlob(b => { save(b, "face_frame.png"); msg("Saved face_frame.png."); });
  function partRow() { const PS = parts(), many = PS.length > 1; $("#parts").hidden = !many; part = Math.min(part, PS.length - 1); const h = $("#partbtns"); h.replaceChildren(); if (many) PS.forEach((p, i) => { const b = el("button", i === part ? "on" : "", `Part ${i + 1}`); b.title = `${(p.f / FPS).toFixed(1)} to ${(p.cut / FPS).toFixed(1)} s`; b.onclick = () => { part = i; showPrompt(); }; h.append(b); }); if (many) $("#partnote").textContent = `Part ${part + 1} covers ${(PS[part].f / FPS).toFixed(1)} to ${(PS[part].cut / FPS).toFixed(1)} s. ${HOST ? "ComfyUI renders every part and the Join node puts them together." : `When you join the finished clips, use its first ${((PS[part].cut - PS[part].f) / FPS).toFixed(2)} seconds.`}`; }
  const showPrompt = () => { partRow(); $("#prompt").value = prompt(); $$("[data-p]").forEach(b => b.classList.toggle("on", b.dataset.p === mode)); };
  $$("[data-p]").forEach(b => b.onclick = () => { mode = b.dataset.p; showPrompt(); });
  $("#copy").onclick = async () => { const t = $("#prompt"); try { await navigator.clipboard.writeText(t.value); } catch { t.select(); document.execCommand("copy"); } $("#copy").textContent = "Copied"; setTimeout(() => $("#copy").textContent = "Copy prompt", 1400); };
  $("#ex").onclick = () => { stopPlay(); msg(""); $("#prog").style.visibility = "hidden"; $("#export").classList.add("open"); showPrompt(); $("#vid").focus(); };
  const shut = () => { if (!busy) { $("#export").classList.remove("open"); dirty = true; } }; $("#close").onclick = shut; $("#export").addEventListener("pointerdown", e => { if (e.target.id === "export") shut(); });
  $("#who").oninput = e => { S.who = e.target.value; store(); showPrompt(); }; $("#size").onchange = e => { S.size = e.target.value; store(); };

  /* ---- buttons and keys ---- */
  const back = () => { if (undo.length) { redo.push(pack()); restore(undo.pop()); } }, fwd = () => { if (redo.length) { undo.push(pack()); restore(redo.pop()); } };
  $("#undo").onclick = back; $("#redo").onclick = fwd; $("#play").onclick = play;
  const addFace = () => { stopPlay(); keep(); const k = at(cur) < 0 ? sel : at(cur), b = S.blocks[k], n = block("My face", "", F.newPose(), clamp(b.f + b.n + 10, 0, S.len - 12), 18); for (let i = 6; i < 9; i++) n.pose.j[i] = b.pose.j[i]; sel = place(n); cur = S.blocks[sel].f + 2; sync(); };
  $("#addb").onclick = addFace; $("#dup").onclick = () => { const i = at(cur); if (i < 0) return; keep(); const b = S.blocks[i], n = { ...block(b.name, b.say, b.pose, b.f + b.n + 10, b.n), amt: b.amt }; sel = place(n); cur = S.blocks[sel].f; sync(); };
  const del = () => { const i = at(cur); if (i < 0 || S.blocks.length < 2) return; keep(); S.blocks.splice(i, 1); sel = Math.max(0, i - 1); sync(); }; $("#del").onclick = del;
  $("#zero").onclick = () => { keep(); const b = target(), z = [...b.pose.j].slice(6); b.pose = F.newPose(); z.forEach((x, i) => b.pose.j[6 + i] = x); b.name = "Neutral"; b.say = PRE[0].say; sync(); };
  $("#name").addEventListener("input", e => { const b = S.blocks[at(cur)]; if (b) { b.name = e.target.value || "My face"; store(); } }); $("#name").addEventListener("change", () => sync());
  $("#mirror").onclick = () => { mirror = !mirror; $("#mirror").textContent = "Mirror: " + (mirror ? "on" : "off"); $("#mirror").classList.toggle("on", mirror); buildTune(); refresh(); };
  $("#dots").onclick = () => { dots = !dots; $("#dots").textContent = "Points: " + (dots ? "on" : "off"); $("#dots").classList.toggle("on", dots); dirty = true; };
  $("#blinks").onchange = e => { keep(); S.blinks = e.target.checked; sync(); }; $("#sway").onchange = e => { keep(); S.sway = e.target.checked; sync(); };
  $("#len").onchange = e => { keep(); S.len = +e.target.value; settle(); sel = Math.min(sel, S.blocks.length - 1); cur = Math.min(cur, S.len - 1); sync(); }; $("#asp").onchange = e => { keep(); S.asp = e.target.value; layout(); sync(); };
  $("#rand").onclick = () => { keep(); S.shape = S.shape.map(() => (Math.random() + Math.random() - 1) * 1.1); headChanged(); sync(); }; $("#shape0").onclick = () => { keep(); S.shape = S.shape.map(() => 0); headChanged(); sync(); };
  const FIT = [["Size", 1.5], ["Left / right", .5], ["Up / down", .5]].map(([n, m], i) => { const row = el("label", "row"), r = el("input"), o = el("output"); r.type = "range"; r.min = -m; r.max = m; r.step = .01; r.setAttribute("aria-label", n); row.append(el("span", "", n), r, o); $("#fit").append(row); let first = true; r.oninput = () => { if (first) { keep(); first = false; } S.fit[i] = +r.value; show(); dirty = true; store(); }; r.onchange = () => { first = true; }; const show = () => { r.value = S.fit[i]; o.textContent = Math.round(S.fit[i] / m * 100); row.classList.toggle("set", !!S.fit[i]); }; return show; });
  const guideBtn = () => { $("#guide").textContent = guide ? "Change picture" : "Add my picture"; $("#see").hidden = !guide; $("#see").textContent = seeGuide ? "Hide picture" : "Show picture"; $("#see").classList.toggle("on", seeGuide); };
  $("#guide").onclick = () => $("#gfile").click(); $("#gfile").onchange = async e => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; try { guide = await createImageBitmap(f); seeGuide = true; const a = guide.width / guide.height, near = [["1:1", 1], ["16:9", 16 / 9], ["9:16", 9 / 16]].sort((x, y) => Math.abs(Math.log(x[1] / a)) - Math.abs(Math.log(y[1] / a)))[0][0]; if (near !== S.asp) { keep(); S.asp = near; layout(); sync(); } setView("shot"); guideBtn(); dirty = true; } catch { alert("This file is not a picture the browser can open."); } };
  $("#see").onclick = () => { seeGuide = !seeGuide; if (seeGuide) setView("shot"); guideBtn(); dirty = true; };
  $("#new").onclick = () => { keep(); S = fresh(); tmsg(""); cur = 0; sel = 0; setView("shot"); layout(); headChanged(); sync(); };
  $("#save").onclick = () => save(new Blob([project()], { type: "application/json" }), "face_project.json"); $("#open").onclick = () => $("#file").click();
  $("#file").onchange = async e => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; const t = await f.text(), old = pack(); try { await loadProject(t); undo.push(old); layout(); sync(); keepVoice(); } catch (x) { alert(x.message); } };
  async function loadProject(t) { unpack(t); const d = JSON.parse(t); if (d.voice && d.talk && typeof d.voice.data === "string") d.talk.clip = await addClip(unb64(d.voice.data), String(d.voice.name || "voice")); delete d.voice; tmsg(""); restore(JSON.stringify(d)); }
  $$("[data-t]").forEach(b => b.onclick = () => { tab = b.dataset.t; $$("[data-t]").forEach(x => { x.classList.toggle("on", x === b); $("#t-" + x.dataset.t).hidden = x !== b; }); refresh(); });
  addEventListener("keydown", e => {
    if ($("#export").classList.contains("open")) { if (e.key === "Escape") shut(); return; } if (e.target.matches("input[type=text],textarea")) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? fwd() : back(); } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); fwd(); }
    else if (e.key === " " && !e.target.matches("button,select")) { e.preventDefault(); play(); } else if (e.key === "Delete") del();
    else if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && !e.target.matches("input,select")) { stopPlay(); cur = clamp(cur + (e.key === "ArrowLeft" ? -1 : 1), 0, S.len - 1); const i = at(cur); if (i >= 0) sel = i; timeline(); refresh(); }
  });
  new ResizeObserver(layout).observe($("#wrap"));

  /* ---- start ---- */
  S = fresh(); if (!HOST) try { const t = localStorage.getItem("h3face"); if (t) S = unpack(t); } catch { S = fresh(); }
  if (HOST) { S.size = "576"; document.title = "H3 Face Editor in ComfyUI"; $("#ex").textContent = "Send to ComfyUI"; $("#card h2").textContent = "Send to ComfyUI"; $("#vid").textContent = "Send to ComfyUI"; $("#png").hidden = true; $("#allparts").parentElement.hidden = true; $("#close").textContent = "Back"; $("#shutup").hidden = false; $("#shutup").onclick = () => { stopPlay(); FaceApp.onClose && FaceApp.onClose(); }; }
  buildTune(); layout(); headChanged(); sync(); requestAnimationFrame(loop);
  bringVoice();
  window.FaceApp = { host: HOST, project, promptOf, pack, parts, load: t => { restore(t); layout(); sync(); }, loadProject, useVoice, talkTrack: () => TR, voiceTrack, makeVideo, prompt: m => { mode = m; return prompt(); }, PRE, spots: () => spots, state: () => ({ S, cur, sel }), poseAt, finalPose };
})();
