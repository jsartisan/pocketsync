#!/usr/bin/env bash
# Builds RetroArch for Android with Pokketsync's patch: it takes a core passed in the LIBRETRO
# intent extra from shared storage and copies it into its own cores folder, so Pokketsync can hand
# cores over. Upstream: https://github.com/libretro/RetroArch/pull/18402.
#
# Usage: retroarch/android/build.sh <output.apk>
# Needs JDK 11, the Android SDK (ANDROID_HOME) with NDK 22.0.7026061, git, curl and unzip.
# Signs with RELEASE_STORE_FILE, RELEASE_STORE_PASSWORD, RELEASE_KEY_ALIAS and
# RELEASE_KEY_PASSWORD when set, otherwise with the debug key.
# CI runs this on every change to this folder and publishes the APK from main
# (.github/workflows/retroarch-android.yml), so there is no need to build it by hand.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
version="$(cat "$here/VERSION")"
out="${1:?usage: build.sh <output.apk>}"
[[ "$out" == /* ]] || out="$PWD/$out"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

git clone --quiet --depth 1 --branch "v$version" https://github.com/libretro/RetroArch.git "$work/src"
git -C "$work/src" apply "$here/pocketsync.patch"

# The menu graphics, touch overlays, shaders and core info files ship inside the official APK of
# the same version, so the patched build carries exactly what the official one does.
curl --fail --location --silent --show-error \
  "https://buildbot.libretro.com/stable/$version/android/RetroArch_aarch64.apk" -o "$work/official.apk"
unzip -q "$work/official.apk" 'assets/*' -d "$work/official"
mv "$work/official/assets" "$work/src/pkg/android/phoenix/assets"

cd "$work/src/pkg/android/phoenix"
echo "sdk.dir=$ANDROID_HOME" > local.properties
signing=()
if [[ -n "${RELEASE_STORE_FILE:-}" ]]; then
  signing=(
    "-PRELEASE_STORE_FILE=$RELEASE_STORE_FILE"
    "-PRELEASE_STORE_PASSWORD=$RELEASE_STORE_PASSWORD"
    "-PRELEASE_KEY_ALIAS=$RELEASE_KEY_ALIAS"
    "-PRELEASE_KEY_PASSWORD=$RELEASE_KEY_PASSWORD"
  )
fi
./gradlew assembleAarch64Release --no-daemon ${signing[@]+"${signing[@]}"}
cp build/outputs/apk/aarch64/release/phoenix-aarch64-release.apk "$out"
