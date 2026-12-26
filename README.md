# GiveMore-Context

Cross-platform AI image generation studio built with Expo (SDK 57), React Native, NativeWind, and Expo Router API routes, backed by a local ComfyUI server for 100% free, open-weight inference.

Instead of relying solely on long text prompts and repeating generations until subjects land in the right spot, GiveMore-Context lets you draw spatial regions directly on a **Reference Canvas**, attach up to **2 reference images**, and route directly to quantized ComfyUI workflows (`Krea 2`, `Flux 2 Klein Edit`, and `Ideogram 4`).

---

## Showcase

| Studio & Controls | Reference Canvas | Live Generation |
| :---: | :---: | :---: |
| <img src="assets/screenshots/studio-home.jpg" width="230" alt="Studio Home" /> | <img src="assets/screenshots/reference-canvas.jpg" width="230" alt="Reference Canvas" /> | <img src="assets/screenshots/generation-active.jpg" width="230" alt="Active Generation with Reference Canvas" /> |
| <img src="assets/screenshots/studio-controls.jpg" width="230" alt="Model, Aspect Ratio, and Quality Controls" /> | <img src="assets/screenshots/explore-feed.jpg" width="230" alt="Explore Community Feed" /> | <img src="assets/screenshots/drawer-navigation.jpg" width="230" alt="History and Navigation Drawer" /> |

<p align="center">
  <img src="assets/screenshots/settings-backend.jpg" width="230" alt="Settings and ComfyUI Backend Status" />
</p>

---

## Why Reference Canvas + Local ComfyUI

### 1. Reference Canvas: Precision Spatial Control
Text-only prompting treats image composition as guesswork. Multi-subject prompts frequently misplace elements, drop secondary details, or require 4–6 re-rolls to get layout right.

- **Exact coordinate grounding:** Each box drawn on the Reference Canvas maps to `0–100%` coordinates (`x`, `y`, `width`, `height`) and is translated per model:
  - **Ideogram 4** receives normalized `0.0–1.0` bounding-box `elements_data` directly inside `Ideogram4PromptBuilderKJ`.
  - **Krea 2** and **Flux 2 Klein Edit** receive structured spatial layout directives (quadrant tags such as `top-left` / `middle-center` plus exact percentage dimensions).
- **Fewer wasted passes:** Pinning layout up front reduces trial-and-error prompt re-rolls by **~60–80%** (typically 1–2 targeted passes instead of 5+ random retries) and makes multi-subject compositions far more repeatable across seeds and aspect ratios (`1:1`, `4:5`, `16:9`, `9:16`).
- **Interactive gesture editing:** Drag to draw new regions, drag inside a region to reposition, use the bottom-right handle to resize, and edit each region's prompt independently before generating.

### 2. 100% Free Open-Source Inference via ComfyUI
- **$0 per image:** No API subscriptions, credit packs, or cloud rate limits.
- **Runs locally or over LAN:** Expo API routes (`+api.ts`) queue workflows directly against your ComfyUI instance and return the rendered output URL.
- **Bundled open-weight workflows:**

| Studio Model | API Route | Workflow File | Sampler / Steps | Key Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| `krea2` | `POST /api/krea2` | [`src/app/api/workflow_api.json`](src/app/api/workflow_api.json) | Euler, 8 steps | Fast GGUF generation (`0.75 / 1.0 / 1.5 MP`) + spatial layout text |
| `flux-edit` | `POST /api/flux_edit` | [`src/app/api/flux_edit.json`](src/app/api/flux_edit.json) | `Flux2Scheduler` + Euler, 4 steps | Dual reference image editing (up to 2 images via `ReferenceLatent`) + spatial layout |
| `ideogram4` | `POST /api/ideogram4` | [`src/app/api/ideogram4.json`](src/app/api/ideogram4.json) | `BasicScheduler` + AuraFlow, 28 steps | Native normalized `[x, y, w, h]` region composition (`0.5 / 1.0 / 1.5 MP`) |

- **Unified dispatcher & health check:** `POST /api/generation` routes requests by model name, and `GET /api/health` checks live ComfyUI connectivity (surfaced in Settings).

---

## App Features

- **Studio (`/`):** Liquid-glass prompt dock with model switcher (`krea2`, `flux-edit`, `ideogram4`), Reference Canvas toggle, aspect ratio selector (`1:1`, `4:5`, `16:9`, `9:16`), quality tiers (`Fast`, `Balanced`, `Max`), up to 2 reference image attachments, abort/retry controls, and prompt reuse/copy actions.
- **Explore (`/(tabs)/explore`):** Curated showcase grid with top-aligned 2-column and full-width cards. Tap any image to flip it 180 degrees and scroll the full prompt (`Copy` or `Remix` directly into Studio), double-tap to like, or use the bottom bar for **Like** and **Share** (only one card flips open at a time).
- **Drawer & Local History:** Paginated generation history persisted via `expo-sqlite` on native and `AsyncStorage` on web (with optional Supabase sync), plus quick delete and restore.
- **Settings (`/(tabs)/settings`):** Persistent toggles for **Haptic Feedback** (`expo-haptics`) and **Auto-Save Generations**, live ComfyUI connection check (`/api/health`), and local history clearing.

