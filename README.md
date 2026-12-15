# Sky-Heart Chronicles

A 3D floating-island fantasy action-adventure game built with **Three.js** and **Vite**.

🌐 **Live Demo:** [sky-heart-chronicles.vercel.app](https://sky-heart-chronicles.vercel.app/)

---

## Features

- **7 Handcrafted Stages:**
  1. **Aetherhaven Village** — Safe Introduction
  2. **Whisperwind Grove** — Exploration & Stepping Isles
  3. **Sunken Spire Ruins** — Switches & Moving Platforms
  4. **Cloudburst Strait** — Sky-Skiff Sea Crossing
  5. **Skyway Speedway** — Pocket Kart Ring Challenge
  6. **Starforge Sky-Dock** — Bolt & The Rocket Launch
  7. **Slime Citadel** — Fortress & King Gloop Boss Fight
- **Custom 3D Engine & Gameplay:**
  - Third-person adventure camera with orbit controls (`Q` / `C`)
  - Melee combat, spin attack, dodge roll, and platforming physics
  - Procedural Web Audio sound effects & VFX particle system
  - Full keyboard/mouse support plus touch virtual joystick for mobile devices

---

## Controls

| Action | Keyboard / Mouse |
| --- | --- |
| **Move** | `W` `A` `S` `D` or Arrow Keys |
| **Jump** | `Space` |
| **Attack** | `J` or Left Mouse Click |
| **Spin Attack** | `R` |
| **Dodge / Roll** | `Shift` or `K` |
| **Interact** | `E`, `F`, or `Enter` |
| **Orbit Camera** | `Q` / `C` |
| **Pause** | `Esc` or `P` |

---

## Tech Stack

- [Three.js](https://threejs.org/) (`^0.172.0`) — 3D WebGL rendering & GLTF model loading
- [Vite](https://vitejs.dev/) (`^6.0.0`) — Development server & production bundler
- Vanilla JavaScript (ES Modules) & CSS

---

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18 or higher recommended)
- npm (included with Node.js)

### Installation & Local Development

```bash
# 1. Clone the repository
git clone https://github.com/hazemahmedramadan/Sky-hearts-game.git
cd Sky-hearts

# 2. Install dependencies
npm install

# 3. Start the development server
npm run dev
```

### Build for Production

```bash
# Build into dist/
npm run build

# Preview the production build locally
npm run preview
```

---

## Project Structure

```text
Sky-hearts/
├── models/              # GLTF 3D models (characters, enemies, islands, vehicles)
├── src/
│   ├── engine/          # Asset loader, audio, camera, collision, input, VFX
│   ├── game/            # Player controller, enemies, stages, world builder
│   ├── styles/          # Game UI & HUD stylesheets
│   ├── ui/              # HUD, menus, modals, virtual joystick
│   └── main.js          # Main game loop & orchestrator
├── index.html           # Entry HTML
├── package.json         # Dependencies & scripts
└── vite.config.js       # Vite configuration & model asset plugin
```

---

## License

This project is licensed under the [MIT License](./LICENSE).
