#!/bin/sh
# Lanza el workflow "consulta" y descifra el resultado aquí con ~/.luka-cash/consulta.key.
# Uso: scripts/leer-consulta.sh [codigos|eventos|por_ip] [horas]
set -eu
C="${1:-codigos}"; HRS="${2:-24}"; R=lukapay/luka-cash-api; K="$HOME/.luka-cash/consulta.key"
[ -r "$K" ] || { echo "falta $K" >&2; exit 1; }
gh workflow run consulta.yml -R "$R" -f consulta="$C" -f horas="$HRS" >/dev/null
sleep 5
ID=$(gh run list -R "$R" -w consulta.yml -L 1 --json databaseId -q '.[0].databaseId')
gh run watch "$ID" -R "$R" --exit-status >/dev/null
D=$(mktemp -d); trap 'rm -rf "$D"' EXIT
gh run download "$ID" -R "$R" -n consulta -D "$D"
S=$(openssl pkeyutl -decrypt -inkey "$K" -pkeyopt rsa_padding_mode:oaep -in "$D/llave.enc"); export S
openssl enc -d -aes-256-cbc -pbkdf2 -pass env:S -in "$D/datos.enc"
