#!/bin/zsh
# Renders the film end to end.  usage: ./render.sh [width=2560] [samples=64] [device=METAL|OPTIX|CUDA|CPU] [first frame=3] [last frame=623]
#   1. Blender (5.3, Cycles) renders the flight, film frames 3-623, into frames/ (frames already there are skipped)
#   2. comp.py: the opening ink drop, the ink and pigment bursts, the pine and the seal, silk weave, the night grade and slow
#      exposure levelling -> out/final/ and out/film.mp4 with the score
#   3. endcard.py: the Flowith watermark from 20.5 s and the 4 s end card -> out/release/, then out/film-endcard.mp4
# Needs Blender 5.3 on PATH, Python 3 with numpy, opencv-python and pillow, and ffmpeg.
set -e
cd "$(dirname "$0")"
W=${1:-2560}; SPP=${2:-64}; DEV=${3:-METAL}; F0=${4:-3}; F1=${5:-623}
VER=A blender -b -P flight.py -- peaks frames $W $SPP $F0-$F1 $DEV
VER=A SCORE=music/score.wav N=623 LAST3D=623 python3 comp.py assets frames out $W film
python3 endcard.py out/final out/release endcard.json
ffmpeg -y -v error -i music/score.wav -af "apad=whole_dur=29.9583" -t 29.9583 -c:a aac -b:a 256k out/score-endcard.m4a
ffmpeg -y -v error -framerate 24 -i out/release/%04d.png -i out/score-endcard.m4a -c:v libx264 -crf 16 -preset slow -pix_fmt yuv420p -c:a copy -movflags +faststart out/film-endcard.mp4
echo "done: out/film.mp4 (the film) and out/film-endcard.mp4 (with the watermark and the end card)"
