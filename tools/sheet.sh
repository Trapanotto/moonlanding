#!/bin/bash
# tools/sheet.sh dir a b c d -> sheet.jpg (2x2)
cd "$1"; ffmpeg -v error -y -i $2.jpg -i $3.jpg -i $4.jpg -i $5.jpg -filter_complex "[0][1]hstack[x];[2][3]hstack[y];[x][y]vstack" sheet.jpg
