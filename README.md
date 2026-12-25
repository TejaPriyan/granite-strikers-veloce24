# 🏎️ Granite Strikers: Veloce-24 Overdrive (React + Three.js 120Hz Studio)

**Live Game:** [tejapriyan-granite-strikers.vercel.app](https://tejapriyan-granite-strikers.vercel.app/)

[![CI](https://github.com/TejaPriyan/granite-strikers-veloce24/actions/workflows/ci.yml/badge.svg)](https://github.com/TejaPriyan/granite-strikers-veloce24/actions/workflows/ci.yml)

Built around the **Gold #24 Hot Wheels Dimachinni Veloce**, **Neon Pink Kinetic Core**, **Blue Circular Warp Ring**, and **Yellow L-Shaped Perimeter Line** on polished granite.

---

## 🚀 Quick Start (Local Development)

The project is fully compiled and ready to play:

```bash
# 1. Install dependencies
npm install

# 2. Start the Vite development server
npm run dev

# 3. Production build
npm run build
```

---

## 🌐 One-Click Deployment (Vercel / Render / Netlify)

- **Vercel**: Framework Preset `Vite`, Build Command `npm run build`, Output Directory `dist`.
- **Render**: Create Static Site, Build Command `npm install && npm run build`, Publish Directory `dist`.
- **Netlify**: Publish Directory `dist`, Build Command `npm run build`.

---

## 🎮 Features Included

### 1. ⚙️ Sub-Stepped 120Hz Three.js Physics Engine
- **Center-Mass Kinetic Strikes**: Strikes aligned within 38° of center of mass trigger direct $1.45\times$ impulse smashes with neon pink shockwaves.
- **Grazing Magnus Curve-Spin**: Off-center hits impart up to 3000 RPM tangential spin, causing active curved trajectories on the high-gloss granite surface.
- **Warp Ring Vortex Acceleration**: Passing through the blue circular center ring bends and accelerates puck trajectories.

### 2. 🖥️ 5 Synchronized HTML5 Canvases
1. **3D WebGL Arena Canvas**: Polished granite table with reflections, procedural Hot Wheels Dimachinni Veloce #24 with #24 livery, rotating wheels, glowing pink kinetic core, underglow, warp ring, and yellow perimeter lines.
2. **2D Anime Speedlines & Lock-On HUD Canvas**: High-speed dynamic speedlines and real-time 3D-to-2D projected lock-on reticle tracking target pucks with distance and strike recommendations.
3. **2D Live Tactical Radar Canvas**: Mini-map with real-time vector headings, player markers, curving puck trails, and 60 RPM sweep radar.
4. **2D Roof Co-Pilot ("Piko") Canvas**: Animated cybernetic co-pilot with blinking eyes, bobbing LED antenna, and reactive speech feedback.
5. **2D Telemetry Waveform Canvas**: Real-time dual oscilloscope graphing speed (0–82 km/h) and Magnus spin (RPM).

### 3. 🎬 21s Real-Video Sim Mode
Reconstructs all 4 key flicks from the real 21-second action clip:
- **0:03 (Flick 1)**: The Center Kinetic Strike (78 km/h smash into north pocket).
- **0:08 (Flick 2)**: The East Granite Bank Ricochet (grazing Magnus spin bank shot).
- **0:12 (Flick 3)**: The Warp Ring Curve (ultra-high RPM curve through the blue vortex).
- **0:17 (Flick 4)**: The 82 km/h Overdrive Goal (terminal velocity strike into northern goal).
- Features timeline scrubber, play/pause, quick-jump keyframe buttons, and live telemetry playback.

### 4. 🪪 CR80 PVC Holo Player ID Badge
- Modeled to exact CR80 credit card proportions ($85.60 \times 53.98\text{ mm}$).
- Interactive 3D tilt tracking responding to cursor movement.
- Holographic rainbow refraction strip with gold foil borders.
- 1-Click 300 DPI high-resolution PNG license export.

### 5. 👥 Play With Friends & Controls
- **Single Player**: Striker vs. field puck targets.
- **Same-Screen 2-Player**: Player 1 (`WASD` + `Space` boost) vs. Player 2 (`Arrow Keys` + `Enter` boost).
- **Cross-Tab Multiplayer**: Native `BroadcastChannel` room code system for instant two-tab local play.
- **Touch / Mobile Mode**: On-screen virtual analog joystick and turbo button.
- **3 Granite Circuits**: Obsidian Granite, Imperial Gold Granite, and Cyber Warp Granite.
- **Procedural Web Audio Engine**: Oscillator synthesizers for engine rev, boost whoosh, kinetic smash, Magnus spin whistle, and goal fanfare.
