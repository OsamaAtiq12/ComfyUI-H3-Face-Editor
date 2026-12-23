/* The button, the editor window and the preview on the H3 Face Editor node. */
import { app } from "../../scripts/app.js";
import { api } from "../../scripts/api.js";

const el = (t, css, text) => { const e = document.createElement(t); if (css) e.style.cssText = css; if (text !== undefined) e.textContent = text; return e; };
const fileURL = name => name.startsWith("example:") ? api.fileURL("/h3face/examples/" + encodeURIComponent(name.slice(8)))
  : api.apiURL(`/view?type=input&subfolder=${encodeURIComponent(name.split("/").slice(0, -1).join("/"))}&filename=${encodeURIComponent(name.split("/").pop())}`);
const read = s => { try { const d = JSON.parse(s); return d && Array.isArray(d.parts) && d.parts.length ? d : null; } catch { return null; } };

async function upload(blob, name) {
  const f = new FormData(); f.append("image", new File([blob], name, { type: blob.type })); f.append("subfolder", "h3face"); f.append("type", "input"); f.append("overwrite", "true");
  const r = await api.fetchApi("/upload/image", { method: "POST", body: f });
  if (!r.ok) throw new Error(r.status === 413 ? "This file is too big for ComfyUI's upload limit. Pick a smaller video size." : `ComfyUI did not take the file (${r.status}).`);
  const j = await r.json(); return (j.subfolder ? j.subfolder + "/" : "") + j.name;
}

function openEditor(node, data, done) {
  if (node.h3win) { node.h3win.style.display = "block"; node.h3win.querySelector("iframe").focus(); return; } // still open behind: nothing is lost
  const win = el("div", "position:fixed;inset:0;z-index:10000;background:#0a0c0f"), fr = el("iframe", "width:100%;height:100%;border:0;display:block");
  fr.title = "H3 Face Editor"; fr.allow = "clipboard-write"; fr.src = api.fileURL("/h3face/editor/index.html?comfy=1"); win.append(fr); document.body.append(win); node.h3win = win;
  fr.onload = async () => {
    const F = fr.contentWindow.FaceApp;
    if (!F) { win.remove(); node.h3win = null; alert("The face editor did not load. Restart ComfyUI and reload this page."); return; }
    F.onClose = () => { win.style.display = "none"; };
    F.onSend = async out => {
      const id = `face_${node.id}_${Date.now().toString(36)}`, d = { parts: [], w: out.w, h: out.h, len: out.len, voice: out.voice, faces: out.faces };
      for (const [i, p] of out.parts.entries()) d.parts.push({ file: await upload(p.blob, `${id}_part${i + 1}.mp4`), frames: p.frames, use: p.use, plain: p.plain, lora: p.lora });
      d.project = await upload(new Blob([out.project], { type: "application/json" }), `${id}.json`);
      done(d); win.style.display = "none";
    };
    if (data && data.project) try { const r = await fetch(fileURL(data.project)); if (r.ok) await F.loadProject(await r.text()); } catch (e) { console.warn("[H3 Face Editor] could not open the saved face:", e); }
    fr.focus();
  };
}

app.registerExtension({
  name: "corvolabs.h3faceeditor",
  async nodeCreated(node) {
    if (node.comfyClass !== "H3FaceEditor") return;
    const store = node.widgets.find(w => w.name === "performance"); if (!store) return;
    store.hidden = true; store.options = { ...store.options, hidden: true }; store.computeSize = () => [0, -4]; if (store.element) store.element.style.display = "none";
    const box = el("div", "display:flex;flex-direction:column;gap:6px;height:100%;min-height:0;font:12px/1.4 Inter,Segoe UI,sans-serif;color:#a9b0b8"), vid = el("video", "width:100%;flex:1;min-height:0;object-fit:contain;background:#000;border-radius:8px"), line = el("div", "text-align:center;padding:0 4px 2px");
    vid.controls = true; vid.playsInline = true; vid.preload = "metadata"; box.append(vid, line); let part = 0;
    const show = () => {
      const d = read(store.value); part = 0; vid.style.visibility = d ? "visible" : "hidden"; if (d) vid.src = fileURL(d.parts[0].file); else vid.removeAttribute("src");
      line.textContent = d ? `${(d.len / 24).toFixed(1)} s, ${d.w} x ${d.h}${d.parts.length > 1 ? `, ${d.parts.length} parts` : ""}${d.voice ? ", with voice" : ", no voice"}` : "Click Open face editor to make a face";
    };
    vid.addEventListener("timeupdate", () => { const d = read(store.value); if (d && part < d.parts.length - 1 && vid.currentTime >= d.parts[part].use / 24 - .02 && !vid.paused) { vid.src = fileURL(d.parts[++part].file); vid.play(); } });
    vid.addEventListener("ended", () => { const d = read(store.value); if (d && part) { part = 0; vid.src = fileURL(d.parts[0].file); } });
    vid.addEventListener("error", () => { if (vid.getAttribute("src")) line.textContent = "The face video is missing. Open the editor and send it again."; });
    const btn = node.addWidget("button", "Open face editor", null, () => openEditor(node, read(store.value), d => { store.value = JSON.stringify(d); show(); app.graph.setDirtyCanvas(true, true); }), { serialize: false }); btn.serialize = false;
    const w = node.addDOMWidget("face_preview", "h3face", box, { serialize: false, hideOnZoom: false, getMinHeight: () => 210 }); w.serialize = false;
    const was = node.onConfigure; node.onConfigure = function () { const r = was?.apply(this, arguments); show(); return r; };
    const gone = node.onRemoved; node.onRemoved = function () { this.h3win?.remove(); this.h3win = null; return gone?.apply(this, arguments); };
    node.setSize([Math.max(node.size[0], 340), Math.max(node.size[1], 470)]); show();
  },
});
