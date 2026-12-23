#!/bin/bash
# Compila a ferramenta, se for preciso, e a abre neste computador.
# Para desenvolver, use `npm run dev` em frontend/.
set -e
cd "$(dirname "$0")/frontend"

command -v node > /dev/null || { echo "Node.js não encontrado. Instale a versão 20.19 ou mais nova: https://nodejs.org"; exit 1; }
[ -d node_modules ] || npm ci

pacote=dist/plsweb.tar.gz
if [ ! -f "$pacote" ] || [ -n "$(find src public/videos.json index.html package.json vite.config.ts ../r/plsweb -newer "$pacote" -print -quit)" ]; then
  echo "Compilando. Leva cerca de um minuto."
  npm run build
fi

echo "Abra http://localhost:5173 no navegador. Ctrl+C encerra."
exec npx vite preview --port 5173 --strictPort "$@"
