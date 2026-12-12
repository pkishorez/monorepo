import ActivityKit
import Foundation

/// Shared Live Activity model compiled into both the plugin and the widget
/// extension so ActivityKit matches them by type name.
/// Every app owns ONE single Live Activity (`slotId == "app"`) that adapts
/// between single-task view and multi-task hub view, tinted by the user's theme.
@available(iOS 16.1, *)
public struct LiveStatusAttributes: ActivityAttributes {
    public struct ListRow: Codable, Hashable {
        public var id: String
        public var icon: String
        public var label: String
        public var detail: String
        public var progress: Double?
        public var highlight: Bool

        public init(
            id: String,
            icon: String = "activity",
            label: String,
            detail: String,
            progress: Double? = nil,
            highlight: Bool = false
        ) {
            self.id = id
            self.icon = icon
            self.label = label
            self.detail = detail
            self.progress = progress
            self.highlight = highlight
        }
    }

    public struct ContentState: Codable, Hashable {
        /// light | dark | paper | midnight | forest
        public var theme: String
        public var title: String
        public var subtitle: String?
        public var icon: String
        /// active | paused | done | failed
        public var state: String
        /// progress | status | timer | list
        public var kind: String
        /// 0...1 for progress, nil when indeterminate
        public var progress: Double?
        /// Strict short token (<= 4 chars) for compact Dynamic Island trailing pill (zero ellipsis)
        public var compactMetric: String
        /// Primary rolling metric for expanded trailing & Lock Screen (e.g. "44%", "3", "1:42")
        public var expandedMetric: String
        /// Optional muted secondary suffix beside expandedMetric (e.g. "· +2", "active")
        public var expandedSuffix: String
        /// Timer target/start date when kind == "timer"
        public var timerAt: Date?
        public var timerCountsDown: Bool
        /// Crisp rows shown below the title for multi-file downloads, threads, or mixed hubs
        public var items: [ListRow]
        public var deepLink: String?

        public init(
            theme: String = "dark",
            title: String,
            subtitle: String? = nil,
            icon: String = "activity",
            state: String = "active",
            kind: String = "status",
            progress: Double? = nil,
            compactMetric: String = "",
            expandedMetric: String = "",
            expandedSuffix: String = "",
            timerAt: Date? = nil,
            timerCountsDown: Bool = true,
            items: [ListRow] = [],
            deepLink: String? = nil
        ) {
            self.theme = theme
            self.title = title
            self.subtitle = subtitle
            self.icon = icon
            self.state = state
            self.kind = kind
            self.progress = progress
            self.compactMetric = compactMetric
            self.expandedMetric = expandedMetric
            self.expandedSuffix = expandedSuffix
            self.timerAt = timerAt
            self.timerCountsDown = timerCountsDown
            self.items = items
            self.deepLink = deepLink
        }
    }

    /// Always "app" — one single unified Live Activity per application.
    public var slotId: String

    public init(slotId: String = "app") {
        self.slotId = slotId
    }
}
