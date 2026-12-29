#!/usr/bin/env bash
# Publishes docs/wiki to the repository's GitHub wiki.
# First, create any page on the repository's Wiki tab, so that the wiki exists.
set -euo pipefail

root=$(cd "$(dirname "$0")/.." && pwd)
origin=$(git -C "$root" remote get-url origin)
wiki=${1:-${origin%.git}.wiki.git}
work=$(mktemp -d)
trap 'rm -rf -- "${work:?}"' EXIT

git clone --quiet "$wiki" "$work/wiki"
cp -R "$root/docs/wiki/." "$work/wiki/"

# Wiki links name the page, without the .md that links in the repository need.
for page in "$work"/wiki/*.md; do
	sed -E 's/\]\(([A-Za-z_-]+)\.md\)/](\1)/g' "$page" > "$page.tmp"
	mv "$page.tmp" "$page"
done

git -C "$work/wiki" add -A
if git -C "$work/wiki" diff --cached --quiet; then
	echo "The wiki is already up to date."
	exit 0
fi
git -C "$work/wiki" commit --quiet -m "Update documentation from docs/wiki"
git -C "$work/wiki" push --quiet
echo "Wiki published."
