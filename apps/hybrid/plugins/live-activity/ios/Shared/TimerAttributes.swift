import ActivityKit
import Foundation

/// A timer as a Live Activity: what it is for, which never changes, and
/// when it ends. The plugin starts it; the widget draws it. Both build this
/// same file, so iOS matches the two by its name.
@available(iOS 16.1, *)
public struct TimerAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        public var endsAt: Date

        public init(endsAt: Date) {
            self.endsAt = endsAt
        }
    }

    public var title: String

    public init(title: String) {
        self.title = title
    }
}
