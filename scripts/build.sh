#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../assets"
build="${ESBUILD:-npx --yes esbuild}"
$build core/index.ts --bundle --format=esm --target=es2022 --minify-syntax=false | sed -E '/^\/\/ /d; s,/\* @__PURE__ \*/ ,,g' > js/morph.js
$build core/index.ts --bundle --format=iife --global-name=Morph --target=es2022 --minify | sed -E '/^\/\/ /d' > js/morph.global.js
