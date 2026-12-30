import Foundation
import UIKit

/// Opt-in device test plugin: the `aps-environment` entitlement and the silent push hook. A device token
/// proves the entitlement reached the signed app; a `content-available` push containing `"testLab": true`
/// while the app is in the background adds a line to the Test Lab hook log.
final class TestLabPushPlugin: WefterPlugin {
    private var pendingRegistration: ((Result<Any, Error>) -> Void)?

    override class func didReceiveRemoteNotification(
        _ userInfo: [AnyHashable: Any],
        completion: @escaping (UIBackgroundFetchResult) -> Void
    ) throws -> Bool {
        guard userInfo["testLab"] != nil else { return false }
        let state = UIApplication.shared.applicationState == .background ? "background" : "foreground"
        TestLabPushLog.add("didReceiveRemoteNotification", "silent push while in \(state)")
        completion(.newData)
        return true
    }

    // @WefterMethod
    func registerForPush(payload: [String: Any], callback: @escaping (Result<Any, Error>) -> Void) throws {
        pendingRegistration = callback
        DispatchQueue.main.async { UIApplication.shared.registerForRemoteNotifications() }
    }

    override func didRegisterForRemoteNotifications(deviceToken: Data) {
        let token = deviceToken.map { String(format: "%02x", $0) }.joined()
        if let callback = pendingRegistration {
            resolve(callback, data: ["token": token])
        }
        pendingRegistration = nil
    }

    override func didFailToRegisterForRemoteNotifications(error: Error) {
        if let callback = pendingRegistration {
            reject(callback, code: "REGISTRATION_FAILED", message: error.localizedDescription)
        }
        pendingRegistration = nil
    }
}

/// Appends to the hook log Test Lab shows, in the same storage as `test-lab`'s log.
enum TestLabPushLog {
    static func add(_ event: String, _ detail: String) {
        let defaults = UserDefaults.standard
        var entries = defaults.array(forKey: "WefterTestLabLog") as? [[String: Any]] ?? []
        entries.append([
            "time": Date().timeIntervalSince1970 * 1000,
            "plugin": "test-lab-push",
            "event": event,
            "detail": detail,
        ])
        if entries.count > 200 { entries.removeFirst(entries.count - 200) }
        defaults.set(entries, forKey: "WefterTestLabLog")
    }
}
