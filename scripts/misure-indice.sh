#!/usr/bin/env bash
# Montiamo la versione di riferimento e la copia corrente senza directory personali né rete.
set -euo pipefail
cd "$(dirname "$0")/.."
prova=test/ricerca-misure.mjs
if [[ "${3:-}" == memoria ]]; then prova=scripts/misure-memoria.mjs; fi
[[ -f "$1/motore/strumenti.mjs" && "$2" =~ ^[1-9]$ ]]
timeout 780 bwrap --clearenv --unshare-all --die-with-parent --new-session --ro-bind /usr /usr \
  --symlink usr/bin /bin --symlink usr/lib /lib --symlink usr/lib64 /lib64 --ro-bind /etc/ld.so.cache /etc/ld.so.cache \
  --proc /proc --dev /dev --size 67108864 --tmpfs /scratch --symlink scratch /tmp --chdir /hs \
  --setenv HOME /scratch --setenv TMPDIR /scratch --setenv PATH /usr/bin --setenv LC_ALL C.UTF-8 \
  --ro-bind "$PWD" /hs --ro-bind "$1" /prima -- /usr/bin/prlimit --cpu=700 --core=0 --nproc=128 --nofile=512 --fsize=67108864 -- \
  node --max-old-space-size=384 "$prova" serie "$2"
