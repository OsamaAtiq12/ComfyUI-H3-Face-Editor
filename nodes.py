import json
import os

import av
import numpy as np
import torch
import torch.nn.functional as TF

import folder_paths

FPS = 24
HERE = os.path.dirname(os.path.abspath(__file__))
OPEN_FIRST = "Click 'Open face editor' on the H3 Face Editor node, make your face, then press 'Send to ComfyUI'."


def _find(name):
    """A sent file lives in ComfyUI's input folder; the bundled example lives next to this file."""
    base, name = (os.path.join(HERE, "examples"), name[8:]) if name.startswith("example:") else (folder_paths.get_input_directory(), name)
    base = os.path.realpath(base)
    path = os.path.realpath(os.path.join(base, name))
    if os.path.commonpath([base, path]) != base:
        raise ValueError("This face video is outside ComfyUI's input folder.")
    return path


def _read(text):
    try:
        d = json.loads(text or "")
        parts = d["parts"]
    except (ValueError, KeyError, TypeError):
        raise ValueError(OPEN_FIRST) from None
    if not parts:
        raise ValueError(OPEN_FIRST)
    return d, parts


def _load(path, frames):
    """Frames as 0-1 floats, plus the sound track as ComfyUI audio (None when the video is silent)."""
    pics, snd, rate = [], [], 48000
    with av.open(path) as f:
        streams = [s for s in (f.streams.video[:1] + f.streams.audio[:1])]
        for fr in f.decode(*streams):
            if isinstance(fr, av.VideoFrame):
                pics.append(torch.from_numpy(fr.to_ndarray(format="rgb24")))
            else:
                rate = fr.sample_rate
                a = fr.to_ndarray()
                if a.dtype.kind == "i":
                    a = a.astype(np.float32) / np.iinfo(a.dtype).max
                if not fr.format.is_planar:
                    a = a.reshape(-1, len(fr.layout.channels)).T
                snd.append((fr.pts * fr.time_base if fr.pts is not None else None, a.astype(np.float32)))
    if not pics:
        raise ValueError(f"No pictures in {os.path.basename(path)}. Send the face again from the editor.")
    v = torch.stack(pics[:frames]).float() / 255.0
    if not snd:
        return v, None
    n = round(v.shape[0] / FPS * rate)
    out = np.zeros((snd[0][1].shape[0], n), np.float32)
    at = 0
    for t, a in snd:  # place each piece at its own time, so an encoder's warm-up never shifts the voice
        k = round(float(t) * rate) if t is not None else at
        at = k + a.shape[1]
        a = a[:, max(0, -k):]
        k = max(0, k)
        m = min(a.shape[1], n - k)
        if m > 0:
            out[:, k:k + m] = a[:, :m]
    return v, {"waveform": torch.from_numpy(out)[None], "sample_rate": rate}


class H3FaceEditor:
    CATEGORY = "H3 Face Editor"
    DESCRIPTION = "Opens the face editor. Its face video, voice and prompt go straight into MiniMax H3 Reference to Video."
    RETURN_TYPES = ("IMAGE", "AUDIO", "STRING", "INT", "INT", "INT", "H3_FACE_JOIN")
    RETURN_NAMES = ("face_video", "voice", "prompt", "width", "height", "length", "join_info")
    OUTPUT_IS_LIST = (True,) * 7
    OUTPUT_TOOLTIPS = (
        "Connect to ref_video_0 on MiniMax H3 Reference to Video.",
        "Connect to ref_video_audio_0. Empty when the face does not talk.",
        "Connect to prompt.", "Connect to width.", "Connect to height.", "Connect to length.",
        "Connect to H3 Face Join. It knows where every part starts and ends.",
    )
    FUNCTION = "run"

    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {
            "performance": ("STRING", {"default": "", "tooltip": "Filled in by the face editor."}),
            "prompt_for": (["Plain H3", "Face Motion LoRA"], {"tooltip": "Which prompt style to send. Pick the LoRA style only when you load the Face Motion LoRA."}),
            "part": ("INT", {"default": 0, "min": 0, "max": 20, "tooltip": "A long recording is made in parts of up to 15 seconds. 0 renders all of them in one go, 1 only the first, and so on."}),
        }}

    @classmethod
    def VALIDATE_INPUTS(cls, performance, part):
        try:
            _, parts = _read(performance)
            if part > len(parts):
                return f"This face has {len(parts)} part(s), so part {part} does not exist. Set part to 0 to render all of them."
            for p in parts:
                if not os.path.isfile(_find(p["file"])):
                    return f"The face video {p['file']} is missing. " + OPEN_FIRST
        except (ValueError, KeyError, TypeError) as e:
            return str(e) or OPEN_FIRST
        return True

    @classmethod
    def IS_CHANGED(cls, performance, prompt_for, part):
        try:
            return "|".join([performance, prompt_for, str(part)] + [str(os.path.getmtime(_find(p["file"]))) for p in _read(performance)[1]])
        except (ValueError, KeyError, TypeError, OSError):
            return float("nan")

    def run(self, performance, prompt_for, part):
        d, parts = _read(performance)
        out = [[] for _ in range(7)]
        for i, p in enumerate(parts):
            if part and i != part - 1:
                continue
            v, a = _load(_find(p["file"]), int(p["frames"]))
            say = p["lora"] if prompt_for == "Face Motion LoRA" else p["plain"]
            row = (v, a if d.get("voice") else None, say, v.shape[2], v.shape[1], v.shape[0], {"use": min(int(p["use"]), v.shape[0]), "part": i + 1, "of": len(parts)})
            for o, x in zip(out, row):
                o.append(x)
        return tuple(out)


