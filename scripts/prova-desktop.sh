#!/usr/bin/env bash
# Finestra Electron reale, senza HOME, sessione grafica o rete dell'utente.
# Il profilo AppArmor di bwrap impedisce il secondo namespace Chromium solo in questa prova.
set -euo pipefail
cd "$(dirname "$0")/.."
moduli="$PWD/node_modules"
args=(--clearenv --unshare-all --die-with-parent --new-session --hostname prova
  --ro-bind /usr /usr --symlink usr/lib /lib --symlink usr/lib64 /lib64 --symlink usr/bin /bin
  --ro-bind /etc/ld.so.cache /etc/ld.so.cache --ro-bind /usr/bin/mawk /etc/alternatives/awk
  --ro-bind /etc/fonts /etc/fonts --ro-bind /var/cache/fontconfig /var/cache/fontconfig
  --proc /proc --dev /dev --size 268435456 --tmpfs /dev/shm
  --size 805306368 --tmpfs /scratch --symlink scratch /tmp --chdir /hs
  --setenv HOME /scratch --setenv TMPDIR /scratch --setenv PATH /usr/bin --setenv LC_ALL C.UTF-8
  --setenv XDG_RUNTIME_DIR /scratch/run --setenv XDG_CONFIG_HOME /scratch/config
  --ro-bind "$PWD" /hs --ro-bind "$moduli/electron/dist" /electron
  --ro-bind "$moduli/axe-core/axe.min.js" /axe.js --file 3 /etc/passwd --file 4 /etc/group --file 5 /etc/hosts)
if [[ -n "${1:-}" ]]; then
  [[ -d "$1" && ! -L "$1" ]] || exit 2
  args+=(--bind "$1" /foto)
fi
tempo=110
if [[ "${2:-}" == durata ]]; then
  [[ "${3:-30}" =~ ^(30|60|90|120)$ ]] || exit 2
  args+=(--setenv HS_PROVA durata --setenv HS_GIRI "${3:-30}")
  tempo=300
elif [[ "${2:-}" == variazioni ]]; then
  args+=(--setenv HS_PROVA variazioni)
  tempo=300
elif [[ "${2:-}" == tempi || "${2:-}" == tempi-copia ]]; then
  args+=(--setenv HS_PROVA "$2")
  if [[ "$2" == tempi-copia ]]; then
    [[ -z "$1" && -f "$4" && ! -L "$4" && "$4" == *.sql.gz ]] || exit 2
    args+=(--ro-bind "$4" /scratch/copia.sql.gz)
    if [[ "${5:-}" == aperture ]]; then args+=(--setenv HS_APERTURE 1); fi
  fi
  if [[ -n "${3:-}" ]]; then
    [[ -f "$3/desktop/main.mjs" ]]
    args+=(--ro-bind "$3" /prima --setenv HS_PRIMA 1)
  fi
fi
timeout -k 5s "$tempo" bwrap "${args[@]}" -- /usr/bin/prlimit --cpu="$tempo" --core=0 --nproc=768 --nofile=4096 --fsize=67108864 -- \
  /bin/bash -eu 3<<<"prova:x:$(id -u):$(id -g)::/scratch:/bin/bash" 4<<<"prova:x:$(id -g):" \
  5<<<"127.0.0.1 localhost prova" <<'FINE'
umask 077
mkdir -p /scratch/run /scratch/config /scratch/.X11-unix
ingresso=/hs/test/desktop.mjs
if [[ "${HS_PROVA:-}" == tempi ]]; then ingresso=/hs/test/carico-finestra.mjs; fi
if [[ "${HS_PROVA:-}" == tempi-copia ]]; then ingresso=/hs/test/tempi-copia.mjs; fi
if [[ "${HS_PROVA:-}" == durata ]]; then ingresso=/hs/test/desktop-durata.mjs; fi
if [[ "${HS_PROVA:-}" == variazioni ]]; then ingresso=/hs/test/tempi-sessione.mjs; fi
xvfb-run -a -e /scratch/x.log -s '-screen 0 1600x1080x24 -nolisten tcp' \
  /electron/electron --disable-gpu --disable-dev-shm-usage --no-sandbox --disable-background-networking \
  "$ingresso" > /scratch/prova.log 2>&1 || {
    if [[ "${HS_PROVA:-}" == tempi-copia ]]; then echo 'Misura della copia interrotta.'; exit 1; fi
    tail -10 /scratch/x.log
    tail -28 /scratch/prova.log
    exit 1
  }
grep '^OK ' /scratch/prova.log
FINE
