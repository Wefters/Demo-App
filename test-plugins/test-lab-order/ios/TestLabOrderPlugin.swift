import Foundation
import UIKit

/// Device test plugin with only an app launch hook. It is listed after `test-lab` in wefter.config.json, so
/// the Test Lab hook log shows that hooks run in config order, and that a `test-lab` hook that throws doesn't
/// stop this one.
final class TestLabOrderPlugin: WefterPlugin {
    /// Runs at launch, after `test-lab`'s hook.
    override class func appDidFinishLaunching(options: [UIApplication.LaunchOptionsKey: Any]?) throws {
        TestLabOrderLog.add("appDidFinishLaunching", "order: second (listed after test-lab)")
    }
}

/// Appends to the hook log Test Lab shows. Same storage as `test-lab`'s log, kept separate so this plugin
/// works on its own.
enum TestLabOrderLog {
    static func add(_ event: String, _ detail: String) {
        let defaults = UserDefaults.standard
        var entries = defaults.array(forKey: "WefterTestLabLog") as? [[String: Any]] ?? []
        entries.append([
            "time": Date().timeIntervalSince1970 * 1000,
            "plugin": "test-lab-order",
            "event": event,
            "detail": detail,
        ])
        if entries.count > 200 { entries.removeFirst(entries.count - 200) }
        defaults.set(entries, forKey: "WefterTestLabLog")
    }
}
