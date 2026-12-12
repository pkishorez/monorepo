import ActivityKit
import Foundation
import UIKit
import UserNotifications

/// Notification names posted by sibling native plugins (such as BackgroundDownload)
/// so they can drive LiveStatus while JavaScript is suspended in the background.
public extension Notification.Name {
    static let kestackLiveStatusUpsert = Notification.Name("kestack.live-status.upsert")
    static let kestackLiveStatusEnd = Notification.Name("kestack.live-status.end")
}

/// Manages all LiveStatus entries on iOS inside ONE single Live Activity per app
/// (`slotId == "app"`), anchored by the host app's display name, tinted by the
/// user's selected Web Platform theme, with stable insertion ordering, short
/// background-task continuity, and automatic local-notification fallback.
public final class LiveStatusManager {
    public static let shared = LiveStatusManager()

    private static let themeKey = "kestack.live-status.theme"
    private static let appSlotId = "app"

    var onChange: (([[String: Any]]) -> Void)?

    private let queue = DispatchQueue(label: "kestack.live-status.state")
    private var entries: [String: [String: Any]] = [:]
    private var entryOrder: [String: Int] = [:]
    private var nextOrder: Int = 0
    private var dismissWork: [String: DispatchWorkItem] = [:]
    private var lastActivityUpdate: Date = .distantPast
    private var themeName: String
    private var backgroundTaskId: UIBackgroundTaskIdentifier = .invalid

    private static var hostAppName: String {
        let info = Bundle.main.infoDictionary
        if let display = info?["CFBundleDisplayName"] as? String, !display.isEmpty {
            return display
        }
        if let name = info?["CFBundleName"] as? String, !name.isEmpty {
            return name
        }
        return "App"
    }

    private static var hostUrlScheme: String? {
        if let types = Bundle.main.infoDictionary?["CFBundleURLTypes"] as? [[String: Any]] {
            for entry in types {
                if let schemes = entry["CFBundleURLSchemes"] as? [String],
                   let first = schemes.first(where: { !$0.isEmpty }) {
                    return first
                }
            }
        }
        return Bundle.main.bundleIdentifier
    }

    private static func resolveDeepLinkUrl(_ raw: String?) -> String? {
        guard let raw, !raw.isEmpty else { return nil }
        if raw.contains("://") { return raw }
        guard let scheme = hostUrlScheme, !scheme.isEmpty else { return nil }
        let normalized = raw.hasPrefix("/") ? raw : "/\(raw)"
        return "\(scheme)://open\(normalized)"
    }

    private init() {
        self.themeName = UserDefaults.standard.string(forKey: Self.themeKey) ?? "dark"
        NotificationCenter.default.addObserver(
            forName: .kestackLiveStatusUpsert,
            object: nil,
            queue: nil
        ) { [weak self] note in
            guard let payload = note.userInfo?["entry"] as? [String: Any] else { return }
            self?.upsert(raw: payload) { _ in }
        }
        NotificationCenter.default.addObserver(
            forName: .kestackLiveStatusEnd,
            object: nil,
            queue: nil
        ) { [weak self] note in
            guard let id = note.userInfo?["id"] as? String else { return }
            let state = note.userInfo?["state"] as? String
            let title = note.userInfo?["title"] as? String
            let subtitle = note.userInfo?["subtitle"] as? String
            let dismissAfterMs = note.userInfo?["dismissAfterMs"] as? Double ?? 0
            self?.end(id: id, title: title, subtitle: subtitle, state: state, dismissAfterMs: dismissAfterMs) {}
        }
        NotificationCenter.default.addObserver(
            forName: UIApplication.didEnterBackgroundNotification,
            object: nil,
            queue: nil
        ) { [weak self] _ in
            self?.beginBackgroundTaskIfNeeded()
        }
        NotificationCenter.default.addObserver(
            forName: UIApplication.willEnterForegroundNotification,
            object: nil,
            queue: nil
        ) { [weak self] _ in
            self?.endBackgroundTask()
        }
    }

