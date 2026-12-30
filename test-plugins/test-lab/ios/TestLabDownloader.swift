import Foundation

/// A background URLSession download. Start it, then send the app to the background: iOS finishes the
/// download without the app and wakes it with `handleEventsForBackgroundURLSession`.
final class TestLabDownloader: NSObject, URLSessionDownloadDelegate {
    static let shared = TestLabDownloader()
    static let sessionIdentifier = "dev.wefter.testlab.download"

    /// About 20 MB, so there is time to leave the app before it finishes.
    private static let url = URL(string: "https://speed.cloudflare.com/__down?bytes=20000000")!

    /// The completion handler iOS passed to `handleEventsForBackgroundURLSession`, called once all events
    /// are delivered.
    private var backgroundCompletion: (() -> Void)?

    private lazy var session: URLSession = {
        let configuration = URLSessionConfiguration.background(withIdentifier: Self.sessionIdentifier)
        configuration.sessionSendsLaunchEvents = true
        return URLSession(configuration: configuration, delegate: self, delegateQueue: nil)
    }()

    func start() {
        session.downloadTask(with: Self.url).resume()
        TestLabLog.add("download.start", "20 MB background download")
    }

    /// Reconnects to the session after iOS woke the app for it.
    func resume(completion: @escaping () -> Void) {
        backgroundCompletion = completion
        _ = session
    }

    func urlSession(_ session: URLSession, downloadTask: URLSessionDownloadTask, didFinishDownloadingTo location: URL) {
        let size = (try? FileManager.default.attributesOfItem(atPath: location.path)[.size] as? NSNumber)?.intValue ?? 0
        TestLabLog.add("download.finished", "\(size) bytes")
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        if let error {
            TestLabLog.add("download.failed", error.localizedDescription)
        }
    }

    func urlSessionDidFinishEvents(forBackgroundURLSession session: URLSession) {
        DispatchQueue.main.async {
            TestLabLog.add("download.eventsDelivered", "calling the system completion handler")
            self.backgroundCompletion?()
            self.backgroundCompletion = nil
        }
    }
}