---

## ComfyUI Setup Guide

### 1. Install ComfyUI
Clone and set up ComfyUI (Python 3.10–3.12 with PyTorch + CUDA recommended):

```bash
git clone https://github.com/comfyanonymous/ComfyUI.git
cd ComfyUI
python -m venv venv
# Windows:
venv\Scripts\activate
# macOS / Linux:
# source venv/bin/activate

pip install -r requirements.txt
```

### 2. Install Required Custom Nodes
Install these inside `ComfyUI/custom_nodes/` (or via **ComfyUI-Manager**):

- **ComfyUI-GGUF** — provides `UnetLoaderGGUF` (used by `krea2`)
- **ComfyUI-KJNodes** — provides `GGUFLoaderKJ`, `DiffusionModelLoaderKJ`, `Ideogram4PromptBuilderKJ`, `CFGOverride`, `DualModelGuider` (used by `flux-edit` and `ideogram4`)
- **Resolution / Conditioning nodes** — `ResolutionSelector`, `ConditioningKrea2Rebalance`, `FluxResolutionNode`
- **rgthree-comfy** — provides `Seed (rgthree)` (used by `ideogram4`)
- **ComfyUI-Easy-Use** — provides `easy showAnything` (used by `ideogram4`)

Restart ComfyUI after installing custom nodes and check the terminal for any missing pip requirements.

### 3. Download Model Weights
Place the model files required by the workflows you plan to run into your `ComfyUI/models/` subdirectories:

| Workflow | Model File | ComfyUI Folder |
| :--- | :--- | :--- |
| **Krea 2** | `krea2_turbo-Q3_K_M.gguf` | `models/unet/` |
| **Krea 2** | `qwen3vl_4b_fp8_scaled.safetensors` | `models/text_encoders/` (or `models/clip/`) |
| **Krea 2** | `qwen_image_vae.safetensors` | `models/vae/` |
| **Flux 2 Klein Edit** | `flux-2-klein-9b-Q3_K_M.gguf` | `models/unet/` (or `models/diffusion_models/`) |
| **Flux 2 Klein Edit** | `qwen_3_8b_fp8mixed.safetensors` | `models/text_encoders/` (or `models/clip/`) |
| **Flux 2 Klein Edit** | `flux2-vae.safetensors` | `models/vae/` |
| **Ideogram 4** | `ideogram4_nvfp4_mixed.safetensors` | `models/diffusion_models/` |
| **Ideogram 4** | `ideogram4_unconditional_nvfp4_mixed.safetensors` | `models/diffusion_models/` |
| **Ideogram 4** | `qwen3vl_8b_nvfp4.safetensors` | `models/text_encoders/` (or `models/clip/`) |
| **Ideogram 4** | `flux2-vae.safetensors` | `models/vae/` |

### 4. Start the ComfyUI Server
For local web/emulator testing on the same machine:

```bash
python main.py --port 8188
```

If you are running the app on a physical phone via Expo Go on the same Wi-Fi network, expose ComfyUI on your LAN IP so the device can load generated images:

```bash
python main.py --listen 0.0.0.0 --port 8188
```

---

## Running the App

### 1. Install Dependencies
```bash
bun install
# or: npm install
```

### 2. Configure Environment Variables (`.env`)
By default, the API routes connect to `http://127.0.0.1:8188`. Set these in `.env` when running ComfyUI on another host/LAN IP or when using Supabase:

```env
COMFYUI_URL=http://127.0.0.1:8188
COMFYUI_PUBLIC_URL=http://192.168.1.50:8188   # Optional LAN URL reachable by mobile devices
EXPO_PUBLIC_SUPABASE_URL=your_supabase_url   # Optional cloud chat sync & auth
EXPO_PUBLIC_SUPABASE_KEY=your_supabase_anon_key
```

### 3. Start Expo
```bash
# Interactive dev server (Expo Go / Android / iOS / Web)
npx expo start

# Web only
npx expo start --web
```

Verify backend connectivity inside the app under **Settings -> ComfyUI Inference Backend -> Check** (should report `CONNECTED`), or visit `/api/health`.

### 4. Verification Commands
```bash
npx tsc --noEmit
npx expo lint
bun test
```

---

## Tech Stack

- **Framework:** Expo SDK 57 (`expo ~57.0.11`), React Native `0.86.2`, React `19.2.3` (React Compiler enabled)
- **Routing & Server:** `expo-router` (`web.output: "server"` with `+api.ts` endpoints)
- **Styling & Motion:** NativeWind v5 (`tailwindcss` v4 + `react-native-css`), `react-native-reanimated`, `react-native-gesture-handler`, `react-native-svg`, `expo-linear-gradient`
- **Device & Storage:** `expo-sqlite`, `@react-native-async-storage/async-storage`, `expo-image-picker`, `expo-clipboard`, `expo-haptics`, `@supabase/supabase-js`
