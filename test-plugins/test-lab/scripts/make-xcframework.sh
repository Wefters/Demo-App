#!/usr/bin/env bash
# Optional, macOS with Xcode only: builds binaries/TestLabNative.xcframework (a tiny Swift framework with
# one function) for device and simulator. Then:
#   1. wefter plugin checksum binaries/TestLabNative.xcframework
#   2. add to plugin.json under nativeDependencies:
#        "ios": { "xcframeworks": [{ "path": "binaries/TestLabNative.xcframework", "sha256": "<checksum>" }] }
#   3. wefter sync, and call TestLabNative.greeting() from TestLabPlugin.swift (import TestLabNative).
set -euo pipefail
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/src"
cat > "$work/src/TestLabNative.swift" <<'SWIFT'
public enum TestLabNative {
    public static func greeting() -> String { "Hello from TestLabNative.xcframework" }
}
SWIFT
build() { # sdk, target triple, output dir
  mkdir -p "$3/TestLabNative.framework/Modules"
  xcrun --sdk "$1" swiftc -emit-library -module-name TestLabNative -target "$2" \
    -emit-module-path "$3/TestLabNative.framework/Modules/TestLabNative.swiftmodule/$2.swiftmodule" \
    -enable-library-evolution -emit-module-interface-path "$3/TestLabNative.framework/Modules/TestLabNative.swiftmodule/$2.swiftinterface" \
    -Xlinker -install_name -Xlinker @rpath/TestLabNative.framework/TestLabNative \
    -o "$3/TestLabNative.framework/TestLabNative" "$work/src/TestLabNative.swift"
  /usr/libexec/PlistBuddy -c "Add :CFBundleIdentifier string dev.wefter.testlab.native" \
    -c "Add :CFBundleName string TestLabNative" -c "Add :CFBundleExecutable string TestLabNative" \
    -c "Add :CFBundlePackageType string FMWK" -c "Add :CFBundleShortVersionString string 1.0" \
    -c "Add :CFBundleVersion string 1" -c "Add :MinimumOSVersion string 15.0" \
    "$3/TestLabNative.framework/Info.plist" >/dev/null
}
build iphoneos arm64-apple-ios15.0 "$work/device"
build iphonesimulator arm64-apple-ios15.0-simulator "$work/sim"
rm -rf binaries/TestLabNative.xcframework
xcodebuild -create-xcframework \
  -framework "$work/device/TestLabNative.framework" \
  -framework "$work/sim/TestLabNative.framework" \
  -output binaries/TestLabNative.xcframework
echo "Built binaries/TestLabNative.xcframework (arm64 device and arm64 simulator)."
