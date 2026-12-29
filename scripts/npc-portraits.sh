#!/bin/sh
# Makes the small NPC portraits the tables show, from the full pictures in public/art/npcs.
# Run it after adding, changing or deleting one: a name with no picture just goes without. Needs a Mac (sips).
set -e
cd "$(dirname "$0")/.."
for picture in public/art/npcs/*.png; do
  name=$(basename "$picture" .png)
  small="src/components/npcs/$name.jpg"
  if [ "$picture" -nt "$small" ]; then
    sips -s format jpeg -s formatOptions 80 -Z 256 "$picture" --out "$small" > /dev/null
    echo "$name"
  fi
done
for small in src/components/npcs/*.jpg; do
  name=$(basename "$small" .jpg)
  if [ ! -e "public/art/npcs/$name.png" ]; then
    rm "$small"
    echo "$name removed"
  fi
done
