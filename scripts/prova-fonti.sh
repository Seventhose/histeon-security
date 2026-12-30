#!/usr/bin/env bash
# Database effimero in uno spazio isolato. Nessun montaggio del pannello personale.
set -euo pipefail
cd "$(dirname "$0")/.."
ramo=.local/share/mainwp-linux/strumenti/runtime/mariadb-10.11.20-linux-systemd-x86_64
timeout 100 bwrap --clearenv --unshare-all --die-with-parent --new-session \
  --ro-bind /usr /usr --symlink usr/lib /lib --symlink usr/lib64 /lib64 --symlink usr/bin /bin \
  --ro-bind /etc/ld.so.cache /etc/ld.so.cache --ro-bind /usr/bin/mawk /etc/alternatives/awk \
  --proc /proc --dev /dev --size 805306368 --tmpfs /scratch --symlink scratch /tmp --chdir /hs \
  --setenv HOME /scratch --setenv TMPDIR /scratch --setenv PATH /usr/bin --setenv LC_ALL C.UTF-8 \
  --ro-bind "$PWD" /hs --ro-bind "$HOME/$ramo" "/scratch/$ramo" --setenv DB "/scratch/$ramo" \
  --ro-bind "$(readlink -f /usr/bin/php)" /php --setenv HS_PHP_CLI /php \
  --hostname prova --file 3 /etc/passwd --file 4 /etc/group --file 5 /etc/hosts \
  -- /usr/bin/prlimit --cpu=80 --core=0 --nproc=256 --nofile=1024 --fsize=201326592 -- /bin/bash -eu \
  3<<<"prova:x:$(id -u):$(id -g)::/scratch:/bin/bash" 4<<<"prova:x:$(id -g):" 5<<<"127.0.0.1 localhost prova" <<'FINE'
set -o pipefail
umask 077
socket=/scratch/.local/share/mainwp-linux/run/mariadb.sock
mkdir -p "$(dirname "$socket")" /scratch/db
db=(--no-defaults --basedir="$DB" --datadir=/scratch/db --skip-name-resolve)
"$DB/scripts/mariadb-install-db" "${db[@]}" --auth-root-authentication-method=socket --auth-root-socket-user=prova \
  --skip-test-db > /scratch/inizio 2>&1 || { tail -12 /scratch/inizio; exit 1; }
"$DB/bin/mariadbd" "${db[@]}" --socket="$socket" --pid-file=/scratch/server.pid --skip-networking \
  --innodb-buffer-pool-size=32M --innodb-log-file-size=16M --log-error=/scratch/errori &
pid=$!
trap 'kill "$pid" 2>/dev/null || true; wait "$pid" || true' EXIT
args=(--no-defaults --protocol=SOCKET --socket="$socket")
for _ in {1..120}; do
  if "$DB/bin/mariadb" "${args[@]}" -e 'SELECT 1' > /dev/null 2>&1; then break; fi
  if ! kill -0 "$pid"; then tail -10 /scratch/errori; exit 1; fi
  sleep .1
done
"$DB/bin/mariadb" "${args[@]}" <<'SQL'
CREATE DATABASE mainwp;
USE mainwp;
CREATE TABLE m_mainwp_wp (id INT, url TEXT, ignorata TEXT, plugins LONGTEXT, themes LONGTEXT, suspended INT, is_staging INT);
CREATE TABLE m_mainwp_wp_sync (wpid INT, dtsSync BIGINT, sync_errors TEXT);
CREATE TABLE m_mainwp_wp_options (wpid INT, name TEXT, value TEXT);
INSERT INTO m_mainwp_wp VALUES
(23,'https://esempio.invalid/?q=riservato','dell''esempio, ()',JSON_ARRAY(JSON_OBJECT('slug','woocommerce/woo.php','version','9.8.5','active',1,'name','L''esempio (uno, due)')), '[{"slug":"bricks","version":"1.0","active":0,"parent_active":1}]',0,0),
(41,'https://prova.invalid','privato',NULL,'[]',1,1);
INSERT INTO m_mainwp_wp_sync VALUES (41,1700000001,'riservato'),(23,1700000000,'');
INSERT INTO m_mainwp_wp_options VALUES (23,'site_info','{"wpversion":"6.5.1","altro":"privato"}'),(41,'altro','riservato');
SQL
"$DB/bin/mariadb-dump" "${args[@]}" --single-transaction --hex-blob --databases mainwp > /scratch/prova.sql
node test/contratto-pc.mjs fonti
node test/fonti.mjs --pannello
node --input-type=module <<'JS'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
import { daMainWPLinux } from './fonti/catalogo.mjs'
const riferimento = '/scratch/precedente.sql.gz'
const sql = readFileSync('/scratch/prova.sql', 'utf8').replace('6.5.1', '6.5.2').replace('1700000000', '1699999999')
writeFileSync(riferimento, gzipSync(sql), { flag: 'wx' })
const verifica = { precedente: { byte: 1, sha256: '0'.repeat(64) } }
assert.equal((await daMainWPLinux(undefined, verifica)).tipo, 'pannello')
assert.equal(verifica.impronta, undefined)
const testo = execFileSync(process.execPath, ['bin/catalogo.mjs', '--mainwp', '--variazioni', riferimento], { encoding: 'utf8' })
assert.doesNotMatch(testo, /riservato|privato|\.invalid|https?:|[a-f0-9]{64}/)
const { righe, totali } = JSON.parse(testo)
assert.equal(totali.confrontati, 2)
assert.equal(totali.variati, 1)
assert.equal(righe[0].id, 23)
assert.equal(righe[0].inferiori, 1)
assert.equal(righe[1].stato, 'incerto')
console.log('OK Confronto tra copia precedente e pannello MariaDB locale, nessun riuso sul socket.')
JS
FINE
