#!/bin/bash
# Abre a ferramenta neste computador, para uso ou desenvolvimento.
set -e
cd "$(dirname "$0")/frontend"

command -v node > /dev/null || { echo "Node.js não encontrado. Instale a versão 20.19 ou mais nova: https://nodejs.org"; exit 1; }
[ -d node_modules ] || npm ci

echo "Abra http://localhost:5173 no navegador. Ctrl+C encerra."
exec npm run dev -- "$@"
