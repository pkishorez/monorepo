import ActivityKit
import Foundation

/// Shared Live Activity model compiled into both the plugin and the widget
/// extension so ActivityKit matches them by type name.
/// Every app owns ONE single Live Activity (`slotId == "app"`) anchored by the
/// app's own display name, styled with the user's active Web Platform theme.
@available(iOS 16.1, *)
public struct LiveStatusAttributes: ActivityAttributes {
    public struct ListRow: Codable, Hashable {
        public var id: String
        public var icon: String
        public var label: String
        public var detail: String
        public var progress: Double?
        /// active | paused | done | failed
        public var state: String
        /// True when the label is a filename so SwiftUI preserves both prefix and extension.
        public var middleTruncate: Bool
        /// Optional resolved deep-link URL opened when tapping this specific row.
        public var deepLink: String?

        public init(
            id: String,
            icon: String = "activity",
            label: String,
            detail: String,
            progress: Double? = nil,
            state: String = "active",
            middleTruncate: Bool = false,
            deepLink: String? = nil
        ) {
            self.id = id
            self.icon = icon
            self.label = label
            self.detail = detail
            self.progress = progress
            self.state = state
            self.middleTruncate = middleTruncate
            self.deepLink = deepLink
        }
    }

    public struct ContentState: Codable, Hashable {
        /// light | dark | paper | midnight | forest
        public var theme: String
        /// Host app display name (e.g. "Hybrid", "Connect") read from Bundle.main.
        public var appName: String
        public var title: String
        public var subtitle: String?
        public var subtitleTrailing: String?
        public var icon: String
        /// active | paused | done | failed
        public var state: String
        /// progress | status | timer | list
        public var kind: String
        /// 0...1 for determinate progress, nil when indeterminate or non-progress.
        public var progress: Double?
        /// True when kind == "progress" and total size is unknown.
        public var indeterminate: Bool
        /// Total count of active/live items represented in this island.
        public var itemCount: Int
        /// True when 2+ unrelated tasks are active -> segmented ring + count in compact/minimal.
        public var isMixed: Bool
        /// Strict short token (<= 4 chars) for compact trailing pill (zero ellipsis).
        public var compactMetric: String
        /// Primary rolling metric for expanded trailing & Lock Screen (e.g. "44%", "62%", "4").
        public var expandedMetric: String
        /// Optional muted secondary suffix beside expandedMetric (e.g. "live", "5 files", "MB").
        public var expandedSuffix: String
        /// Timer target/start date when kind == "timer" (single timer).
        public var timerAt: Date?
        public var timerCountsDown: Bool
        /// Hairline-separated rows (capped at 2 with bars or 3 without bars so expanded never clips).
        public var items: [ListRow]
        /// Optional single-line footer below a hairline for totals or overflow summary.
        public var footerLeft: String?
        public var footerRight: String?
        public var deepLink: String?

        public init(
            theme: String = "dark",
            appName: String = "App",
            title: String,
            subtitle: String? = nil,
            subtitleTrailing: String? = nil,
            icon: String = "activity",
            state: String = "active",
            kind: String = "status",
            progress: Double? = nil,
            indeterminate: Bool = false,
            itemCount: Int = 1,
            isMixed: Bool = false,
            compactMetric: String = "",
            expandedMetric: String = "",
            expandedSuffix: String = "",
            timerAt: Date? = nil,
            timerCountsDown: Bool = true,
            items: [ListRow] = [],
            footerLeft: String? = nil,
            footerRight: String? = nil,
            deepLink: String? = nil
        ) {
            self.theme = theme
            self.appName = appName
            self.title = title
            self.subtitle = subtitle
            self.subtitleTrailing = subtitleTrailing
            self.icon = icon
            self.state = state
            self.kind = kind
            self.progress = progress
            self.indeterminate = indeterminate
            self.itemCount = itemCount
            self.isMixed = isMixed
            self.compactMetric = compactMetric
            self.expandedMetric = expandedMetric
            self.expandedSuffix = expandedSuffix
            self.timerAt = timerAt
            self.timerCountsDown = timerCountsDown
            self.items = items
            self.footerLeft = footerLeft
            self.footerRight = footerRight
            self.deepLink = deepLink
        }
    }

    /// Always "app" — one single unified Live Activity per application.
    public var slotId: String

    public init(slotId: String = "app") {
        self.slotId = slotId
    }
}