class H3FaceJoin:
    CATEGORY = "H3 Face Editor"
    DESCRIPTION = "Puts the parts of a long recording back together, with one clean sound track."
    RETURN_TYPES = ("IMAGE", "AUDIO")
    RETURN_NAMES = ("video", "sound")
    INPUT_IS_LIST = True
    FUNCTION = "run"

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "video": ("IMAGE", {"tooltip": "The frames H3 made (from VAE Decode)."}),
                "join_info": ("H3_FACE_JOIN",),
                "sound": (["my recording", "H3 sound"], {"tooltip": "'my recording' keeps your voice file exactly as it is. 'H3 sound' uses the sound that H3 made."}),
                "hide_joins": (["zoom every second part", "off"], {"tooltip": "A small zoom makes the join look like a normal camera cut."}),
            },
            "optional": {
                "voice": ("AUDIO", {"tooltip": "From H3 Face Editor."}),
                "h3_sound": ("AUDIO", {"tooltip": "From VAE Decode Audio."}),
            },
        }

    @staticmethod
    def _zoom(v, by=1.12):
        h, w = v.shape[1:3]
        ch, cw = round(h / by), round(w / by)
        y, x = round((h - ch) * .4), (w - cw) // 2  # a little above the middle, where the face is
        out = torch.empty_like(v)
        for i in range(0, v.shape[0], 16):
            c = v[i:i + 16, y:y + ch, x:x + cw].movedim(-1, 1)
            out[i:i + 16] = TF.interpolate(c, size=(h, w), mode="bicubic", align_corners=False, antialias=True).clamp(0, 1).movedim(1, -1)
        return out

    def run(self, video, join_info, sound, hide_joins, voice=None, h3_sound=None):
        if len(video) != len(join_info):
            raise ValueError(f"H3 Face Join got {len(video)} video part(s) but {len(join_info)} face part(s). Connect both to the same H3 Face Editor node.")
        mine, made = voice or [], h3_sound or []
        src = mine if sound[0] == "my recording" and any(a is not None for a in mine) else made
        clips, pos, ends = [], 0, []
        for i, (v, j) in enumerate(zip(video, join_info)):
            v = v[:j["use"]]
            clips.append(self._zoom(v) if i % 2 and hide_joins[0] != "off" else v)
            pos += v.shape[0]
            ends.append(pos)
        pics = torch.cat(clips) if len(clips) > 1 else clips[0]
        have = [a for a in src if a is not None]
        rate = have[0]["sample_rate"] if have else 48000
        ch = max((a["waveform"].shape[1] for a in have), default=2)
        snd = torch.zeros(1, ch, round(pos / FPS * rate))
        for i, e in enumerate(ends):
            a = src[i] if i < len(src) else None
            if a is None:
                continue
            w = a["waveform"][:1].float().cpu()
            if a["sample_rate"] != rate:
                w = TF.interpolate(w, scale_factor=rate / a["sample_rate"], mode="linear", align_corners=False)
            if w.shape[1] != ch:
                w = w[:, :1].expand(-1, ch, -1)
            s, n = round((ends[i - 1] if i else 0) / FPS * rate), round(e / FPS * rate)
            m = min(w.shape[2], n - s)
            snd[:, :, s:s + m] = w[:, :, :m]
        return pics, {"waveform": snd, "sample_rate": rate}


NODE_CLASS_MAPPINGS = {"H3FaceEditor": H3FaceEditor, "H3FaceJoin": H3FaceJoin}
NODE_DISPLAY_NAME_MAPPINGS = {"H3FaceEditor": "H3 Face Editor", "H3FaceJoin": "H3 Face Join"}
