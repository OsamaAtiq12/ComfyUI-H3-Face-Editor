# H3 Face Editor

**Drag a 3D face, add your voice, and any character says it with real expressions. Runs on your own PC with MiniMax H3.**

![H3 Face Editor](pictures/editor.jpg)

Most talking heads only move their lips. Here you decide what the face does while it talks: smile on this word, wink on that one, look shocked at the end. No code, no camera, no actor.

You can use it two ways:

- **As a ComfyUI node.** The face goes straight into MiniMax H3. One Run makes the whole video.
- **As a tool in your browser.** Open `editor/index.html`, make the face, and save it as a video you can use in any workflow.

## Install

### 1. The node

**With Git:** open a terminal in `ComfyUI/custom_nodes` and run:

```
git clone https://github.com/OsamaAtiq12/ComfyUI-H3-Face-Editor
```

**Without Git:** press the green **Code** button on this page, choose **Download ZIP**, and unzip it into `ComfyUI/custom_nodes`.

There is nothing else to install for the editor.

### 2. The H3 models

You need four files, about 43 GB in total. Already have MiniMax H3 working with reference videos? Then skip this step.

| File | Put it in |
|---|---|
| **H3 model** (21 GB), the one from my video: [minimax_h3_hybrid_fl2va_ref2va_b25-49-int8.safetensors](https://huggingface.co/smhfacct/Minimax-H3-fl2va-ref2va-hybrid-models/blob/main/minimax_h3_hybrid_fl2va_ref2va_b25-49-int8.safetensors) | `ComfyUI/models/diffusion_models` |
| **Text encoder** (15.7 GB): [qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors](https://huggingface.co/Comfy-Org/MiniMax-H3/blob/main/text_encoders/qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors) | `ComfyUI/models/text_encoders` |
| **Video VAE** (5.2 GB): [minimax_h3_video_vae_fp16.safetensors](https://huggingface.co/Comfy-Org/MiniMax-H3/blob/main/vae/minimax_h3_video_vae_fp16.safetensors) | `ComfyUI/models/vae` |
| **Audio VAE** (0.6 GB): [minimax_h3_audio_vae_fp32.safetensors](https://huggingface.co/Comfy-Org/MiniMax-H3/blob/main/vae/minimax_h3_audio_vae_fp32.safetensors) | `ComfyUI/models/vae` |

Other H3 models are fine to try, as long as the name has *ref2va* in it. The official one of the same size is [minimax_h3_ref2va_pruned_int8_convrot.safetensors](https://huggingface.co/Comfy-Org/MiniMax-H3/blob/main/diffusion_models/minimax_h3_ref2va_pruned_int8_convrot.safetensors). All my clips were made with the first one.

### 3. Update and restart

Update ComfyUI to the newest version (I used 0.37.0), then restart it. An old version doesn't know the H3 nodes.

## Try the example first

It takes no work at all, and it shows you that everything is installed.

1. Drag `example_workflows/H3 Face Editor.json` onto ComfyUI.
2. In **Your character**, load `examples/woman.jpg` from this folder.
3. In step 3 of the workflow, pick the four H3 files you downloaded.
4. Press **Run**. The example face is already inside the node.

## Make your own

1. **Your character:** load one clear picture. Face to the camera, mouth closed.
2. On the **H3 Face Editor** node press **Open face editor**, then **New**.
3. Open the **Talk** tab and press **Add voice file**. The mouth follows your voice on its own. Then type or paste the same words: that makes the lips sharper and tells H3 what is being said.
4. Drag faces from **Expressions** onto the timeline, on the words where you want them.
5. **Fit to your picture:** add the same picture and match the blue head to it.

   ![Fit the head to your picture](pictures/fit.jpg)
6. Press **Play** and watch it. Then press **Send to ComfyUI**, pick a size, and send it. On an RTX 5070 with 12 GB, a 14 second wide clip takes about 13 minutes at **384** and about 25 minutes at **448**. Start with 384.
7. Press **Run**.

## The editor

| Part | What it does |
|---|---|
| **Points on the face** | Drag them. Eyebrows, eyelids, eyes, cheeks, nose, lips, jaw, tongue. |
| **Mirror** | On: both sides move together. Off: one side only, for a wink or a smirk. |
| **Shot / Eyes / Mouth / Side** | Closer views to work in. They never change the video. |
| **Expressions** | 18 ready faces. Click to use one, or drag it onto the timeline. |
| **Fine tune** | A slider for every single movement, and how strong the whole face is. |
| **Talk** | Your voice file (up to two minutes), the words, how far the mouth moves. |
| **Pick a head / Shape it** | A head closer to your character. |
| **Fit to your picture** | Your picture over the head, to match size and place. Only a guide. |
| **Timeline** | Drag a face to move it, drag its edges to make it longer or shorter. |
| **Natural blinks / Small head movement** | Keeps the head alive between faces. |

Your work is kept in the workflow, and you can save it as a project file too.

## Do this, not that

| Do | Don't |
|---|---|
| Hold a face for half a second or longer | Change the face on every word |
| Leave a small gap between two strong faces | Put a laugh right against a scream |
| Use a picture with the mouth closed and the face to the camera | Use sunglasses, a hand on the mouth, or a side view |
| Give the picture the same shape as the video | Use a tall picture for a wide video |
| Use a clean voice with no music under it | Use a song or a noisy recording |
| Put big faces in the pauses | Put a wide open "shocked" mouth on a word with M, B or P |

## Long recordings

H3 makes up to 15 seconds at a time. A longer recording is cut in the pauses between your sentences, each part is rendered, and **H3 Face Join** puts them back together over your own recording. A small zoom on every second part makes the join look like a normal camera cut.

All parts can run in one go. If you are short of memory, keep one Run under about 45 seconds, or set **part** on the node to 1, then 2, then 3.

## Plain H3 or the Face Motion LoRA?

Start with plain H3. I ran both with the same picture, voice, face and seed:

- **Plain H3** stayed closer to the blue head.
- **With the LoRA (strength 0.6)** the big, angry faces hit harder: the eyes squeeze shut and the nose wrinkles in a scream. But it also put a frown on a laugh that had none.

So try the LoRA when you want loud, over the top acting. Get `minimax_h3_face_motion_v1.0_ref2va_fro98_384p.safetensors` from [Alissonerdx/Minimax-H3-ComfyUI](https://huggingface.co/Alissonerdx/Minimax-H3-ComfyUI), put it in `models/loras`, switch the LoRA node on, and set **prompt_for** to *Face Motion LoRA*.

## Want it faster?

[CodecOPSD](https://github.com/Kiteretsu77/CodecOPSD) is a separate speed-up for H3 with reference videos. I ran one clip with and without it, with the same picture, voice, face and seed. The sampling went from 849 to 344 seconds on my RTX 5070, and every face still came through. The match to the blue head was a little looser. Good for drafts; for the final take I leave it off. It is not part of this workflow, and it has its own licence, so read that first.

Whatever you use, keep the face video the same size as your H3 video.

## If something looks wrong

- **The lips are off:** check that the words in the Talk tab are exactly the words in the recording.
- **A face comes too early or too late:** if you moved a face after copying the prompt, copy it again. The prompt describes the whole clip second by second, so it has to match your face video.
- **Every face comes too early, or the shot is far too close:** the face video and your H3 video must have the same size. The workflow does that for you, so don't resize or crop the face video.
- **It gets very slow:** the clip doesn't fit in your card's memory any more. Pick a smaller size or a shorter clip.
- **A face is missing in the video:** make it longer or stronger, or move it into a pause.
- **The character changes:** use a sharper picture, and match the head to it with *Fit to your picture*.
- **The wrong eye winks:** left and right are the way you see them on the screen.
- **ComfyUI does not know the *Faster attention* node:** update ComfyUI. It is a normal ComfyUI node. In my test it made each step more than twice as fast. If your card can't use it, delete it and connect the model straight through.
- **A take is just bad:** change the seed and run it again.

Please only make people talk who said yes to it.

## Credits

- The head is [Google GNM Head](https://github.com/google/GNM) (Apache-2.0). Its tongue data is by Salvador Medina (MIT).
- The face controls and drag points are adapted from [ComfyUI-MFM](https://github.com/alisson-anjos/ComfyUI-MFM) by Alissonerdx (Apache-2.0), who also made the Face Motion LoRA.
- Fonts: Inter and JetBrains Mono (SIL Open Font License 1.1).
- The lip sync is our own small network, trained on the [LibriSpeech](https://www.openslr.org/12) dev-clean recordings (CC BY 4.0). It runs inside the editor, on your PC. Nothing is uploaded.

Code: Apache License 2.0. See `NOTICE` for the details.

Made by [Corvo Labs](https://youtube.com/@corvolabs).
