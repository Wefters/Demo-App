# test-lab (device test plugin)

Switches on every native feature added for community plugins, so they can be checked on a real device from
Demo-App's **Test Lab** page. Private: never published.

| Feature | Android | iOS |
|---|---|---|
| Components | foreground service (`dataSync`), `BOOT_COMPLETED` receiver, provider with meta-data | |
| Meta-data / Info.plist | `dev.wefter.testlab.API_KEY` from `pluginConfig.testLabApiKey` | `TestLabValue` |
| Other apps | `<queries>` for Chrome | `LSApplicationQueriesSchemes: googlechrome` |
| Resources | `drawable/test_lab_icon`, `raw/test_lab_chime` | `TestLabIcon` (asset catalog), `TestLabChime.wav`, privacy manifest |
| Dependencies | OkHttp BoM + versionless OkHttp, local `.aar`, jitpack repository | optional `.xcframework` (`scripts/make-xcframework.sh`, Mac only) |
| Hooks | `onApplicationCreate`, `onTrimMemory`, `onConfigurationChanged` | `appDidFinishLaunching`, `performBackgroundTask`, `handleEventsForBackgroundURLSession` |
| Background | | `ios.backgroundTasks`: `dev.wefter.testlab.refresh` |

Every native entry point writes to a hook log on the device; Test Lab shows it.

Rebuild the binary assets with `python3 scripts/make-assets.py` and `bash scripts/build-aar.sh` (then update
the `.aar` checksum in `plugin.json`).
