# GiveMore-Context

Cross-platform AI image generation studio built with Expo (SDK 57), React Native, NativeWind, and local ComfyUI workflows for free, open-weight inference with spatial composition control.

## Showcase

| &nbsp;&nbsp;Studio&nbsp;Home&nbsp;&nbsp; | &nbsp;Studio&nbsp;Controls&nbsp; | &nbsp;Reference&nbsp;Canvas&nbsp; | Active&nbsp;Generation | Explore&nbsp;Community | &nbsp;Side&nbsp;Drawer&nbsp; | Backend&nbsp;Settings |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| <img src="assets/screenshots/studio-home.jpg" width="215" alt="Studio Home" /> | <img src="assets/screenshots/studio-controls.jpg" width="215" alt="Model, Aspect Ratio, and Quality Controls" /> | <img src="assets/screenshots/reference-canvas.jpg" width="215" alt="Reference Canvas" /> | <img src="assets/screenshots/generation-active.jpg" width="215" alt="Active Generation with Reference Canvas" /> | <img src="assets/screenshots/explore-feed.jpg" width="215" alt="Explore Community Feed" /> | <img src="assets/screenshots/drawer-navigation.jpg" width="215" alt="Side Navigation Drawer" /> | <img src="assets/screenshots/settings-backend.jpg" width="215" alt="Settings and ComfyUI Backend Status" /> |

---

## App Features

- **Studio Workspace:** Expandable liquid-glass prompt bar with model selection (`krea2`, `flux-edit`, `ideogram4`), Reference Canvas toggle, aspect ratio presets (`1:1`, `4:5`, `16:9`, `9:16`), quality tiers (`Fast`, `Balanced`, `Max`), quick starter prompt chips, up to 2 reference image attachments, live generation status with stop/retry actions, and `Reuse` / `Copy` prompt buttons.
- **Reference Canvas:** Gesture-driven spatial composer where you drag to draw regions, drag inside a region to move, resize using the corner handle, and edit per-region prompts before generating. Region coordinates are mapped directly to each model's workflow (normalized `[x, y, w, h]` layout data for Ideogram 4 and structured quadrant/percentage directives for Krea 2 and Flux 2 Klein Edit).
- **Multi-Model Open-Weight Inference:** Connects directly to a local or LAN ComfyUI server (`$0` per image, no cloud credit limits) with bundled workflows for fast text-to-image synthesis, dual-reference editing, and spatial multi-subject generation, complete with timeout handling and node-level error formatting.
- **Explore Community Feed:** Staggered 2-column and full-width gallery rendered on an animated green mesh backdrop with film grain texture. Tap any card to flip 180 degrees and scroll the full prompt (`Copy` or `Remix` straight into Studio), double-tap to like, or use the bottom bar for **Like** and native **Share** actions (one card flipped at a time).
- **Side Navigation & Persistent History:** Branded drawer with `New generation` shortcut, quick screen switching (`Studio`, `Explore`, `Settings`), account footer, and paginated generation history (`10` items per page with swipe/scroll pagination, load-back-to-canvas restore, and per-item deletion). Stores data locally using `expo-sqlite` on native and `AsyncStorage` on web, with optional Supabase sync.
- **Authentication & Prompt Guard:** Email and password Sign In and Sign Up screens powered by Supabase Auth (no multi-factor or email-verification UI loop), keyboard-responsive edge-to-edge scrolling, automatic credential/session reset on login/logout/navigation, and an automatic redirect to Sign In if a user sends a prompt while signed out.
- **Settings & Hardware Feedback:** Persistent toggles for **Haptic Feedback** (`expo-haptics` synced across controls, flips, tabs, and canvas gestures) and **Auto-Save Generations**, live ComfyUI connection monitoring (`CONNECTED` / `OFFLINE` with manual refresh), and one-tap **Clear History**.
- **Launch Splash & Native Branding:** Animated launch splash overlay blending the Studio green mesh backdrop and film grain with the transparent `"GiveMore CONTEXT"` wordmark, paired with matching adaptive app icons and native splash assets.

---

## Why Reference Canvas + Local ComfyUI

