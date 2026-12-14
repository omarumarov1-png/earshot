#!/bin/sh
# Build the app and publish it to the gh-pages branch (GitHub Pages: https://omarumarov1-png.github.io/earshot/)
set -e
cd "$(dirname "$0")/app" && npx vite build
cd dist && touch .nojekyll && rm -rf .git && git init -q && git checkout -q -b gh-pages && git add -A
git commit -qm "Build $(cd ../.. && git rev-parse --short HEAD)" && git push -qf https://github.com/omarumarov1-png/earshot.git gh-pages && rm -rf .git
echo "published"
