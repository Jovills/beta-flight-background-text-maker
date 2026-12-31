#!/bin/bash
# Gets Betaflight with the text screen, and the compiler that belongs to it. Usage: get.sh <empty folder> [version]
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); v=${2:-2026.6.2}; gcc=13.3.1-1.1; sum=006c89337eced277fdf4c1c3bf3aebe55c85e8d52cba8d412009717fb781b959
case $v in
  2026.12.2) commit=f2dcc029b93038e3bb7db1f6add578cea8463cbb; parts="lib/modules/STM32C5 lib/modules/STM32H5 lib/modules/dronecan/libcanard lib/modules/mavlink";;
  2026.6.2) commit=e0b7bb01b17b21351057e9ead2d1ab39dd44fa16; parts="lib/modules/STM32C5 lib/modules/STM32H5 lib/modules/dronecan/libcanard";;
  2025.12.5) commit=7348054f268f0058574719c134e9f149565bb8ea; parts="";;
  4.5.5) commit=4adbd3ef7cb546947600e5f747bd5453c9573063; parts=""; gcc=10.3.1-2.3; sum=559dcf1c2dfddac513110fe23da0ef254032c09967eaa901f075515d51818719;;
  *) echo "There is no text screen for Betaflight $v"; exit 1;;
esac
mkdir -p "$1"; cd "$1"
git clone -q --depth 1 --branch "$v" https://github.com/betaflight/betaflight.git
cd betaflight
test "$(git rev-parse HEAD)" = "$commit"
git submodule update -q --init --checkout --depth 1 src/config $parts
git apply "$here/betaflight-$v-text-screen.patch"
cd ..
f=xpack-arm-none-eabi-gcc-$gcc
curl -sSfLO --retry 3 "https://github.com/xpack-dev-tools/arm-none-eabi-gcc-xpack/releases/download/v$gcc/$f-linux-x64.tar.gz"
echo "$sum  $f-linux-x64.tar.gz" | sha256sum -c -
mkdir gcc; tar xf "$f-linux-x64.tar.gz" -C gcc --strip-components 1
echo "Now: export PATH=$PWD/gcc/bin:\$PATH"
