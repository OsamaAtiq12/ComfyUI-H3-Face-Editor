/* Face engine: Google GNM head in the browser. Pose -> vertices -> picture, and the drag solver. */
"use strict";
const Face = (() => {
  const META = FACE_DATA.meta;
  const bin = atob(FACE_DATA.b64), raw = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) raw[i] = bin.charCodeAt(i);
  FACE_DATA.b64 = "";
  const TY = { f4: Float32Array, u2: Uint16Array, i2: Int16Array, u1: Uint8Array };
  const arr = n => { const a = META.arrays[n]; return new TY[a.t](raw.buffer, a.o, a.n); };
  const T = arr("T"), F = arr("F"), COL = arr("C"), W = arr("W"), N = T.length / 3;
  const fields = (p, scales) => scales.map((s, k) => ({ i: arr(p + k + "i"), d: arr(p + k + "d"), s }));
  const CF = fields("c", META.ctrlScale), FF = fields("f", META.freeScale), HF = fields("h", META.headScale), SF = fields("s", META.shapeScale);
  const CI = {}; META.controls.forEach((c, i) => CI[c.name] = i);
  const HI = {}; META.handles.forEach((h, i) => HI[h.name] = i);
  const NC = CF.length, NF = FF.length;
  // j: look x, look y, cross-eyed, yaw, pitch, roll (degrees), zoom (log2), pan x, pan y (frame fractions)
  const J = { lookX: 0, lookY: 1, cross: 2, yaw: 3, pitch: 4, roll: 5, zoom: 6, panX: 7, panY: 8 };
  const newPose = () => ({ c: new Float32Array(NC), f: new Float32Array(NF), j: new Float32Array(9) });
  const copyPose = p => ({ c: Float32Array.from(p.c), f: Float32Array.from(p.f), j: Float32Array.from(p.j) });
  const mixPose = (a, b, w) => {
    const o = newPose();
    for (const k of ["c", "f", "j"]) for (let i = 0; i < o[k].length; i++) o[k][i] = a[k][i] + (b[k][i] - a[k][i]) * w;
    return o;
  };
  const add = (out, fl, a) => {
    if (!a) return;
    const { i, d } = fl, s = fl.s * a;
    for (let k = 0, q = 0; k < i.length; k++, q += 3) { const v = i[k] * 3; out[v] += d[q] * s; out[v + 1] += d[q + 1] * s; out[v + 2] += d[q + 2] * s; }
  };

  /* ---- head shape ---- */
  const base = new Float32Array(T.length); let joints = META.joints.map(j => j.slice());
  function setHead(head, shape) {
    base.set(T); joints = META.joints.map(j => j.slice());
    const jadd = (dj, a) => dj.forEach((r, k) => r.forEach((x, c) => joints[k][c] += x * a));
    add(base, HF[head], 1); jadd(META.heads[head].j, 1);
    shape.forEach((a, k) => { if (a) { add(base, SF[k], a); jadd(META.shapes[k].j, a); } });
  }
  setHead(0, META.shapes.map(() => 0));

  /* ---- pose ---- */
  const rad = Math.PI / 180;
  const mul = (a, b) => { const o = new Array(9); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]; return o; };
  const app = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
  const tr = m => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
  function euler(yaw, pitch, roll) { // yaw + = to picture right, pitch + = up, roll + = top to picture right
    const y = yaw * rad, p = -pitch * rad, r = -roll * rad;
    return mul([Math.cos(r), -Math.sin(r), 0, Math.sin(r), Math.cos(r), 0, 0, 0, 1],
      mul([Math.cos(y), 0, Math.sin(y), 0, 1, 0, -Math.sin(y), 0, Math.cos(y)], [1, 0, 0, 0, Math.cos(p), -Math.sin(p), 0, Math.sin(p), Math.cos(p)]));
  }
  function jointFrames(j) {
    const nk = euler(j[3] * .3, j[4] * .3, j[5] * .3), hd = euler(j[3] * .7, j[4] * .7, j[5] * .7);
    const R = [nk, mul(nk, hd)];
    R.push(mul(R[1], euler(j[0] - j[2], j[1], 0)), mul(R[1], euler(j[0] + j[2], j[1], 0)));
    const par = [-1, 0, 1, 1], P = [];
    for (let k = 0; k < 4; k++) {
      if (par[k] < 0) P.push(joints[0].slice());
      else { const o = app(R[par[k]], [0, 1, 2].map(c => joints[k][c] - joints[par[k]][c])); P.push(o.map((x, c) => x + P[par[k]][c])); }
    }
    const t = P.map((p, k) => { const q = app(R[k], joints[k]); return p.map((x, c) => x - q[c]); });
    return { R, t };
  }
  const tmp = new Float32Array(T.length);
  function shapePose(p, out) { out.set(base); for (let i = 0; i < NC; i++) add(out, CF[i], p.c[i]); for (let i = 0; i < NF; i++) add(out, FF[i], p.f[i]); return out; }
  function posed(p, out) {
    shapePose(p, tmp);
    const { R, t } = jointFrames(p.j);
    for (let v = 0, q = 0; v < N; v++, q += 3) {
      const x = tmp[q], y = tmp[q + 1], z = tmp[q + 2]; let a = 0, b = 0, c = 0;
      for (let k = 0; k < 4; k++) {
        const w = W[k * N + v]; if (w < 1e-4) continue;
        const r = R[k], s = t[k];
        a += w * (r[0] * x + r[1] * y + r[2] * z + s[0]); b += w * (r[3] * x + r[4] * y + r[5] * z + s[1]); c += w * (r[6] * x + r[7] * y + r[8] * z + s[2]);
      }
      out[q] = a; out[q + 1] = b; out[q + 2] = c;
    }
    return out;
  }
  function normals(v, n) {
    n.fill(0);
    for (let i = 0; i < F.length; i += 3) {
      const a = F[i] * 3, b = F[i + 1] * 3, c = F[i + 2] * 3;
      const ux = v[b] - v[a], uy = v[b + 1] - v[a + 1], uz = v[b + 2] - v[a + 2], wx = v[c] - v[a], wy = v[c + 1] - v[a + 1], wz = v[c + 2] - v[a + 2];
      const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx;
      n[a] += x; n[a + 1] += y; n[a + 2] += z; n[b] += x; n[b + 1] += y; n[b + 2] += z; n[c] += x; n[c + 1] += y; n[c + 2] += z;
    }
    return n;
  }

  /* ---- camera ---- */
  const FOV = 22 * rad, FRAME = 0.36, AIM = [0, 0.287, 0.03]; // metres of picture height at the head when zoom = 1
  function camera(j, aspect, orbit) {
    const h = FRAME / Math.pow(2, j[6]) * (aspect < 1 ? Math.min(1.35, 1 / aspect) : 1), d = h / 2 / Math.tan(FOV / 2) + 0.0;
    const R = orbit ? tr(euler(orbit.yaw, -orbit.pitch, 0)) : [1, 0, 0, 0, 1, 0, 0, 0, 1];
    // keep the lens natural when zooming: step back to at least 0.75 m and narrow the lens instead
    const dist = Math.max(d, 0.75), f = dist / (h / 2);
    return { R, dist, f, aspect, ox: -j[7] * 2, oy: -j[8] * 2 };
  }
  function toView(cam, p) { const q = app(cam.R, [p[0] - AIM[0], p[1] - AIM[1], p[2] - AIM[2]]); return [q[0], q[1], q[2] - cam.dist]; }
  function project(cam, p) { const q = toView(cam, p), z = -q[2]; return [(q[0] * cam.f / cam.aspect / z - cam.ox) * .5 + .5, .5 - (q[1] * cam.f / z - cam.oy) * .5, z]; }

  /* ---- WebGL ---- */
  const cv = document.createElement("canvas"), gl = cv.getContext("webgl2", { antialias: true, alpha: false, preserveDrawingBuffer: true });
  if (!gl) throw new Error("This browser has no WebGL 2. Please open the page in Chrome or Edge.");
  const prog = (vs, fs) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const o = gl.createShader(t); gl.shaderSource(o, "#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2DShadow;\n" + s); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
      gl.attachShader(p, o);
    }
    gl.bindAttribLocation(p, 0, "P"); gl.bindAttribLocation(p, 1, "Nn"); gl.bindAttribLocation(p, 2, "C"); gl.linkProgram(p);
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
    return { p, u };
  };
  const pS = prog("in vec3 P; uniform vec3 U,V,L; uniform vec4 B; uniform vec2 D; void main(){ gl_Position=vec4((dot(P,U)-B.x)*B.z,(dot(P,V)-B.y)*B.z,(dot(P,L)-D.x)*D.y,1.); }", "out vec4 o; void main(){ o=vec4(1.); }");
  const pM = prog(`in vec3 P,Nn; in vec3 C; uniform mat3 R; uniform vec3 A; uniform vec4 K; uniform vec2 O; out vec3 wp,n,c; out vec3 vw;
    void main(){ vec3 q=R*(P-A); q.z-=K.x; wp=P; n=Nn; c=pow(C,vec3(2.2)); vw=transpose(R)*(-q); float z=-q.z, a=K.w-.3, b=K.w+.6;
      gl_Position=vec4(q.x*K.y/K.z-O.x*z, q.y*K.y-O.y*z, (z*(b+a)-2.*a*b)/(b-a), z); }`,
    `in vec3 wp,n,c,vw; uniform sampler2DShadow S; uniform vec3 U,V,L; uniform vec4 B; uniform vec2 D; uniform float tx; out vec4 o;
    void main(){ vec3 nn=normalize(n), v=normalize(vw); float facing=step(0.,dot(nn,v)), lit=max(0.,-dot(nn,L))*facing;
      vec3 p=wp+nn*1.5*tx; vec3 s=vec3((dot(p,U)-B.x)*B.z,(dot(p,V)-B.y)*B.z,(dot(p,L)-D.x)*D.y)*.5+.5; s.z-=tx*D.y;
      float sh=0.; vec2 e=1./vec2(textureSize(S,0)); for(int i=-1;i<=1;i++) for(int k=-1;k<=1;k++) sh+=texture(S,vec3(s.xy+vec2(i,k)*e,s.z)); sh/=9.;
      o=vec4(pow(clamp(c*(2.9/3.14159265*lit*sh+.085),0.,1.),vec3(1./2.2)),1.); }`);
  const nrm = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const L = nrm([-0.35, -0.45, -0.82]), U = nrm(cross([0, 1, 0], L)), V = cross(L, U);
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const buf = (loc, data, n, type, norm, use) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, use); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, type, norm, 0, 0); return b; };
  const bP = buf(0, T.byteLength, 3, gl.FLOAT, false, gl.DYNAMIC_DRAW), bN = buf(1, T.byteLength, 3, gl.FLOAT, false, gl.DYNAMIC_DRAW); buf(2, COL, 3, gl.UNSIGNED_BYTE, true, gl.STATIC_DRAW);
  const bI = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bI); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, F, gl.STATIC_DRAW);
  const SR = 2048, st = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, st);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT32F, SR, SR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
  gl.getExtension("OES_texture_float_linear");
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, st, 0); gl.drawBuffers([gl.NONE]);
  const verts = new Float32Array(T.length), norms = new Float32Array(T.length);

  function render(p, w, h, orbit) {
    posed(p, verts); normals(verts, norms);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, bP); gl.bufferSubData(gl.ARRAY_BUFFER, 0, verts); gl.bindBuffer(gl.ARRAY_BUFFER, bN); gl.bufferSubData(gl.ARRAY_BUFFER, 0, norms);
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9, d0 = 1e9, d1 = -1e9;
    for (let i = 0; i < verts.length; i += 3) {
      const x = verts[i], y = verts[i + 1], z = verts[i + 2], a = x * U[0] + y * U[1] + z * U[2], b = x * V[0] + y * V[1] + z * V[2], d = x * L[0] + y * L[1] + z * L[2];
      if (a < a0) a0 = a; if (a > a1) a1 = a; if (b < b0) b0 = b; if (b > b1) b1 = b; if (d < d0) d0 = d; if (d > d1) d1 = d;
    }
    const span = Math.max(a1 - a0, b1 - b0) * 1.04, B = [(a0 + a1) / 2, (b0 + b1) / 2, 2 / span, 0], D = [(d0 + d1) / 2, 2 / ((d1 - d0) * 1.1)];
    const light = q => { gl.uniform3fv(q.u.U, U); gl.uniform3fv(q.u.V, V); gl.uniform3fv(q.u.L, L); gl.uniform4fv(q.u.B, B); gl.uniform2fv(q.u.D, D); };
    gl.enable(gl.DEPTH_TEST); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, SR, SR); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(pS.p); light(pS); gl.drawElements(gl.TRIANGLES, F.length, gl.UNSIGNED_SHORT, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const cam = camera(p.j, w / h, orbit); gl.useProgram(pM.p); light(pM); gl.bindTexture(gl.TEXTURE_2D, st); gl.uniform1i(pM.u.S, 0);
    gl.uniformMatrix3fv(pM.u.R, true, cam.R); gl.uniform3fv(pM.u.A, AIM); gl.uniform4f(pM.u.K, cam.dist, cam.f, cam.aspect, cam.dist); gl.uniform2f(pM.u.O, cam.ox, cam.oy); gl.uniform1f(pM.u.tx, span / SR);
    gl.drawElements(gl.TRIANGLES, F.length, gl.UNSIGNED_SHORT, 0);
    return { canvas: cv, cam };
  }

  /* ---- drag points ---- */
  const handles = META.handles.map((h, i) => ({ ...h, i }));
  const dense = (fl) => { // displacement of every handle for one field
    const o = new Float64Array(handles.length * 3), pos = new Map(); fl.i.forEach((v, k) => pos.set(v, k));
    handles.forEach((h, i) => { const k = pos.get(h.vertex); if (k !== undefined) for (let c = 0; c < 3; c++) o[i * 3 + c] = fl.d[k * 3 + c] * fl.s; }); return o;
  };
  const HC = CF.map(dense), HFr = FF.map(dense);
  const USE = {
    mouth: [["smile_L", "smile_R", "frown", "pucker", "mouth_left", "mouth_stretch", "upper_lip_up", "lower_lip_down", "lips_press", "funnel", "jaw_open", "sneer_L", "sneer_R"], ["lower"], .45],
    jaw: [["jaw_open", "jaw_side", "jaw_forward"], ["lower"], .12],
    tongue: [["tongue_out", "tongue_side", "tongue_up", "tongue_wide", "tongue_curl"], ["tongue"], .5],
    brows: [["brow_inner_up", "brow_up_L", "brow_up_R", "brow_down_L", "brow_down_R"], ["eyeL", "eyeR"], .35],
    eyes: [["blink_L", "blink_R", "squint_L", "squint_R", "eye_wide_L", "eye_wide_R"], ["eyeL", "eyeR"], .3],
    cheeks: [["cheek_puff", "cheek_raise", "smile_L", "smile_R", "nose_wrinkle"], ["lower"], .45],
  };
  const limits = i => META.controls[i].signed ? [-1.25, 1.25] : [0, 1.3];
  function solveLin(A, b, n) { // Cholesky
    for (let i = 0; i < n; i++) {
      for (let k = 0; k <= i; k++) { let s = A[i * n + k]; for (let q = 0; q < k; q++) s -= A[i * n + q] * A[k * n + q]; A[i * n + k] = i === k ? Math.sqrt(Math.max(s, 1e-12)) : s / A[k * n + k]; }
      let s = b[i]; for (let q = 0; q < i; q++) s -= A[i * n + q] * b[q]; b[i] = s / A[i * n + i];
    }
    for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let q = i + 1; q < n; q++) s -= A[q * n + i] * b[q]; b[i] = s / A[i * n + i]; }
    return b;
  }
  /* The smallest natural change of pose p0 that moves the named points by the given amounts (metres, head space). */
  function drag(p0, moves, mirror) {
    const region = handles[moves[0].i].region, u = USE[region], out = copyPose(p0); if (!u) return out;
    const one = handles[moves[0].i].name.slice(-1), side = !mirror && (one === "L" || one === "R") && (region === "brows" || region === "eyes") ? one : null;
    let par = u[0].filter(n => !side || !/_[LR]$/.test(n) || n.endsWith(side)).filter(n => !(side && n === "brow_inner_up")).map(n => ({ k: "c", i: CI[n], B: HC[CI[n]], s: .8, l: limits(CI[n]) }));
    META.free.forEach((r, i) => { if (u[1].includes(r) && (!side || r === "eye" + side)) par.push({ k: "f", i, B: HFr[i], s: u[2], l: [-2.5, 2.5] }); });
    const tg = new Float64Array(handles.length * 3), w = new Float64Array(handles.length);
    handles.forEach((h, i) => { w[i] = h.region === "gaze" || h.name === "nose tip" ? 0 : h.region === region ? 1 / .009 ** 2 : 1 / .0025 ** 2; });
    if (region === "jaw" || region === "tongue") handles.forEach((h, i) => { if (h.region === "mouth" || h.region === "jaw" || h.region === "tongue") w[i] = region === "jaw" ? 1 / .03 ** 2 : w[i]; });
    if (region === "mouth" || region === "cheeks") handles.forEach((h, i) => { if (["jaw", "cheeks", "mouth", "tongue"].includes(h.region)) w[i] = 1 / .012 ** 2; });
    for (const m of moves) { w[m.i] = 1 / .0006 ** 2; for (let c = 0; c < 3; c++) tg[m.i * 3 + c] = m.d[c]; }
    const fixed = new Map();
    for (let it = 0; it < 5; it++) {
      const act = par.filter(q => !fixed.has(q)), n = act.length, A = new Float64Array(n * n), b = new Float64Array(n), r = Float64Array.from(tg);
      for (const [q, v] of fixed) for (let k = 0; k < r.length; k++) r[k] -= q.B[k] * v;
      for (let a = 0; a < n; a++) {
        for (let k = 0; k < r.length; k++) b[a] += w[k / 3 | 0] * act[a].B[k] * r[k];
        for (let c = 0; c <= a; c++) { let s = 0; for (let k = 0; k < r.length; k++) { const x = act[a].B[k]; if (x) s += w[k / 3 | 0] * x * act[c].B[k]; } A[a * n + c] = s; }
        A[a * n + a] += 1 / act[a].s ** 2;
      }
      const x = solveLin(A, b, n); let bad = false;
      act.forEach((q, a) => { const v0 = p0[q.k][q.i], v = v0 + x[a], cl = Math.min(q.l[1], Math.max(q.l[0], v)); if (Math.abs(cl - v) > 1e-4) { fixed.set(q, cl - v0); bad = true; } });
      if (!bad || it === 4) { act.forEach((q, a) => { out[q.k][q.i] = Math.min(q.l[1], Math.max(q.l[0], p0[q.k][q.i] + x[a])); }); for (const [q, v] of fixed) out[q.k][q.i] = p0[q.k][q.i] + v; break; }
    }
    return out;
  }
  /* Lips that must meet (M, B, P): points along the line where the upper and lower lip touch at rest, how far any pose pulls each pair
     apart, and the smallest natural change that brings them back together while the corners of the mouth stay where they are. */
  const SEAM = (() => {
    const near = new Map(), jaw = new Float32Array(N), f = CF[CI.jaw_open]; f.i.forEach((v, k) => jaw[v] = f.d[k * 3 + 1] * f.s);
    const skin = new Uint8Array(N), up = handles[HI["upper lip mid"]].vertex, lo = handles[HI["lower lip mid"]].vertex, nb = Array.from({ length: N }, () => []); for (let i = 0; i < F.length; i += 3) for (let a = 0; a < 3; a++) nb[F[i + a]].push(F[i + (a + 1) % 3], F[i + (a + 2) % 3]);
    const q = [up]; skin[up] = 1; while (q.length) for (const v of nb[q.pop()]) if (!skin[v]) { skin[v] = 1; q.push(v); }
    const X = v => T[v * 3], Y = v => T[v * 3 + 1], Z = v => T[v * 3 + 2], cL = X(handles[HI["mouth corner L"]].vertex), cR = X(handles[HI["mouth corner R"]].vertex), x0 = Math.min(cL, cR), x1 = Math.max(cL, cR), y0 = Y(lo), y1 = Y(up), mid = jaw[lo], U = [], D = [];
    for (let v = 0; v < N; v++) if (skin[v] && X(v) > x0 && X(v) < x1 && Y(v) > y0 - .004 && Y(v) < y1 + .004 && Z(v) > Math.min(Z(up), Z(lo)) - .022) (jaw[v] / mid > .5 ? D : U).push(v);
    const pairs = []; for (let k = 1; k < 12; k++) { const x = x0 + (x1 - x0) * k / 12; let b = null; for (const u of U) { if (Math.abs(X(u) - x) > .0032) continue; for (const d of D) { const dx = X(u) - X(d), dy = Y(u) - Y(d), dz = Z(u) - Z(d), s = Math.hypot(dx, dy, dz) + Math.abs(X(u) - x) * .4 - (Z(u) + Z(d)) * .12; if (!b || s < b.s) b = { s, u, d, dist: Math.hypot(dx, dy, dz) }; } } if (b) pairs.push(b); }
    const K = pairs.length, row = fl => { const m = new Map(); fl.i.forEach((v, k) => m.set(v, fl.d[k * 3 + 1] * fl.s)); return Float64Array.from(pairs, p => (m.get(p.u) || 0) - (m.get(p.d) || 0)); }, GC = CF.map(row), GF = FF.map(row);
    // what may move: the lower face and the two lip-raising controls; other parts of the face are held in place
    const par = [["upper_lip_up", 1], ["lower_lip_down", 1], ["jaw_open", .5], ["lips_press", .6]].map(([n, s]) => ({ k: "c", i: CI[n], G: GC[CI[n]], B: HC[CI[n]], s })); META.free.forEach((r, i) => { if (r === "lower") par.push({ k: "f", i, G: GF[i], B: HFr[i], s: .8 }); });
    const w = handles.map(h => /corner/.test(h.name) ? 1 / .001 ** 2 : h.region === "mouth" ? 1 / .02 ** 2 : ["jaw", "cheeks"].includes(h.region) ? 1 / .006 ** 2 : h.region === "tongue" || h.region === "gaze" ? 0 : 1 / .002 ** 2), n = par.length, A = new Float64Array(n * n), sg = 1 / .0003 ** 2;
    for (let a = 0; a < n; a++) for (let c = 0; c <= a; c++) { let s = a === c ? 1 / par[a].s ** 2 : 0; for (let k = 0; k < K; k++) s += sg * par[a].G[k] * par[c].G[k]; for (let k = 0; k < par[a].B.length; k++) s += w[k / 3 | 0] * par[a].B[k] * par[c].B[k]; A[a * n + c] = s; }
    const M = Array.from({ length: K }, (_, k) => { const b = new Float64Array(n); for (let a = 0; a < n; a++) b[a] = -sg * par[a].G[k]; return solveLin(A.slice(), b, n); });
    return { pairs, GC, GF, par, M };
  })();
  const lipGap = p => { const g = new Float64Array(SEAM.pairs.length); for (let i = 0; i < NC; i++) if (p.c[i]) for (let k = 0; k < g.length; k++) g[k] += SEAM.GC[i][k] * p.c[i]; for (let i = 0; i < NF; i++) if (p.f[i]) for (let k = 0; k < g.length; k++) g[k] += SEAM.GF[i][k] * p.f[i]; return g; };
  function seal(p, amount) { // changes p; amount 0..1
    for (let it = 0; it < 2; it++) { const g = lipGap(p); let any = 0; for (let k = 0; k < g.length; k++) { g[k] = Math.max(0, g[k] + .0002) * (it ? 1 : amount); any += g[k]; } if (any < 1e-5 || (it && amount < 1)) return p; SEAM.par.forEach((q, a) => { let v = 0; for (let k = 0; k < g.length; k++) v += SEAM.M[k][a] * g[k]; p[q.k][q.i] += v; }); }
    return p;
  }
  const at = i => { const v = handles[i].vertex * 3; return [verts[v], verts[v + 1], verts[v + 2]]; };
  const normalAt = i => { const v = handles[i].vertex * 3; return nrm([norms[v], norms[v + 1], norms[v + 2]]); };
  const headRot = p => jointFrames(p.j).R[1];
  const headPoint = (p, q) => { const { R, t } = jointFrames(p.j); return app(R[1], q).map((x, c) => x + t[1][c]); };
  return { META, N, NC, NF, CI, HI, J, newPose, copyPose, mixPose, setHead, posed, render, camera, project, toView, drag, handles, at, normalAt, headRot, headPoint, app, tr, limits, verts, AIM, seal, lipGap, SEAM };
})();
