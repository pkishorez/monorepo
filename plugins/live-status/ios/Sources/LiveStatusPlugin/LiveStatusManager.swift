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
/// (`slotId == "app"`), tinted by the user's selected Web Platform theme, with
/// automatic local-notification fallback on older iOS or when Live Activities are off.
public final class LiveStatusManager {
    public static let shared = LiveStatusManager()

    private static let themeKey = "kestack.live-status.theme"
    private static let appSlotId = "app"

    var onChange: (([[String: Any]]) -> Void)?

    private let queue = DispatchQueue(label: "kestack.live-status.state")
    private var entries: [String: [String: Any]] = [:]
    private var dismissWork: [String: DispatchWorkItem] = [:]
    private var lastActivityUpdate: Date = .distantPast
    private var themeName: String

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
                    let snapshot = self.sortedEntries()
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
            completion(self.sortedEntries())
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
            let snapshot = self.sortedEntries()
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
                let snapshot = self.sortedEntries()
                self.onChange?(snapshot)
                self.syncSurfaces(entries: snapshot, changedId: id, previousState: previousState, force: true)

                let work = DispatchWorkItem { [weak self] in
                    guard let self else { return }
                    self.dismissWork[id] = nil
                    self.entries.removeValue(forKey: id)
                    let next = self.sortedEntries()
                    self.onChange?(next)
                    self.syncSurfaces(entries: next, changedId: id, previousState: nil, force: true)
                }
                self.dismissWork[id] = work
                self.queue.asyncAfter(deadline: .now() + dismissAfterMs / 1000, execute: work)
                completion()
                return
            }

            self.entries.removeValue(forKey: id)
            let snapshot = self.sortedEntries()
            self.onChange?(snapshot)
            self.syncSurfaces(entries: snapshot, changedId: id, previousState: nil, force: true)
            completion()
        }
    }

    private func sortedEntries() -> [[String: Any]] {
        entries.values.sorted {
            (($0["updatedAt"] as? Double) ?? 0) > (($1["updatedAt"] as? Double) ?? 0)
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
        let composed = Self.composeAppState(entries: entries, theme: themeName)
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
                if !force && now.timeIntervalSince(self.lastActivityUpdate) < 0.45 {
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

    // MARK: Single-Island Composition

    @available(iOS 16.1, *)
    private struct Composed {
        let content: LiveStatusAttributes.ContentState
        let staleDate: Date?
    }

    @available(iOS 16.1, *)
    private static func composeAppState(entries: [[String: Any]], theme: String) -> Composed? {
        guard !entries.isEmpty else { return nil }

        // Scenario 1, 3, 4, 5: Single entry active -> clean single-task card
        if entries.count == 1 {
            return singleEntryState(entry: entries[0], theme: theme)
        }

        // Group entries sharing a non-empty `group` key (e.g. "downloads")
        var byGroup: [String: [[String: Any]]] = [:]
        var standalone: [[String: Any]] = []
        for entry in entries {
            if let group = entry["group"] as? String, !group.isEmpty {
                byGroup[group, default: []].append(entry)
            } else {
                standalone.append(entry)
            }
        }

        // Scenario 2: All active entries belong to the SAME group (e.g., 3 Downloads)
        // Show each individual file row with its own mini progress bar + aggregate %!
        if standalone.isEmpty && byGroup.count == 1, let (group, members) = byGroup.first {
            let agg = aggregateProgress(members)
            let pct = agg.map { "\(Int(($0 * 100).rounded()))%" } ?? "\(members.count)"
            let activeCount = members.filter { isActive($0) }.count
            let state = aggregateState(members)
            let rows: [LiveStatusAttributes.ListRow] = members.prefix(3).map { each in
                let body = each["body"] as? [String: Any] ?? [:]
                let ratio = ratioOf(body: body)
                let st = each["state"] as? String ?? "active"
                return LiveStatusAttributes.ListRow(
                    id: each["id"] as? String ?? "",
                    icon: each["icon"] as? String ?? "download",
                    label: each["title"] as? String ?? "",
                    detail: compactToken(state: st, body: body),
                    progress: ratio,
                    highlight: st == "active" || st == "failed"
                )
            }
            let title = "\(group.prefix(1).uppercased())\(group.dropFirst()) (\(members.count))"
            let subtitle = aggregateBytesSubtitle(members) ?? (activeCount > 0 ? "\(activeCount) in progress" : "\(members.count) items")
            return Composed(
                content: LiveStatusAttributes.ContentState(
                    theme: theme,
                    title: title,
                    subtitle: subtitle,
                    icon: members.first?["icon"] as? String ?? "download",
                    state: state,
                    kind: "list",
                    progress: agg,
                    compactMetric: pct,
                    expandedMetric: pct,
                    expandedSuffix: "· \(members.count)",
                    timerAt: nil,
                    timerCountsDown: true,
                    items: rows,
                    deepLink: members.first?["deepLink"] as? String
                ),
                staleDate: nil
            )
        }

        // Scenario 6: Mixed Hub (e.g., Downloads + Active Threads + Focus Timer all in ONE island)
        var hubRows: [LiveStatusAttributes.ListRow] = []

        for (group, members) in byGroup {
            if members.count == 1, let single = members.first {
                hubRows.append(rowFor(entry: single))
            } else {
                let agg = aggregateProgress(members)
                let pct = agg.map { "\(Int(($0 * 100).rounded()))%" } ?? "\(members.count)"
                hubRows.append(
                    LiveStatusAttributes.ListRow(
                        id: "group:\(group)",
                        icon: members.first?["icon"] as? String ?? "download",
                        label: "\(group.prefix(1).uppercased())\(group.dropFirst()) (\(members.count))",
                        detail: pct,
                        progress: agg,
                        highlight: members.contains { isActive($0) }
                    )
                )
            }
        }
        for each in standalone {
            hubRows.append(rowFor(entry: each))
        }

        // Prioritize progress rows first so compact pill highlights the live download %
        hubRows.sort { ($0.progress != nil ? 0 : 1) < ($1.progress != nil ? 0 : 1) }

        let lead = hubRows.first
        let others = max(0, hubRows.count - 1)
        let leadMetric = lead?.detail ?? "\(entries.count)"
        let state = aggregateState(entries)

        return Composed(
            content: LiveStatusAttributes.ContentState(
                theme: theme,
                title: "\(hubRows.count) activities",
                subtitle: nil,
                icon: lead?.icon ?? "activity",
                state: state,
                kind: "list",
                progress: lead?.progress,
                compactMetric: leadMetric,
                expandedMetric: leadMetric,
                expandedSuffix: others > 0 ? "· +\(others)" : "",
                timerAt: nil,
                timerCountsDown: true,
                items: Array(hubRows.prefix(3)),
                deepLink: entries.first?["deepLink"] as? String
            ),
            staleDate: nil
        )
    }

    @available(iOS 16.1, *)
    private static func singleEntryState(entry: [String: Any], theme: String) -> Composed {
        let title = entry["title"] as? String ?? ""
        let subtitle = entry["subtitle"] as? String
        let icon = entry["icon"] as? String ?? "activity"
        let state = entry["state"] as? String ?? "active"
        let body = entry["body"] as? [String: Any] ?? [:]
        let kind = body["kind"] as? String ?? "status"
        let progress = ratioOf(body: body)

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
        if kind == "list", let rawItems = body["items"] as? [[String: Any]] {
            rows = rawItems.prefix(3).map { each in
                LiveStatusAttributes.ListRow(
                    id: each["id"] as? String ?? "",
                    icon: icon,
                    label: each["label"] as? String ?? "",
                    detail: each["detail"] as? String ?? "",
                    progress: each["progress"] as? Double,
                    highlight: false
                )
            }
        } else if kind == "status", let lines = body["lines"] as? [String], !lines.isEmpty {
            rows = lines.prefix(3).enumerated().map { idx, line in
                LiveStatusAttributes.ListRow(
                    id: "line-\(idx)",
                    icon: "activity",
                    label: line,
                    detail: state == "done" ? "Done" : (state == "failed" ? "Failed" : "Running"),
                    progress: nil,
                    highlight: idx == 0
                )
            }
        }

        let compact = compactToken(state: state, body: body)
        let (expandedMain, expandedSub) = expandedMetricPair(state: state, body: body)

        return Composed(
            content: LiveStatusAttributes.ContentState(
                theme: theme,
                title: title,
                subtitle: subtitle,
                icon: icon,
                state: state,
                kind: kind,
                progress: progress,
                compactMetric: compact,
                expandedMetric: expandedMain,
                expandedSuffix: expandedSub,
                timerAt: timerAt,
                timerCountsDown: timerCountsDown,
                items: rows,
                deepLink: entry["deepLink"] as? String
            ),
            staleDate: staleDate
        )
    }

    @available(iOS 16.1, *)
    private static func rowFor(entry: [String: Any]) -> LiveStatusAttributes.ListRow {
        let body = entry["body"] as? [String: Any] ?? [:]
        let state = entry["state"] as? String ?? "active"
        return LiveStatusAttributes.ListRow(
            id: entry["id"] as? String ?? "",
            icon: entry["icon"] as? String ?? "activity",
            label: entry["title"] as? String ?? "",
            detail: compactToken(state: state, body: body),
            progress: ratioOf(body: body),
            highlight: state == "active" || state == "failed"
        )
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
        if state == "paused" { return "❚❚" }
        let kind = body["kind"] as? String ?? "status"
        switch kind {
        case "progress":
            if let ratio = ratioOf(body: body) {
                return "\(Int((ratio * 100).rounded()))%"
            }
            return "…"
        case "status":
            let badge = (body["badge"] as? String) ?? ""
            // Extract leading number when badge is e.g. "3 active" -> "3"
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
            return ("…", "")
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
