# The Covenant (*Het Verbond*) — 3D Historical RTS

**Play live in your browser (no install required):**  
👉 **https://acefoxy.github.io/het-verbond-rts/**

A full 3D real-time strategy game built with **Three.js + TypeScript + Vite**, inspired by *Age of Empires III & IV*, spanning 1,600 years of Old Testament history — from the tents of Abraham to the rebuilt walls of Jerusalem under Nehemiah. Supports **English (default)** and **Nederlands** via the built-in `EN / NL` switcher.

## Key Features

- **5 Historical Ages (I–V):** The Patriarchs, Exodus & Judges, The United Kingdom, Divided Kingdom & Assyria, and Exile & Return — with visible architectural evolution.
- **9 Asymmetric Civilizations:** Hebrews/Judah, Northern Kingdom of Israel, Egypt, Canaan/Philistia, Midian/Amalek, Aram-Damascus, Neo-Assyria, Neo-Babylonia, and Persia — each with unique units, techs, wonders, architectural palettes, and AI personalities.
- **Interactive 4K Satellite-Relief World Map Atlas:** Follow animated journeys across a photorealistic satellite-topographic Ancient Near East (with drifting clouds, glowing city lights & parchment toggle) — watch Abraham trek from **Ur of the Chaldeans via Haran into the Promised Land**, Moses cross the Red Sea, Assyria invade from Nineveh, and Nehemiah return from Persia, with pan/zoom, era territory borders, clickable mission pins, and all **9 Setpieces** directly on the map.
- **Next-Gen Browser 3D Graphics (Authentic Biblical Style):** 4 live cinematic atmospheres (**☀ Day**, **🌅 Golden Hour + River Mist**, **🌙 Moonlit Night + Glowing Windows**, **🌧 Storm Rain + Wet Reflections**) powered by 4 Poly Haven 1K HDRIs, normal-mapped PBR terrain splatting, depth-foam rivers with carved limestone arch bridges & animated sailboats, sculpted multi-species Mediterranean trees, layered Biblical citadels with rounded bastion towers & waving banners, volumetric fire & billowing smoke plumes, GTAO, and a **Cinematic** low-angle vista camera.
- **12 Campaigns (95 Missions) + 9 Hand-Crafted Biblical Setpieces:**
  - *Joseph in Egypt*, *Crossing the Red Sea*, *The Walls of Jericho*, *Gideon & the 300*, *David vs. Goliath*, *Elijah on Mount Carmel*, *Hezekiah vs. Sennacherib (Jerusalem 701)*, *Cyrus Takes Babylon*, and *Nehemiah: Trowel and Sword* — plus playable Empire Chronicles (Egypt, Philistia, Midian, Aram, Assyria, Babylon, Persia)!
- **Skirmish Lobby (1v1 & 2v2):** 4 Era Windows (Window A, B, C, Full Ladder), 8 Map Types, and 4 Difficulty Levels (**Peaceful — 5 min truce**, **Story**, **Normal**, **Hard**).
- **The Covenant Track (Faith / Favor):** Earn Faith via Altars, Tabernacle, Temple, prophets, and the 3D **Ark of the Covenant**; spend it on Hero powers and Council Decrees — or risk **Idolatry / Foreign Alliance** for an instant spike with Judgment risk.
- **Full RTS Controls & 3D Game Feel:** Fog of War, worker chopping/mining/building animations with tools & sparks, floating `+Wood`/`-HP` popups, building smoke/fire, weather effects, formations, Control Groups (`Ctrl+1..9`), Attack-Move (`A`), Rally Points, Garrisoning, Trade Caravans, procedural era music, and Save/Load.

---

## Run Locally

Requires **Node.js 18+**.

```bash
git clone https://github.com/acefoxy/het-verbond-rts.git
cd het-verbond-rts
npm install
npm run dev
```

Open **`http://localhost:5173`** in your browser.

---

## Controls

| Action | Control |
|---|---|
| Select units / buildings | Left-click or drag box |
| Select all units of same type | Double-click a unit |
| Move / Gather / Build / Attack | Right-click target |
| Garrison troops | Select units → Right-click friendly Tower, Fort, or Town Center |
| Set Rally Point | Select Barracks / Town Center → Right-click ground |
| Attack-Move | Press `A` + Left-click target area |
| Control Groups | `Ctrl+1..9` save · `1..9` recall · double-tap to center camera |
| Camera | `WASD` or Arrows · `Q`/`E` 90° rotate · Mouse wheel zoom |
| Send all idle workers to work | Click **Auto-Work** on the left HUD |
| Switch Language (`EN / NL`) | Click the **EN / NL** button in the Main Menu or top HUD |

## License & Assets
All bundled 3D `.glb` models in `public/models/` are **CC0 (Public Domain)**.
