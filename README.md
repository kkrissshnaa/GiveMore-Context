<p align="center">
  <img src="assets/images/icon.png" width="140" alt="GiveMore-Context Logo" />
</p>

<h1 align="center">GiveMore-Context</h1>

<p align="center">
  Cross-platform AI image generation studio built with Expo (SDK 57), React Native, NativeWind, and local ComfyUI workflows for free, open-weight inference with spatial composition control.
</p>

## Showcase

| <code>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Studio&nbsp;Home&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</code> | <code>&nbsp;&nbsp;&nbsp;&nbsp;Studio&nbsp;Controls&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</code> | <code>&nbsp;&nbsp;&nbsp;&nbsp;Reference&nbsp;Canvas&nbsp;&nbsp;&nbsp;&nbsp;</code> | <code>&nbsp;&nbsp;&nbsp;Active&nbsp;Generation&nbsp;&nbsp;&nbsp;&nbsp;</code> | <code>&nbsp;&nbsp;&nbsp;Explore&nbsp;Community&nbsp;&nbsp;&nbsp;&nbsp;</code> | <code>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Side&nbsp;Drawer&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</code> | <code>&nbsp;&nbsp;&nbsp;&nbsp;Backend&nbsp;Settings&nbsp;&nbsp;&nbsp;&nbsp;</code> |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| <img src="assets/screenshots/studio-home.jpg" width="180" alt="Studio Home" /> | <img src="assets/screenshots/studio-controls.jpg" width="180" alt="Model, Aspect Ratio, and Quality Controls" /> | <img src="assets/screenshots/reference-canvas.jpg" width="180" alt="Reference Canvas" /> | <img src="assets/screenshots/generation-active.jpg" width="180" alt="Active Generation with Reference Canvas" /> | <img src="assets/screenshots/explore-feed.jpg" width="180" alt="Explore Community Feed" /> | <img src="assets/screenshots/drawer-navigation.jpg" width="180" alt="Side Navigation Drawer" /> | <img src="assets/screenshots/settings-backend.jpg" width="180" alt="Settings and ComfyUI Backend Status" /> |

**Try the Android App:** [Download & Install Preview APK on Expo EAS](https://expo.dev/accounts/kkrissshnaa/projects/GiveMore-Context/builds/da21bbcd-a1a5-4d89-b1e7-3c471b011cd2)

---

## App Features

- **Studio Workspace:** Model switcher (`krea2`, `flux-edit`, `ideogram4`), Reference Canvas toggle, aspect ratios (`1:1`, `4:5`, `16:9`, `9:16`), quality tiers (`Fast`, `Balanced`, `Max`), up to 2 reference image attachments, stop/retry controls, and prompt `Reuse` / `Copy`.
- **Reference Canvas:** Draw, drag, and resize `0–100%` spatial regions with per-region prompts before generating.
- **Open-Weight Inference:** Local or LAN ComfyUI execution (`$0` per image) supporting text-to-image, dual-reference editing, and spatial layout workflows.
- **Explore Feed:** Responsive showcase grid with tap-to-flip scrollable prompt backs (`Copy` / `Remix`), double-tap hearts, and bottom-bar **Like** & **Share**.
- **Drawer & History:** Paginated generation history (`expo-sqlite` on mobile, `AsyncStorage` on web, optional Supabase sync) with one-tap restore and deletion.
- **Auth & Prompt Guard:** Email/password Supabase Sign In & Sign Up with keyboard-responsive forms, session reset on sign-out, and auth redirect on prompt submit.
- **Settings & Polish:** Toggles for **Haptic Feedback** and **Auto-Save Generations**, live ComfyUI connection check, history clearing, and a static app-icon splash screen.

---

## Why Reference Canvas + Local ComfyUI

- **Precision Spatial Control:** Regions map to normalized `[x, y, w, h]` layout data for `ideogram4` and quadrant/percentage directives for `krea2` and `flux-edit`—cutting trial-and-error prompt retries by **~60–80%** (1–2 passes instead of 5+ random re-rolls).
- **Zero Per-Image Cost:** Runs 100% free against your own ComfyUI server (`127.0.0.1:8188` or LAN) with bundled workflows:

| Studio Model | Workflow File | Sampler / Steps | Capabilities |
| :--- | :--- | :--- | :--- |
| `krea2` | [`src/app/api/workflow_api.json`](src/app/api/workflow_api.json) | Euler, 8 steps | Fast GGUF (`0.75 / 1.0 / 1.5 MP`) + spatial layout |
| `flux-edit` | [`src/app/api/flux_edit.json`](src/app/api/flux_edit.json) | `Flux2Scheduler` + Euler, 4 steps | Dual reference image editing (up to 2 images) + spatial layout |
| `ideogram4` | [`src/app/api/ideogram4.json`](src/app/api/ideogram4.json) | `BasicScheduler` + AuraFlow, 28 steps | Native `[x, y, w, h]` region composition (`0.5 / 1.0 / 1.5 MP`) |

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

### Option A: Install Android Preview APK
Install the prebuilt Android APK directly on a device to test the app:
- [Download APK (Expo EAS Build)](https://expo.dev/accounts/kkrissshnaa/projects/GiveMore-Context/builds/da21bbcd-a1a5-4d89-b1e7-3c471b011cd2)

> Note: To generate images on a physical device, start ComfyUI with `--listen 0.0.0.0 --port 8188` on the same Wi-Fi network.

### Option B: Run From Source

#### 1. Install Dependencies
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
