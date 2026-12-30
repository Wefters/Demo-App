#!/usr/bin/env bash
# Builds binaries/test-lab-native.aar from native-src/ with javac and jar (any JDK 11+), then prints the
# checksum to put in plugin.json. Run from the plugin folder: bash scripts/build-aar.sh
set -euo pipefail
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/classes" "$work/aar"
javac --release 8 -nowarn -d "$work/classes" native-src/dev/wefter/testlab/nativelib/TestLabNative.java
(cd "$work/classes" && jar cf "$work/aar/classes.jar" .)
cat > "$work/aar/AndroidManifest.xml" <<'XML'
<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="dev.wefter.testlab.nativelib">
    <uses-sdk android:minSdkVersion="21" />
</manifest>
XML
: > "$work/aar/R.txt"
mkdir -p binaries
rm -f binaries/test-lab-native.aar
(cd "$work/aar" && zip -X -q -r "$OLDPWD/binaries/test-lab-native.aar" AndroidManifest.xml classes.jar R.txt)
echo "Built binaries/test-lab-native.aar. Its checksum changes with each build: run"
echo "  wefter plugin checksum binaries/test-lab-native.aar"
echo "and put the result in plugin.json (nativeDependencies.android.aars[0].sha256)."
