#!/bin/bash
# tools/crop.sh dir a b c d -> sheet.jpg, right part trimmed less; half-size tiles
cd "$1"; ffmpeg -v error -y -i $2.jpg -i $3.jpg -i $4.jpg -i $5.jpg -filter_complex "[0][1]hstack[x];[2][3]hstack[y];[x][y]vstack,scale=2400:-1" sheet.jpg
