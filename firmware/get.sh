#!/bin/bash
# Gets Betaflight 2026.6.2 with the text screen, and the compiler. Usage: get.sh <empty folder>
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); mkdir -p "$1"; cd "$1"
git clone -q --depth 1 --branch 2026.6.2 https://github.com/betaflight/betaflight.git
cd betaflight
test "$(git rev-parse HEAD)" = e0b7bb01b17b21351057e9ead2d1ab39dd44fa16
git submodule update -q --init --checkout --depth 1 src/config lib/modules/STM32C5 lib/modules/STM32H5 lib/modules/dronecan/libcanard
git apply "$here/betaflight-2026.6.2-text-screen.patch"
cd ..
f=xpack-arm-none-eabi-gcc-13.3.1-1.1-linux-x64.tar.gz
curl -sSfLO "https://github.com/xpack-dev-tools/arm-none-eabi-gcc-xpack/releases/download/v13.3.1-1.1/$f"
echo "006c89337eced277fdf4c1c3bf3aebe55c85e8d52cba8d412009717fb781b959  $f" | sha256sum -c -
tar xf "$f"
echo "Now: export PATH=$PWD/xpack-arm-none-eabi-gcc-13.3.1-1.1/bin:\$PATH"
