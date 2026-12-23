/* Frames -> H.264 MP4, all inside the browser (WebCodecs plus a tiny MP4 writer). */
"use strict";
const Mp4 = (() => {
  const u32 = n => [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255], u16 = n => [n >> 8 & 255, n & 255], str = s => [...s].map(c => c.charCodeAt(0));
  const box = (t, ...parts) => { const b = parts.flat(); return [...u32(b.length + 8), ...str(t), ...b]; };
  const z = n => new Array(n).fill(0), mat = [...u32(65536), ...z(12), ...u32(65536), ...z(12), ...u32(1073741824)];
  /* sound track: AAC (or Opus where AAC is missing); the edit list skips the encoder's warm-up samples */
  const tag = (t, ...p) => { const b = p.flat(); return [t, b.length, ...b]; };
  function soundTrak(a, ms, off) {
    const n = a.chunks.length, entry = a.codec === "aac"
      ? box("mp4a", z(6), u16(1), z(8), u16(2), u16(16), z(4), u32(a.rate * 65536), box("esds", z(4), tag(3, u16(2), [0], tag(4, [0x40, 0x15, 0, 0, 0], u32(192000), u32(192000), tag(5, a.desc)), tag(6, [2]))))
      : box("Opus", z(6), u16(1), z(8), u16(2), u16(16), z(4), u32(a.rate * 65536), box("dOps", [0, 2], u16(a.skip), u32(a.rate), u16(0), [0]));
    return box("trak", box("tkhd", [0, 0, 0, 3], z(8), u32(2), z(4), u32(ms), z(12), u16(256), z(2), mat, z(8)), box("edts", box("elst", z(4), u32(1), u32(ms), u32(a.skip), u32(65536))),
      box("mdia", box("mdhd", z(12), u32(a.rate), u32(n * a.size), [0x55, 0xc4], z(2)), box("hdlr", z(8), str("soun"), z(12), str("Sound"), [0]),
        box("minf", box("smhd", z(8)), box("dinf", box("dref", z(4), u32(1), box("url ", [0, 0, 0, 1]))),
          box("stbl", box("stsd", z(4), u32(1), entry), box("stts", z(4), u32(1), u32(n), u32(a.size)), box("stsc", z(4), u32(1), u32(1), u32(n), u32(1)), box("stsz", z(8), u32(n), a.chunks.flatMap(c => u32(c.byteLength))), box("stco", z(4), u32(1), u32(off))))));
  }
  async function encodeSound(s) {
    if (typeof AudioEncoder === "undefined") throw new Error("This browser cannot write sound. Please open the page in Chrome or Edge.");
    const base = { sampleRate: s.rate, numberOfChannels: 2, bitrate: 192000 }, ok = async c => (await AudioEncoder.isConfigSupported(c).catch(() => ({}))).supported; let cfg = { ...base, codec: "mp4a.40.2" }, codec = "aac", size = 1024, skip = 0; if (await ok(cfg)) skip = await delayOf(cfg); else { cfg = { ...base, codec: "opus" }; codec = "opus"; size = 960; skip = 312; if (!await ok(cfg)) throw new Error("This browser cannot write sound. Please open the page in Chrome or Edge."); }
    const chunks = []; let desc = [0x11, 0x90], err = null; const enc = new AudioEncoder({ output: (c, m) => { const d = new Uint8Array(c.byteLength); c.copyTo(d); chunks.push(d); const q = m && m.decoderConfig && m.decoderConfig.description; if (q) desc = [...new Uint8Array(q.buffer || q, q.byteOffset || 0, q.byteLength)]; }, error: e => err = e }); enc.configure(cfg);
    const n = s.ch[0].length, total = n + skip + size * 2; for (let i = 0; i < total; i += 4800) { const k = Math.min(4800, total - i), d = new Float32Array(k * 2); s.ch.forEach((c, j) => { if (i < n) d.set(c.subarray(i, Math.min(n, i + k)), j * k); }); const a = new AudioData({ format: "f32-planar", sampleRate: s.rate, numberOfFrames: k, numberOfChannels: 2, timestamp: Math.round(i / s.rate * 1e6), data: d }); enc.encode(a); a.close(); }
    await enc.flush(); enc.close(); if (err) throw err; if (codec === "opus" && desc.length > 12) skip = desc[10] | desc[11] << 8; return { chunks, codec, size, skip, rate: s.rate, desc };
  }
  async function delayOf(cfg) { // some encoders put silence in front: send a short noise through and see where it comes out
    if (typeof AudioDecoder === "undefined") return 0; const N = 12288, at = 4096, len = 1024, x = new Float32Array(N * 2); let r = 9; for (let i = 0; i < len; i++) { r = r * 16807 % 2147483647; x[at + i] = x[N + at + i] = r / 2147483647 - .5; }
    const got = [], dec = new AudioDecoder({ output: a => { const d = new Float32Array(a.numberOfFrames); a.copyTo(d, { planeIndex: 0, format: "f32-planar" }); got.push(d); a.close(); }, error: () => { } });
    try {
      let on = false; const enc = new AudioEncoder({ output: (c, m) => { if (!on) { dec.configure(m.decoderConfig); on = true; } dec.decode(c); }, error: () => { } }); enc.configure(cfg); const a = new AudioData({ format: "f32-planar", sampleRate: cfg.sampleRate, numberOfFrames: N, numberOfChannels: 2, timestamp: 0, data: x }); enc.encode(a); a.close(); await enc.flush(); enc.close(); await dec.flush(); dec.close();
      const y = new Float32Array(got.reduce((s, d) => s + d.length, 0)); let o = 0; for (const d of got) { y.set(d, o); o += d.length; } let best = 0, k = 0; for (let l = 0; l < 4000; l++) { let s = 0; for (let i = 0; i < len; i++) s += (y[at + l + i] || 0) * x[at + i]; if (s > best) { best = s; k = l; } } return k;
    } catch { return 0; }
  }
  function write(chunks, avcC, w, h, fps, snd) {
    const n = chunks.length, TS = fps * 512, dur = n * 512, sync = chunks.map((c, i) => c.key ? i + 1 : 0).filter(Boolean);
    const ftyp = box("ftyp", str("isom"), u32(512), str("isomiso2avc1mp41"));
    const vsize = chunks.reduce((a, c) => a + c.data.byteLength, 0), ms = Math.round(n / fps * 1000), moov = off => box("moov",
      box("mvhd", z(12), u32(1000), u32(Math.round(n / fps * 1000)), u32(65536), u16(256), z(10), mat, z(24), u32(3)),
      box("trak", box("tkhd", [0, 0, 0, 3], z(8), u32(1), z(4), u32(Math.round(n / fps * 1000)), z(16), mat, u32(w * 65536), u32(h * 65536)),
        box("mdia", box("mdhd", z(12), u32(TS), u32(dur), [0x55, 0xc4], z(2)), box("hdlr", z(8), str("vide"), z(12), str("Video"), [0]),
          box("minf", box("vmhd", [0, 0, 0, 1], z(8)), box("dinf", box("dref", z(4), u32(1), box("url ", [0, 0, 0, 1]))),
            box("stbl", box("stsd", z(4), u32(1), box("avc1", z(6), u16(1), z(16), u16(w), u16(h), u32(4718592), u32(4718592), z(4), u16(1), z(32), u16(24), [255, 255], box("avcC", avcC),
              box("colr", str("nclx"), u16(1), u16(1), u16(1), [0]))),
              box("stts", z(4), u32(1), u32(n), u32(512)), box("stss", z(4), u32(sync.length), sync.flatMap(u32)), box("stsc", z(4), u32(1), u32(1), u32(n), u32(1)),
              box("stsz", z(8), u32(n), chunks.flatMap(c => u32(c.data.byteLength))), box("stco", z(4), u32(1), u32(off)))))), snd ? soundTrak(snd, ms, off + vsize) : []);
    const m = moov(ftyp.length + moov(0).length + 8), size = 8 + vsize + (snd ? snd.chunks.reduce((a, c) => a + c.byteLength, 0) : 0);
    return new Blob([new Uint8Array(ftyp), new Uint8Array(m), new Uint8Array([...u32(size), ...str("mdat")]), ...chunks.map(c => c.data), ...(snd ? snd.chunks : [])], { type: "video/mp4" });
  }
  /* draw(i) returns a canvas holding frame i */
  async function encode(count, w, h, fps, draw, progress, stop, sound) {
    if (typeof VideoEncoder === "undefined") throw new Error("This browser cannot write video. Please open the page in Chrome or Edge.");
    const base = { width: w, height: h, framerate: fps, bitrate: Math.max(8e6, w * h * fps * .9), avc: { format: "avc" } };
    let config = null;
    for (const codec of ["avc1.640033", "avc1.64002A", "avc1.4D0033", "avc1.42E033"]) for (const hw of ["prefer-software", "no-preference"]) {
      const c = { ...base, codec, hardwareAcceleration: hw };
      if (!config && (await VideoEncoder.isConfigSupported(c).catch(() => ({}))).supported) config = c;
    }
    if (!config) throw new Error("This browser has no H.264 encoder. Please open the page in Chrome or Edge.");
    const chunks = []; let avcC = null, err = null;
    const enc = new VideoEncoder({
      output: (c, m) => { const d = new Uint8Array(c.byteLength); c.copyTo(d); chunks.push({ data: d, key: c.type === "key" }); if (m.decoderConfig && m.decoderConfig.description) { const q = m.decoderConfig.description; avcC = [...new Uint8Array(q.buffer || q, q.byteOffset || 0, q.byteLength)]; } },
      error: e => err = e,
    });
    enc.configure(config);
    for (let i = 0; i < count; i++) {
      if (err) throw err; if (stop && stop()) { enc.close(); return null; }
      const f = new VideoFrame(draw(i), { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) });
      enc.encode(f, { keyFrame: i % fps === 0 }); f.close();
      if (enc.encodeQueueSize > 6 || i % 4 === 0) await new Promise(r => setTimeout(r, 0));
      while (enc.encodeQueueSize > 12) await new Promise(r => setTimeout(r, 4));
      progress && progress((i + 1) / count);
    }
    await enc.flush(); enc.close(); if (err) throw err;
    return write(chunks, avcC, w, h, fps, sound ? await encodeSound(sound) : null);
  }
  return { encode };
})();