### 1. Precision Spatial Control
Text-only prompting leaves subject placement to chance. Multi-subject scenes often misplace objects, merge concepts, or take 4–6 re-rolls to land cleanly.

- **Coordinate Grounding:** Regions drawn on the Reference Canvas are captured as `0–100%` coordinates (`x`, `y`, `width`, `height`) and converted automatically per workflow:
  - **Ideogram 4** receives normalized `0.0–1.0` bounding-box `elements_data` directly inside `Ideogram4PromptBuilderKJ`.
  - **Krea 2** and **Flux 2 Klein Edit** receive structured spatial layout text (quadrant placement such as `top-left` / `middle-center` plus exact percentage dimensions).
- **Fewer Wasted Passes:** Defining placement up front cuts trial-and-error prompt retries by **~60–80%** (typically 1–2 passes instead of 5+ random re-rolls) and keeps compositions repeatable across seeds and aspect ratios.

### 2. 100% Free Inference via ComfyUI

| Studio Model | Workflow File | Sampler / Steps | Capabilities |
| :--- | :--- | :--- | :--- |
| `krea2` | [`src/app/api/workflow_api.json`](src/app/api/workflow_api.json) | Euler, 8 steps | Fast GGUF generation (`0.75 / 1.0 / 1.5 MP`) + spatial layout prompting |
| `flux-edit` | [`src/app/api/flux_edit.json`](src/app/api/flux_edit.json) | `Flux2Scheduler` + Euler, 4 steps | Dual reference image editing (up to 2 images via `ReferenceLatent`) + spatial layout |
| `ideogram4` | [`src/app/api/ideogram4.json`](src/app/api/ideogram4.json) | `BasicScheduler` + AuraFlow, 28 steps | Native normalized `[x, y, w, h]` region composition (`0.5 / 1.0 / 1.5 MP`) |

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

- **ComfyUI-GGUF** — provides `UnetLoaderGGUF` (`krea2`)
- **ComfyUI-KJNodes** — provides `GGUFLoaderKJ`, `DiffusionModelLoaderKJ`, `Ideogram4PromptBuilderKJ`, `CFGOverride`, `DualModelGuider` (`flux-edit`, `ideogram4`)
- **Resolution / Conditioning nodes** — `ResolutionSelector`, `ConditioningKrea2Rebalance`, `FluxResolutionNode`
- **rgthree-comfy** — provides `Seed (rgthree)` (`ideogram4`)
- **ComfyUI-Easy-Use** — provides `easy showAnything` (`ideogram4`)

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
For local web or emulator testing on the same machine:

```bash
python main.py --port 8188
```

For physical devices on the same Wi-Fi network, expose ComfyUI on your LAN IP so the device can fetch rendered images:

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
By default, generation requests target `http://127.0.0.1:8188`. Configure `.env` when using a LAN ComfyUI host or Supabase Auth/sync:

```env
COMFYUI_URL=http://127.0.0.1:8188
COMFYUI_PUBLIC_URL=http://192.168.1.50:8188
EXPO_PUBLIC_SUPABASE_URL=your_supabase_url
EXPO_PUBLIC_SUPABASE_KEY=your_supabase_anon_key
```

### 3. Start Expo
```bash
# Interactive dev server (Expo Go / Android / iOS / Web)
npx expo start

# Web server
npx expo start --web
```

Verify backend connectivity inside the app under **Settings -> ComfyUI Inference Backend -> Check** (displays `CONNECTED` when reachable).

### 4. Verification Commands
```bash
npx tsc --noEmit
npx expo lint
bun test
```

---

## Tech Stack

- **Framework:** Expo SDK 57 (`expo ~57.0.11`), React Native `0.86.2`, React `19.2.3` (React Compiler enabled)
- **Navigation & Server:** `expo-router` (Drawer + floating tab layout + server output)
- **Styling & Animation:** NativeWind v5 (`tailwindcss` v4 + `react-native-css`), `react-native-reanimated`, `react-native-gesture-handler`, `react-native-svg`, `expo-linear-gradient`, `expo-splash-screen`
- **Storage, Auth & Device:** `expo-sqlite`, `@react-native-async-storage/async-storage`, `expo-image`, `expo-image-picker`, `expo-clipboard`, `expo-haptics`, `@supabase/supabase-js`
