#!/bin/bash
# crops of the boulder pictures side by side: tools/boulderzoom.sh <outdir of boulders.sh>
cd "$1"
ffmpeg -v error -y -i a.jpg -vf "crop=iw*.24:ih*.34:iw*.40:ih*.42,scale=900:-1" za.jpg
ffmpeg -v error -y -i c.jpg -vf "crop=iw*.24:ih*.34:iw*.43:ih*.30,scale=900:-1" zc.jpg
ffmpeg -v error -y -i d.jpg -vf "crop=iw*.24:ih*.34:iw*.43:ih*.22,scale=900:-1" zd.jpg
ffmpeg -v error -y -i za.jpg -i zc.jpg -i zd.jpg -filter_complex hstack=3 z.jpg
