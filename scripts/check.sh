#!/bin/sh
# Every check a pull request must pass. Run this before pushing.
set -eu
cd "$(dirname "$0")/.."
sh scripts/check-lines.sh
blood check
blood lint
blood test
blood build relive.main -o build/relive
./build/relive --version