    private func beginBackgroundTaskIfNeeded() {
        queue.async {
            let hasOpen = self.entries.values.contains { Self.isActive($0) }
            guard hasOpen else { return }
            DispatchQueue.main.async {
                guard self.backgroundTaskId == .invalid else { return }
                self.backgroundTaskId = UIApplication.shared.beginBackgroundTask(
                    withName: "kestack.live-status.active"
                ) { [weak self] in
                    self?.endBackgroundTask()
                }
            }
        }
    }

    private func endBackgroundTask() {
        DispatchQueue.main.async {
            guard self.backgroundTaskId != .invalid else { return }
            let id = self.backgroundTaskId
            self.backgroundTaskId = .invalid
            UIApplication.shared.endBackgroundTask(id)
        }
    }

    func support() -> [String: Any] {
        if #available(iOS 16.2, *) {
            if ActivityAuthorizationInfo().areActivitiesEnabled {
                return ["surface": "live-activity", "permission": "granted"]
            }
            return [
                "surface": "local-notification",
                "permission": "granted",
                "fallbackReason": "ActivitiesTurnedOff"
            ]
        }
        return [
            "surface": "local-notification",
            "permission": "granted",
            "fallbackReason": "IosTooOld"
        ]
    }

    func setTheme(_ raw: [String: Any], completion: @escaping () -> Void) {
        queue.async {
            if let name = raw["name"] as? String, !name.isEmpty {
                let normalized = ["light", "dark", "paper", "midnight", "forest"].contains(name) ? name : "dark"
                if normalized != self.themeName {
                    self.themeName = normalized
                    UserDefaults.standard.set(normalized, forKey: Self.themeKey)
                    let snapshot = self.orderedEntries()
                    if !snapshot.isEmpty {
                        self.syncSurfaces(entries: snapshot, changedId: nil, previousState: nil, force: true)
                    }
                }
            }
            completion()
        }
    }

    func list(completion: @escaping ([[String: Any]]) -> Void) {
        queue.async {
            completion(self.orderedEntries())
        }
    }

    func upsert(raw: [String: Any], completion: @escaping ([String: Any]) -> Void) {
        queue.async {
            guard let id = raw["id"] as? String, !id.isEmpty else {
                completion(raw)
                return
            }
            self.dismissWork[id]?.cancel()
            self.dismissWork[id] = nil

            let previousState = self.entries[id]?["state"] as? String
            let wasNew = self.entries[id] == nil
            if self.entryOrder[id] == nil {
                self.entryOrder[id] = self.nextOrder
                self.nextOrder += 1
            }

            var entry = raw
            entry["updatedAt"] = (raw["updatedAt"] as? Double) ?? (Date().timeIntervalSince1970 * 1000)
            if entry["icon"] == nil {
                let kind = (entry["body"] as? [String: Any])?["kind"] as? String ?? "status"
                entry["icon"] = kind == "progress" ? "download" : (kind == "timer" ? "timer" : "activity")
            }
            if entry["group"] == nil { entry["group"] = NSNull() }
            if entry["subtitle"] == nil { entry["subtitle"] = NSNull() }
            if entry["deepLink"] == nil { entry["deepLink"] = NSNull() }

            self.entries[id] = entry
            let snapshot = self.orderedEntries()
            self.onChange?(snapshot)
            let stateChanged = previousState != (entry["state"] as? String)
            self.syncSurfaces(entries: snapshot, changedId: id, previousState: previousState, force: wasNew || stateChanged)
            completion(entry)
        }
    }

    func end(
        id: String,
        title: String?,
        subtitle: String?,
        state: String?,
        dismissAfterMs: Double,
        completion: @escaping () -> Void
    ) {
        queue.async {
            self.dismissWork[id]?.cancel()
            self.dismissWork[id] = nil

            if var current = self.entries[id], dismissAfterMs > 0 {
                let previousState = current["state"] as? String
                if let title { current["title"] = title }
                if let subtitle { current["subtitle"] = subtitle }
                current["state"] = state ?? "done"
                current["updatedAt"] = Date().timeIntervalSince1970 * 1000
                self.entries[id] = current
                let snapshot = self.orderedEntries()
                self.onChange?(snapshot)
                self.syncSurfaces(entries: snapshot, changedId: id, previousState: previousState, force: true)

                let work = DispatchWorkItem { [weak self] in
                    guard let self else { return }
                    self.dismissWork[id] = nil
                    self.entries.removeValue(forKey: id)
                    self.entryOrder.removeValue(forKey: id)
                    let next = self.orderedEntries()
                    self.onChange?(next)
                    self.syncSurfaces(entries: next, changedId: id, previousState: nil, force: true)
                    if next.isEmpty { self.endBackgroundTask() }
                }
                self.dismissWork[id] = work
                self.queue.asyncAfter(deadline: .now() + dismissAfterMs / 1000, execute: work)
                completion()
                return
            }

            self.entries.removeValue(forKey: id)
            self.entryOrder.removeValue(forKey: id)
            let snapshot = self.orderedEntries()
            self.onChange?(snapshot)
            self.syncSurfaces(entries: snapshot, changedId: id, previousState: nil, force: true)
            if snapshot.isEmpty { self.endBackgroundTask() }
            completion()
        }
    }

    /// Stable insertion ordering so rows never jump around as progress ticks.
    private func orderedEntries() -> [[String: Any]] {
        entries.values.sorted { lhs, rhs in
            let lId = lhs["id"] as? String ?? ""
            let rId = rhs["id"] as? String ?? ""
            let lOrder = entryOrder[lId] ?? Int.max
            let rOrder = entryOrder[rId] ?? Int.max
            if lOrder != rOrder { return lOrder < rOrder }
            return lId < rId
        }
    }

    private func syncSurfaces(entries: [[String: Any]], changedId: String?, previousState: String?, force: Bool) {
        let canLiveActivity: Bool
        if #available(iOS 16.2, *) {
            canLiveActivity = ActivityAuthorizationInfo().areActivitiesEnabled
        } else {
            canLiveActivity = false
        }

        if canLiveActivity {
            if #available(iOS 16.2, *) {
                syncSingleLiveActivity(entries: entries, changedId: changedId, previousState: previousState, force: force)
            }
        } else if let changedId, let entry = entries.first(where: { ($0["id"] as? String) == changedId }) {
            let state = entry["state"] as? String ?? "active"
            if (state == "done" || state == "failed") && state != previousState {
                postFallbackNotification(entry: entry)
            }
        }
    }

    @available(iOS 16.2, *)
    private func syncSingleLiveActivity(entries: [[String: Any]], changedId: String?, previousState: String?, force: Bool) {
        let composed = Self.composeAppState(entries: entries, theme: themeName, appName: Self.hostAppName)
        let now = Date()

        Task {
            let existing = Activity<LiveStatusAttributes>.activities

            guard let composed else {
                for activity in existing {
                    await activity.end(nil, dismissalPolicy: .immediate)
                }
                return
            }

            // Keep only ONE single Live Activity for the entire app (`slotId == "app"`).
            let primary = existing.first(where: { $0.attributes.slotId == Self.appSlotId })
            for stale in existing where stale.id != primary?.id {
                await stale.end(nil, dismissalPolicy: .immediate)
            }

            if let primary {
                if !force && now.timeIntervalSince(self.lastActivityUpdate) < 0.35 {
                    return
                }
                self.lastActivityUpdate = now
                await primary.update(ActivityContent(state: composed.content, staleDate: composed.staleDate))
            } else {
                self.lastActivityUpdate = now
                _ = try? Activity.request(
                    attributes: LiveStatusAttributes(slotId: Self.appSlotId),
                    content: ActivityContent(state: composed.content, staleDate: composed.staleDate),
                    pushType: nil
                )
            }
        }

        if let changedId, let entry = entries.first(where: { ($0["id"] as? String) == changedId }) {
            let state = entry["state"] as? String ?? "active"
            if (state == "done" || state == "failed") && state != previousState {
                postFallbackNotification(entry: entry)
            }
        }
    }

    private func postFallbackNotification(entry: [String: Any]) {
        DispatchQueue.main.async {
            guard UIApplication.shared.applicationState != .active else { return }
            let id = entry["id"] as? String ?? UUID().uuidString
            let title = entry["title"] as? String ?? "Status update"
            let state = entry["state"] as? String ?? "done"
            let subtitle = entry["subtitle"] as? String
            let content = UNMutableNotificationContent()
            content.title = state == "failed" ? "\(title) failed" : title
            content.body = subtitle ?? (state == "failed" ? "Tap to review." : "Finished.")
            content.sound = .default
            if let deepLink = entry["deepLink"] as? String {
                content.userInfo = ["cap_extra": ["data": deepLink]]
            }
            let request = UNNotificationRequest(
                identifier: "kestack-live-status:\(id)",
                content: content,
                trigger: nil
            )
            UNUserNotificationCenter.current().add(request)
        }
    }

    // MARK: - Option A Editorial Ledger Composition

    @available(iOS 16.1, *)
    private struct Composed {
        let content: LiveStatusAttributes.ContentState
        let staleDate: Date?
    }

    @available(iOS 16.1, *)
    private static func composeAppState(entries: [[String: Any]], theme: String, appName: String) -> Composed? {
        guard !entries.isEmpty else { return nil }

        // 1. Single entry active -> clean single-task ledger
        if entries.count == 1 {
            return singleEntryState(entry: entries[0], theme: theme, appName: appName)
        }

        // Preserve insertion order when bucketing groups
        var groupOrder: [String] = []
        var byGroup: [String: [[String: Any]]] = [:]
        var standalone: [[String: Any]] = []
        for entry in entries {
            if let group = entry["group"] as? String, !group.isEmpty {
                if byGroup[group] == nil { groupOrder.append(group) }
                byGroup[group, default: []].append(entry)
            } else {
                standalone.append(entry)
            }
        }

        // 2. Same-group batch (e.g. 5 files downloading in group "downloads")
        if standalone.isEmpty && byGroup.count == 1, let group = groupOrder.first, let members = byGroup[group] {
            return sameGroupState(group: group, members: members, theme: theme, appName: appName)
        }

        // 3. Mixed multi-task workload (e.g. files + focus timers + threads)
        var logicalRows: [LiveStatusAttributes.ListRow] = []
        for group in groupOrder {
            guard let members = byGroup[group] else { continue }
            if members.count == 1, let single = members.first {
                logicalRows.append(rowFor(entry: single))
            } else {
                let agg = aggregateProgress(members)
                let st = aggregateState(members)
                let pct = agg.map { "\(Int(($0 * 100).rounded()))%" } ?? "\(members.count)"
                let label = "\(group.prefix(1).uppercased())\(group.dropFirst()) (\(members.count))"
                logicalRows.append(
                    LiveStatusAttributes.ListRow(
                        id: "group:\(group)",
                        icon: members.first?["icon"] as? String ?? "download",
                        label: label,
                        detail: st == "failed" ? "Failed" : (st == "paused" ? "Paused" : pct),
                        progress: agg,
                        state: st,
                        middleTruncate: false,
                        deepLink: resolveDeepLinkUrl(members.first?["deepLink"] as? String)
                    )
                )
            }
        }
        for each in standalone {
            logicalRows.append(rowFor(entry: each))
        }

        let hasProgressBar = logicalRows.contains { $0.progress != nil }
        let maxVisible = hasProgressBar ? 2 : 3
        let visibleRows = Array(logicalRows.prefix(maxVisible))
        let overflowRows = Array(logicalRows.dropFirst(maxVisible))

        let (footerLeft, footerRight) = summarizeOverflow(overflowRows)
        let totalCount = entries.count
        let state = aggregateState(entries)

        let compactMetric: String
        let expandedMetric: String
        let expandedSuffix: String
        if state == "done" {
            compactMetric = "✓"
            expandedMetric = "Done"
            expandedSuffix = ""
        } else if state == "failed" {
            compactMetric = "!"
            expandedMetric = "Failed"
            expandedSuffix = ""
        } else if state == "paused" {
            compactMetric = "❚❚"
            expandedMetric = "Paused"
            expandedSuffix = ""
        } else {
            compactMetric = "\(totalCount)"
            expandedMetric = "\(totalCount)"
            expandedSuffix = "live"
        }

        return Composed(
            content: LiveStatusAttributes.ContentState(
                theme: theme,
                appName: appName,
                title: "\(totalCount) live",
                subtitle: nil,
                subtitleTrailing: nil,
                icon: "activity",
                state: state,
                kind: "list",
                progress: nil,
                indeterminate: false,
                itemCount: totalCount,
                isMixed: true,
                compactMetric: compactMetric,
                expandedMetric: expandedMetric,
                expandedSuffix: expandedSuffix,
                timerAt: nil,
                timerCountsDown: true,
                items: visibleRows,
                footerLeft: footerLeft,
                footerRight: footerRight,
                deepLink: resolveDeepLinkUrl(entries.first?["deepLink"] as? String)
            ),
            staleDate: nil
        )
    }

    @available(iOS 16.1, *)
    private static func sameGroupState(
        group: String,
        members: [[String: Any]],
        theme: String,
        appName: String
    ) -> Composed {
        let agg = aggregateProgress(members)
        let pct = agg.map { "\(Int(($0 * 100).rounded()))%" } ?? "\(members.count)"
        let state = aggregateState(members)

        let allRows = members.map { rowFor(entry: $0) }
        let hasProgressBar = allRows.contains { $0.progress != nil }
        let maxVisible = hasProgressBar ? 2 : 3
        let visibleRows = Array(allRows.prefix(maxVisible))
        let hiddenCount = max(0, members.count - visibleRows.count)

        let failedCount = members.filter { ($0["state"] as? String) == "failed" }.count
        let pausedCount = members.filter { ($0["state"] as? String) == "paused" }.count

        let footerLeft: String?
        if failedCount > 0 && pausedCount > 0 {
            footerLeft = "\(pausedCount) paused · Tap to retry failed"
        } else if failedCount > 0 {
            footerLeft = "\(failedCount) failed · Tap to retry"
        } else if let bytes = aggregateBytesSubtitle(members) {
            footerLeft = bytes
        } else if pausedCount > 0 {
            footerLeft = "\(pausedCount) paused"
        } else {
            footerLeft = "\(members.count) \(group)"
        }
        let footerRight = hiddenCount > 0 ? "+\(hiddenCount) more" : nil

        let unitLabel = group == "downloads" ? "files" : "items"
        let expandedMain: String
        let expandedSub: String
        if state == "done" {
            expandedMain = "Done"
            expandedSub = ""
        } else if state == "failed" {
            expandedMain = "Failed"
            expandedSub = ""
        } else if state == "paused" {
            expandedMain = "Paused"
            expandedSub = ""
        } else {
            expandedMain = pct
            expandedSub = "\(members.count) \(unitLabel)"
        }

        return Composed(
            content: LiveStatusAttributes.ContentState(
                theme: theme,
                appName: appName,
                title: "\(group.prefix(1).uppercased())\(group.dropFirst())",
                subtitle: nil,
                subtitleTrailing: nil,
                icon: members.first?["icon"] as? String ?? "download",
                state: state,
                kind: "list",
                progress: agg,
                indeterminate: agg == nil && state == "active",
                itemCount: members.count,
                isMixed: false,
                compactMetric: state == "done" ? "✓" : (state == "failed" ? "!" : pct),
                expandedMetric: expandedMain,
                expandedSuffix: expandedSub,
                timerAt: nil,
                timerCountsDown: true,
                items: visibleRows,
                footerLeft: footerLeft,
                footerRight: footerRight,
                deepLink: resolveDeepLinkUrl(members.first?["deepLink"] as? String)
            ),
            staleDate: nil
        )
    }

    @available(iOS 16.1, *)
    private static func singleEntryState(entry: [String: Any], theme: String, appName: String) -> Composed {
        let title = entry["title"] as? String ?? ""
        let subtitle = entry["subtitle"] as? String
        let icon = entry["icon"] as? String ?? "activity"
        let state = entry["state"] as? String ?? "active"
        let body = entry["body"] as? [String: Any] ?? [:]
        let kind = body["kind"] as? String ?? "status"
        let progress = ratioOf(body: body)
        let indeterminate = kind == "progress" && progress == nil && state == "active"

        var timerAt: Date?
        var timerCountsDown = true
        var staleDate: Date?
        if kind == "timer", let atMs = body["at"] as? Double {
            let date = Date(timeIntervalSince1970: atMs / 1000)
            timerAt = date
            timerCountsDown = (body["mode"] as? String ?? "countdown") == "countdown"
            if timerCountsDown { staleDate = date }
        }

        var rows: [LiveStatusAttributes.ListRow] = []
        var footerLeft: String?
        var footerRight: String?

        let entryDeepLink = resolveDeepLinkUrl(entry["deepLink"] as? String)

        if kind == "list", let rawItems = body["items"] as? [[String: Any]] {
            let mapped = rawItems.map { each in
                LiveStatusAttributes.ListRow(
                    id: each["id"] as? String ?? "",
                    icon: icon,
                    label: each["label"] as? String ?? "",
                    detail: each["detail"] as? String ?? "",
                    progress: each["progress"] as? Double,
                    state: state,
                    middleTruncate: icon == "download",
                    deepLink: resolveDeepLinkUrl(each["deepLink"] as? String) ?? entryDeepLink
                )
            }
            let maxVisible = mapped.contains { $0.progress != nil } ? 2 : 3
            rows = Array(mapped.prefix(maxVisible))
            let hidden = max(0, mapped.count - rows.count)
            if hidden > 0 {
                footerLeft = subtitle
                footerRight = "+\(hidden) more"
            }
        } else if kind == "status", let lines = body["lines"] as? [String], !lines.isEmpty {
            let maxVisible = 3
            rows = lines.prefix(maxVisible).enumerated().map { idx, line in
                let detail: String
                if state == "done" {
                    detail = "Done"
                } else if state == "failed" {
                    detail = "Failed"
                } else if state == "paused" {
                    detail = "Paused"
                } else {
                    detail = idx < 2 ? "Running" : "Queued"
                }
                return LiveStatusAttributes.ListRow(
                    id: "line-\(idx)",
                    icon: "activity",
                    label: line,
                    detail: detail,
                    progress: nil,
                    state: idx < 2 ? state : "paused",
                    middleTruncate: false,
                    deepLink: entryDeepLink
                )
            }
            let hidden = max(0, lines.count - rows.count)
            if hidden > 0 {
                footerLeft = subtitle
                footerRight = "+\(hidden) more"
            }
        }

        let compact = compactToken(state: state, body: body)
        let (expandedMain, expandedSub) = expandedMetricPair(state: state, body: body)

        var resolvedSubtitle = subtitle
        var subtitleTrailing: String?
        if kind == "progress" {
            if resolvedSubtitle == nil || resolvedSubtitle?.isEmpty == true {
                if (body["unit"] as? String) == "bytes", let cur = body["current"] as? Double {
                    if let tot = body["total"] as? Double, tot > 0 {
                        resolvedSubtitle = "\(formatMB(cur)) of \(formatMB(tot))"
                    } else {
                        resolvedSubtitle = "Streaming · size unknown"
                    }
                }
            }
            if state == "active" && !indeterminate {
                subtitleTrailing = icon == "download" ? "Downloading" : "Running"
            } else if state == "paused", let ratio = progress {
                subtitleTrailing = "\(Int((ratio * 100).rounded()))%"
            }
        }

        return Composed(
            content: LiveStatusAttributes.ContentState(
                theme: theme,
                appName: appName,
                title: title,
                subtitle: resolvedSubtitle,
                subtitleTrailing: subtitleTrailing,
                icon: icon,
                state: state,
                kind: kind,
                progress: progress,
                indeterminate: indeterminate,
                itemCount: 1,
                isMixed: false,
                compactMetric: compact,
                expandedMetric: expandedMain,
                expandedSuffix: expandedSub,
                timerAt: timerAt,
                timerCountsDown: timerCountsDown,
                items: rows,
                footerLeft: footerLeft,
                footerRight: footerRight,
                deepLink: entryDeepLink
            ),
            staleDate: staleDate
        )
    }

    @available(iOS 16.1, *)
    private static func rowFor(entry: [String: Any]) -> LiveStatusAttributes.ListRow {
        let body = entry["body"] as? [String: Any] ?? [:]
        let state = entry["state"] as? String ?? "active"
        let icon = entry["icon"] as? String ?? "activity"
        let kind = body["kind"] as? String ?? "status"
        let detail: String
        if state == "failed" {
            detail = "Failed"
        } else if state == "paused" {
            detail = "Paused"
        } else if state == "done" {
            detail = "Done"
        } else if kind == "status", let badge = body["badge"] as? String, !badge.isEmpty {
            detail = badge
        } else {
            detail = compactToken(state: state, body: body)
        }
        return LiveStatusAttributes.ListRow(
            id: entry["id"] as? String ?? "",
            icon: icon,
            label: entry["title"] as? String ?? "",
            detail: detail,
            progress: ratioOf(body: body),
            state: state,
            middleTruncate: icon == "download" || looksLikeFilename(entry["title"] as? String ?? ""),
            deepLink: resolveDeepLinkUrl(entry["deepLink"] as? String)
        )
    }

    @available(iOS 16.1, *)
    private static func summarizeOverflow(_ rows: [LiveStatusAttributes.ListRow]) -> (String?, String?) {
        guard !rows.isEmpty else { return (nil, nil) }
        let preview = rows.prefix(2).map { row -> String in
            let shortLabel = row.label.count > 16 ? String(row.label.prefix(15)) + "…" : row.label
            guard !row.detail.isEmpty else { return shortLabel }
            let labelWords = Set(shortLabel.lowercased().split(separator: " ").map(String.init))
            let cleanedDetail = row.detail
                .split(separator: " ")
                .filter { !labelWords.contains($0.lowercased()) }
                .joined(separator: " ")
            if cleanedDetail.isEmpty { return shortLabel }
            return "\(shortLabel) \(cleanedDetail)"
        }
        let left = preview.joined(separator: " · ")
        let remaining = rows.count - preview.count
        let right = remaining > 0 ? "+\(remaining) more" : nil
        return (left, right)
    }

    private static func looksLikeFilename(_ text: String) -> Bool {
        let parts = text.split(separator: ".")
        guard parts.count >= 2, let ext = parts.last else { return false }
        return ext.count >= 2 && ext.count <= 5 && ext.allSatisfy { $0.isLetter || $0.isNumber }
    }

    private static func isActive(_ entry: [String: Any]) -> Bool {
        let s = entry["state"] as? String ?? "active"
        return s == "active" || s == "paused"
    }

    private static func aggregateState(_ entries: [[String: Any]]) -> String {
        if entries.contains(where: { ($0["state"] as? String) == "active" }) { return "active" }
        if entries.contains(where: { ($0["state"] as? String) == "paused" }) { return "paused" }
        if entries.allSatisfy({ ($0["state"] as? String) == "failed" }) { return "failed" }
        if entries.allSatisfy({ ($0["state"] as? String) == "done" }) { return "done" }
        return "active"
    }

    private static func aggregateProgress(_ entries: [[String: Any]]) -> Double? {
        var cur: Double = 0
        var tot: Double = 0
        var hasTotals = false
        for entry in entries {
            guard let body = entry["body"] as? [String: Any], (body["kind"] as? String) == "progress" else { continue }
            let c = body["current"] as? Double ?? 0
            if let t = body["total"] as? Double, t > 0 {
                cur += min(c, t)
                tot += t
                hasTotals = true
            }
        }
        guard hasTotals, tot > 0 else { return nil }
        return max(0, min(1, cur / tot))
    }

    private static func aggregateBytesSubtitle(_ entries: [[String: Any]]) -> String? {
        var cur: Double = 0
        var tot: Double = 0
        var hasBytes = false
        for entry in entries {
            guard let body = entry["body"] as? [String: Any],
                  (body["kind"] as? String) == "progress",
                  (body["unit"] as? String) == "bytes" else { continue }
            cur += body["current"] as? Double ?? 0
            if let t = body["total"] as? Double, t > 0 {
                tot += t
                hasBytes = true
            }
        }
        guard hasBytes, tot > 0 else { return nil }
        return "\(formatMB(cur)) of \(formatMB(tot))"
    }

    private static func formatMB(_ bytes: Double) -> String {
        if bytes < 1024 * 1024 { return "\(Int(bytes / 1024)) KB" }
        return String(format: "%.1f MB", bytes / 1024.0 / 1024.0)
    }

    private static func compactBytesToken(_ bytes: Double) -> String {
        if bytes < 1024 * 1024 { return "\(max(1, Int(bytes / 1024)))K" }
        let mb = bytes / 1024.0 / 1024.0
        if mb < 10 { return String(format: "%.1fM", mb) }
        return "\(Int(mb.rounded()))M"
    }

    private static func ratioOf(body: [String: Any]) -> Double? {
        guard (body["kind"] as? String) == "progress",
              let current = body["current"] as? Double,
              let total = body["total"] as? Double,
              total > 0 else {
            return nil
        }
        return max(0, min(1, current / total))
    }

    /// Strict short token (<= 4 chars) for the compact Dynamic Island pill — zero ellipsis!
    private static func compactToken(state: String, body: [String: Any]) -> String {
        if state == "done" { return "✓" }
        if state == "failed" { return "!" }
        if state == "paused" {
            if let ratio = ratioOf(body: body) {
                return "\(Int((ratio * 100).rounded()))%"
            }
            return "❚❚"
        }
        let kind = body["kind"] as? String ?? "status"
        switch kind {
        case "progress":
            if let ratio = ratioOf(body: body) {
                return "\(Int((ratio * 100).rounded()))%"
            }
            if (body["unit"] as? String) == "bytes", let cur = body["current"] as? Double, cur > 0 {
                return compactBytesToken(cur)
            }
            return "•••"
        case "status":
            let badge = (body["badge"] as? String) ?? ""
            let digits = badge.prefix(while: { $0.isNumber })
            if !digits.isEmpty { return String(digits) }
            return String(badge.prefix(4))
        case "timer":
            if let atMs = body["at"] as? Double {
                let mode = body["mode"] as? String ?? "countdown"
                let diff = mode == "countdown" ? (atMs / 1000 - Date().timeIntervalSince1970) : (Date().timeIntervalSince1970 - atMs / 1000)
                let secs = max(0, Int(diff.rounded()))
                return "\(secs / 60):\(String(format: "%02d", secs % 60))"
            }
            return "0:00"
        case "list":
            let count = (body["items"] as? [[String: Any]])?.count ?? 0
            return "\(count)"
        default:
            return "•"
        }
    }

    private static func expandedMetricPair(state: String, body: [String: Any]) -> (String, String) {
        if state == "done" { return ("Done", "") }
        if state == "failed" { return ("Failed", "") }
        if state == "paused" { return ("Paused", "") }
        let kind = body["kind"] as? String ?? "status"
        switch kind {
        case "progress":
            if let ratio = ratioOf(body: body) {
                return ("\(Int((ratio * 100).rounded()))%", "")
            }
            if (body["unit"] as? String) == "bytes", let cur = body["current"] as? Double, cur > 0 {
                if cur < 1024 * 1024 {
                    return ("\(Int(cur / 1024))", "KB")
                }
                return (String(format: "%.1f", cur / 1024.0 / 1024.0), "MB")
            }
            return ("Live", "")
        case "status":
            let badge = (body["badge"] as? String) ?? ""
            let parts = badge.split(separator: " ", maxSplits: 1)
            if parts.count == 2, parts[0].allSatisfy({ $0.isNumber }) {
                return (String(parts[0]), String(parts[1]))
            }
            return (badge, "")
        case "list":
            let count = (body["items"] as? [[String: Any]])?.count ?? 0
            return ("\(count)", "items")
        default:
            return ("", "")
        }
    }
}
