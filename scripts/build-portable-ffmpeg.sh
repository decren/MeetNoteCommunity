#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
mkdir -p target/portable
cd target/portable
src=ffmpeg-8.0.1.tar.xz
if ! echo "05ee0b03119b45c0bdb4df654b96802e909e0a752f72e4fe3794f487229e5a41  $src" | shasum -a 256 -c -; then
  curl -fLsS --retry 2 --max-time 360 "https://ffmpeg.org/releases/$src" -o "$src"
  echo "05ee0b03119b45c0bdb4df654b96802e909e0a752f72e4fe3794f487229e5a41  $src" | shasum -a 256 -c -
fi
tar -xf "$src"
cd ffmpeg-8.0.1
export PATH=/usr/bin:/bin MACOSX_DEPLOYMENT_TARGET=14.2
./configure --disable-autodetect --disable-network --disable-doc --disable-debug --disable-ffplay --disable-ffprobe --disable-devices --disable-shared --enable-static --disable-everything --enable-ffmpeg --enable-protocol=file,pipe,fd --enable-demuxer=mov,matroska,ogg,wav,aiff,flac,mp3,aac,caf,asf,mpegts,avi,concat,pcm_s16le,pcm_f32le --enable-muxer=mp4,mov,ipod,adts,wav,pcm_s16le,pcm_f32le,flac,ogg,segment,null --enable-decoder='pcm_*,aac*,alac,mp3*,mp2*,flac,vorbis,opus,ac3,eac3,wmav*,adpcm_*' --enable-encoder='pcm_*,aac,flac' --enable-parser='aac*,ac3,flac,mpegaudio,opus,vorbis' --enable-filter='a*,volume,pan,silencedetect,loudnorm,highpass,lowpass,concat' --enable-bsf=aac_adtstoasc
make -j5 ffmpeg
./ffmpeg -version
