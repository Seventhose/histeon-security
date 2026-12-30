#!/usr/bin/env bash
# Controllo dei file tracciati, oppure di un'esportazione senza Git indicata esplicitamente.
# Le corrispondenze non vengono mai stampate. Un errore di lettura deve interrompere il controllo.
set -euo pipefail
cd "$(dirname "$0")/.."
pattern='-----BEGIN [A-Z ]*PRIVATE KEY-----|gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{50,}|AKIA[0-9A-Z]{16}|sk-[A-Za-z0-9]{32,}|(password|passwd|secret|api[_-]?key|token)["'"'"']?\s*[:=]\s*["'"'"'][A-Za-z0-9+/_=-]{20,}["'"'"']'
elenca_sorgenti() {
  if [[ $# == 0 ]]; then
    [[ "$(git rev-parse --show-toplevel)" -ef "$PWD" ]] || return 2
    git ls-files -z
  elif [[ $# == 1 && "$1" == --copia && ! -e .git && ! -L .git ]]; then
    find . ! -type d -print0
  else
    return 2
  fi
}

# grep restituisce 1 quando non trova righe e 2 se non riesce a leggerle.
cerca_righe() {
  grep "$@" || [[ $? == 1 ]]
}

esamina_sorgenti() {
  local file totale=0
  local -a gruppo=()
  while IFS= read -r -d '' file; do
    [[ -f "$file" && ! -L "$file" ]] || return 2
    gruppo+=("$file")
    totale=$((totale + 1))
    if (( ${#gruppo[@]} == 128 )); then
      cerca_righe -HnIiE -e "$pattern" -- "${gruppo[@]}" || return 2
      gruppo=()
    fi
  done
  (( totale > 0 )) || return 2
  if (( ${#gruppo[@]} )); then cerca_righe -HnIiE -e "$pattern" -- "${gruppo[@]}" || return 2; fi
}

if ! n=$(elenca_sorgenti "$@" | esamina_sorgenti |
  cerca_righe -viE 'example|dummy|fake|test-key|placeholder|xxxxx' |
  cerca_righe -vE '([a-z0-9])\1{7}-' | wc -l); then
  echo 'Controllo dei sorgenti incompleto. Verifica la cartella e i permessi.' >&2
  exit 2
fi
if (( n )); then
  echo "Possibili segreti in $n righe. Contenuto omesso." >&2
  exit 1
fi
echo "Nessun segreto trovato."
