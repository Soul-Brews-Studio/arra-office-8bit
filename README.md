# office-8bit (arra plugin)

Workspace > **Office** for arra Studio: the 8-bit office game
([Soul-Brews-Studio/office-8bit](https://github.com/Soul-Brews-Studio/office-8bit), Bevy compiled to WebAssembly, MIT)
running in Studio's WASM slot. arra's projects walk the floor; click one to open it in Search; the room is a setting.

## Install

```
oracle_plugin_install  { "source": "Soul-Brews-Studio/arra-office-8bit", "enable": true }
```

Or clone it into a plugin folder arra searches (`~/.arra/plugins/office-8bit`). Then add the game itself, which is not
in this repo (14 MB): build it with office-8bit's own script and copy the build beside `office.mjs`:

```
git clone https://github.com/Soul-Brews-Studio/office-8bit && cd office-8bit
./build.sh                    # cargo (wasm32-unknown-unknown, --bin oracle-8bit) + wasm-bindgen --target web -> dist/
cp dist/oracle-8bit_bg.wasm dist/oracle-8bit.js <plugin folder>/
```

Or `just wasm`: it finds the game (`$GAME`, else ghq's checkout, else a clone in `~/.cache/arra-office-8bit`), runs its
`build.sh` and copies both files here. `just app war-room` picks the app; `just` lists the rest.

Copy both files from the same build: the committed `oracle-8bit.js` glue was made with wasm-bindgen 0.2.114.

## How it works

- `office.mjs` runs the game in a same-origin iframe, so leaving the page ends it cleanly (Bevy has no shutdown on the web).
- Data in: `GET /api/oracles` becomes the game's agents (`window.__oracle_agents()`), most documents first.
- Out: clicking an agent calls `window.__oracle_show_popup(...)`; Studio shows a card with "Open in Search".
- The iframe defines every `window.__oracle_*` function the game imports (agents, show/hide popup, get_zoom,
  set_zoom_level, set_bg, zoom). Zoom − / level / + sit in Studio's title row; a game error is shown there too.

## Config

| key | default | |
|---|---|---|
| `app` | `office` | `office`, `war-room`, `race-track` or `superman` |
| `people` | `24` | how many projects walk the floor |
