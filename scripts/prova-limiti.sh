#!/usr/bin/env bash
# Tutte le copie, comprese le più grandi, vivono solo in memoria nel processo isolato.
set -euo pipefail
cd "$(dirname "$0")/.."
timeout -k 5s 110 bwrap --clearenv --unshare-all --die-with-parent --new-session \
  --ro-bind /usr /usr --symlink usr/lib /lib --symlink usr/lib64 /lib64 --symlink usr/bin /bin \
  --ro-bind /etc/ld.so.cache /etc/ld.so.cache --proc /proc --dev /dev \
  --size 536870912 --tmpfs /scratch --symlink scratch /tmp --chdir /hs \
  --setenv HOME /scratch --setenv TMPDIR /scratch --setenv PATH /usr/bin --setenv LC_ALL C.UTF-8 \
  --ro-bind "$PWD" /hs -- /usr/bin/prlimit --cpu=90 --core=0 --nproc=128 --nofile=256 --fsize=224395264 -- \
  node --max-old-space-size=384 test/limiti.mjs "$@"
