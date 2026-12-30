import AVFoundation
import BackgroundTasks
import Foundation
import UIKit

/// Device test plugin for the community plugin features: Info.plist keys, resources, a privacy manifest,
/// background tasks, background URL sessions and app lifecycle hooks. The Test Lab page in Demo-App calls each
/// method and shows whether the result is the expected one.
final class TestLabPlugin: WefterPlugin {
    static let refreshTaskIdentifier = "dev.wefter.testlab.refresh"

    private var player: AVAudioPlayer?

    // MARK: App hooks

    /// Launch hook. Throws (after logging) when Test Lab asked for it, to show the next plugin still runs.
    override class func appDidFinishLaunching(options: [UIApplication.LaunchOptionsKey: Any]?) throws {
        if TestLabLog.takeThrowFlag() {
            TestLabLog.add("appDidFinishLaunching", "throwing on purpose (test-lab-order should still log)")
            throw WefterError(code: "TEST_LAB", message: "Test Lab: intentional launch hook failure")
        }
        TestLabLog.add("appDidFinishLaunching", "order: first")
    }

    /// Runs when the refresh task fires, or when triggered from the debugger (see Test Lab).
    override class func performBackgroundTask(_ task: BGTask) throws {
        TestLabLog.add("performBackgroundTask", task.identifier)
        task.setTaskCompleted(success: true)
    }

    override class func handleEventsForBackgroundURLSession(
        _ identifier: String,
        completion: @escaping () -> Void
    ) throws -> Bool {
        guard identifier == TestLabDownloader.sessionIdentifier else { return false }
        TestLabLog.add("handleEventsForBackgroundURLSession", identifier)
        TestLabDownloader.shared.resume(completion: completion)
        return true
    }

    // MARK: Methods

    /// iOS needs no permission for this plugin; the Android service needs the notification permission.
    // @WefterMethod
    func checkPermissions(payload: [String: Any], callback: @escaping (Result<Any, Error>) -> Void) throws {
        resolve(callback, data: ["notifications": "granted"])
    }

    // @WefterMethod
    func requestPermissions(payload: [String: Any], callback: @escaping (Result<Any, Error>) -> Void) throws {
        resolve(callback, data: ["notifications": "granted"])
    }

    // @WefterMethod
    func getHookLog(payload: [String: Any], callback: @escaping (Result<Any, Error>) -> Void) throws {
        resolve(callback, data: ["entries": TestLabLog.read()])
    }

    // @WefterMethod
    func clearHookLog(payload: [String: Any], callback: @escaping (Result<Any, Error>) -> Void) throws {
        TestLabLog.clear()
        resolve(callback)
    }

    // @WefterMethod
    func setThrowOnNextLaunch(payload: [String: Any], callback: @escaping (Result<Any, Error>) -> Void) throws {
        TestLabLog.setThrowFlag((payload["enabled"] as? Bool) ?? true)
        resolve(callback)
    }

    /// Values that only exist when plugin.json reached Info.plist.
    // @WefterMethod
    func readDeclaredValues(payload: [String: Any], callback: @escaping (Result<Any, Error>) -> Void) throws {
        let info = Bundle.main.infoDictionary ?? [:]
        resolve(callback, data: [
            "infoPlistValue": info["TestLabValue"] ?? NSNull(),
            "backgroundModes": info["UIBackgroundModes"] ?? [],
            "permittedTaskIds": info["BGTaskSchedulerPermittedIdentifiers"] ?? [],
        ])
    }

    /// Whether `googlechrome://` can be opened. iOS answers `false` for schemes not listed in
    /// LSApplicationQueriesSchemes, even when Chrome is installed.
    // @WefterMethod
    func canSeeOtherApp(payload: [String: Any], callback: @escaping (Result<Any, Error>) -> Void) throws {
        DispatchQueue.main.async {
            let visible = UIApplication.shared.canOpenURL(URL(string: "googlechrome://")!)
            self.resolve(callback, data: ["target": "googlechrome://", "visible": visible])
        }
    }

    /// The plugin's asset catalog image, as a PNG data URL.
    // @WefterMethod
    func getIcon(payload: [String: Any], callback: @escaping (Result<Any, Error>) -> Void) throws {
        guard let png = UIImage(named: "TestLabIcon")?.pngData() else {
            reject(callback, code: "NOT_FOUND", message: "TestLabIcon is not in the app's asset catalog")
            return
        }
        resolve(callback, data: ["dataUrl": "data:image/png;base64," + png.base64EncodedString()])
    }

    /// Plays the plugin's sound file. Turn off silent mode to hear it.
    // @WefterMethod
    func playChime(payload: [String: Any], callback: @escaping (Result<Any, Error>) -> Void) throws {
        guard let url = Bundle.main.url(forResource: "TestLabChime", withExtension: "wav") else {
            reject(callback, code: "NOT_FOUND", message: "TestLabChime.wav is not in the app bundle")
            return
        }
        player = try AVAudioPlayer(contentsOf: url)
        player?.play()
        resolve(callback, data: ["playing": true])
    }

    /// Submits a refresh task request. Trigger it from the debugger with the command Test Lab shows.
    // @WefterMethod
    func scheduleBackgroundTask(payload: [String: Any], callback: @escaping (Result<Any, Error>) -> Void) throws {
        let request = BGAppRefreshTaskRequest(identifier: Self.refreshTaskIdentifier)
        do {
            try BGTaskScheduler.shared.submit(request)
            TestLabLog.add("scheduleBackgroundTask", Self.refreshTaskIdentifier)
            resolve(callback, data: ["identifier": Self.refreshTaskIdentifier])
        } catch {
            reject(
                callback,
                code: "SCHEDULE_FAILED",
                message: "BGTaskScheduler refused the request (simulators don't support it): \(error.localizedDescription)"
            )
        }
    }

    // @WefterMethod
    func startBackgroundDownload(payload: [String: Any], callback: @escaping (Result<Any, Error>) -> Void) throws {
        TestLabDownloader.shared.start()
        resolve(callback, data: ["started": true])
    }

    // @WefterMethod
    func startService(payload: [String: Any], callback: @escaping (Result<Any, Error>) -> Void) throws {
        reject(callback, code: "UNAVAILABLE", message: "Foreground services are Android only")
    }

    // @WefterMethod
    func shareFile(payload: [String: Any], callback: @escaping (Result<Any, Error>) -> Void) throws {
        reject(callback, code: "UNAVAILABLE", message: "Tests the Android shell's file provider")
    }

    // @WefterMethod
    func okHttpVersion(payload: [String: Any], callback: @escaping (Result<Any, Error>) -> Void) throws {
        reject(callback, code: "UNAVAILABLE", message: "OkHttp (Gradle platform) is Android only")
    }

    // @WefterMethod
    func callAar(payload: [String: Any], callback: @escaping (Result<Any, Error>) -> Void) throws {
        reject(callback, code: "UNAVAILABLE", message: "The .aar is Android only")
    }
}
