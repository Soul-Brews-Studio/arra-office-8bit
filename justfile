# office-8bit: Workspace > Office for arra Studio.  `just` lists the recipes.
# ORACLE_URL: the arra server (default http://localhost:47778).
# GAME: a checkout of Soul-Brews-Studio/office-8bit (default: ghq's, else a clone in ~/.cache/arra-office-8bit).
oracle := env_var_or_default("ORACLE_URL", "http://localhost:47778")
plugins := env_var_or_default("ARRA_PLUGINS", env_var("HOME") + "/.arra/plugins")

default:
    @just --list

# build the game with its own build.sh and copy the .wasm and its glue here (14 MB, not in git)
wasm:
    #!/usr/bin/env bash
    set -euo pipefail
    here="$(pwd)"; game="${GAME:-}"
    if [ -z "$game" ] && command -v ghq >/dev/null; then game="$(ghq list -p --exact Soul-Brews-Studio/office-8bit | head -1)"; fi
    if [ -z "$game" ]; then
      game="${XDG_CACHE_HOME:-$HOME/.cache}/arra-office-8bit/game"
      [ -d "$game/.git" ] || git clone --depth 1 https://github.com/Soul-Brews-Studio/office-8bit "$game"
    fi
    echo "game: $game"
    (cd "$game" && ./build.sh)
    cp "$game/dist/oracle-8bit_bg.wasm" "$game/dist/oracle-8bit.js" "$here/"
    ls -l oracle-8bit_bg.wasm oracle-8bit.js

# the page module parses and the game is here
check:
    node --check office.mjs
    @[ -f oracle-8bit_bg.wasm ] && echo "ok: oracle-8bit_bg.wasm present" || echo "missing oracle-8bit_bg.wasm: run 'just wasm'"

# which app the game opens: office | war-room | race-track | superman
app name:
    curl -sL -X POST {{oracle}}/api/plugins/catalog/office-8bit -H 'content-type: application/json' -d '{"config":{"app":"{{name}}"}}' -o /dev/null -w '%{http_code}\n'

# copy this checkout into arra's plugin folder (a no-op when it already is that folder)
install:
    #!/usr/bin/env bash
    set -euo pipefail
    dest="{{plugins}}/office-8bit"
    if [ "$(cd "$dest" 2>/dev/null && pwd -P)" = "$(pwd -P)" ]; then echo "already installed here: $dest"; exit 0; fi
    mkdir -p "$dest"
    rsync -a --exclude .git ./ "$dest/"
    echo "installed: $dest (arra picks it up without a restart)"
