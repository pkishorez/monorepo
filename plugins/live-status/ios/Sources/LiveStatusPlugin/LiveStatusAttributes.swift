import ActivityKit
import Foundation

/// Shared Live Activity model compiled into both the plugin and the widget
/// extension so ActivityKit matches them by type name.
@available(iOS 16.1, *)
public struct LiveStatusAttributes: ActivityAttributes {
    public struct ListRow: Codable, Hashable {
        public var id: String
        public var label: String
        public var detail: String
        public var progress: Double?

        public init(id: String, label: String, detail: String, progress: Double? = nil) {
            self.id = id
            self.label = label
            self.detail = detail
            self.progress = progress
        }
    }

    public struct ContentState: Codable, Hashable {
        public var title: String
        public var subtitle: String?
        public var icon: String
        /// active | paused | done | failed
        public var state: String
        /// progress | status | timer | list
        public var kind: String
        /// 0...1 for progress, nil when indeterminate
        public var progress: Double?
        /// Short text shown in the compact Dynamic Island trailing pill
        public var badge: String
        /// Optional extra lines for `status`
        public var lines: [String]
        /// Timer target/start date for `timer`
        public var timerAt: Date?
        public var timerCountsDown: Bool
        /// Multi-item rows for `list` or folded `group`
        public var items: [ListRow]
        public var deepLink: String?

        public init(
            title: String,
            subtitle: String? = nil,
            icon: String = "activity",
            state: String = "active",
            kind: String = "status",
            progress: Double? = nil,
            badge: String = "",
            lines: [String] = [],
            timerAt: Date? = nil,
            timerCountsDown: Bool = true,
            items: [ListRow] = [],
            deepLink: String? = nil
        ) {
            self.title = title
            self.subtitle = subtitle
            self.icon = icon
            self.state = state
            self.kind = kind
            self.progress = progress
            self.badge = badge
            self.lines = lines
            self.timerAt = timerAt
            self.timerCountsDown = timerCountsDown
            self.items = items
            self.deepLink = deepLink
        }
    }

    /// Stable slot identifier (either the entry id or `group:<group>`).
    public var slotId: String

    public init(slotId: String) {
        self.slotId = slotId
    }
}
