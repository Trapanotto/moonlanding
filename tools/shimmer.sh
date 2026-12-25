#!/bin/bash
# frame-to-frame flicker: tiny sideways steps, difference after removing the slow part: tools/shimmer.sh <outdir>
J=(); for i in 0 1 2 3 4 5 6 7; do J+=("f$i|cam(12-$i*.004,4,0,1.0,0,4)"); done
timeout 100 bash tools/out.sh $1 "${J[@]}" >/dev/null; cd $1
ffmpeg -v error -y -i f%d.jpg -vf "crop=iw:ih*.45:0:ih*.5,format=gray,tblend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-" -f null - | grep -o "YAVG=.*" | tr '\n' ' '
