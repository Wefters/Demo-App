import Foundation

/// The hook log Test Lab shows: one line per native entry point that ran (launch hooks, background tasks,
/// background downloads). Kept in UserDefaults because most of these run when no page is open.
enum TestLabLog {
    private static let key = "WefterTestLabLog"
    private static let throwKey = "WefterTestLabThrowOnNextLaunch"
    private static let maxEntries = 200

    static func add(_ event: String, _ detail: String = "") {
        let defaults = UserDefaults.standard
        var entries = defaults.array(forKey: key) as? [[String: Any]] ?? []
        entries.append([
            "time": Date().timeIntervalSince1970 * 1000,
            "plugin": "test-lab",
            "event": event,
            "detail": detail,
        ])
        if entries.count > maxEntries { entries.removeFirst(entries.count - maxEntries) }
        defaults.set(entries, forKey: key)
    }

    static func read() -> [[String: Any]] {
        UserDefaults.standard.array(forKey: key) as? [[String: Any]] ?? []
    }

    static func clear() {
        UserDefaults.standard.removeObject(forKey: key)
    }

    /// Whether the next launch hook should throw, for the "a throwing hook doesn't stop the others" check.
    static func takeThrowFlag() -> Bool {
        let flag = UserDefaults.standard.bool(forKey: throwKey)
        if flag { UserDefaults.standard.set(false, forKey: throwKey) }
        return flag
    }

    static func setThrowFlag(_ value: Bool) {
        UserDefaults.standard.set(value, forKey: throwKey)
    }
}
