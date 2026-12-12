import ActivityKit
import Foundation
import UIKit
import UserNotifications

/// Notification name posted by sibling native plugins (such as BackgroundDownload)
/// so they can drive LiveStatus while JavaScript is suspended in the background.
public extension Notification.Name {
    static let kestackLiveStatusUpsert = Notification.Name("kestack.live-status.upsert")
    static let kestackLiveStatusEnd = Notification.Name("kestack.live-status.end")
}

/// Manages all LiveStatus entries on iOS: renders via ActivityKit (Dynamic Island
/// + Lock Screen) on iOS 16.2+ when enabled, and falls back gracefully to local
/// notifications on older iOS versions or when Live Activities are disabled.
public final class LiveStatusManager {
    public static let shared = LiveStatusManager()

    var onChange: (([[String: Any]]) -> Void)?

    private let queue = DispatchQueue(label: "kestack.live-status.state")
    private var entries: [String: [String: Any]] = [:]
    private var dismissWork: [String: DispatchWorkItem] = [:]
    private var lastActivityUpdate: [String: Date] = [:]

    private init() {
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
            self.syncSurfaces(entries: snapshot, changedId: id, previousState: previousState)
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
                self.syncSurfaces(entries: snapshot, changedId: id, previousState: previousState)

                let work = DispatchWorkItem { [weak self] in
                    guard let self else { return }
                    self.dismissWork[id] = nil
                    self.entries.removeValue(forKey: id)
                    let next = self.sortedEntries()
                    self.onChange?(next)
                    self.syncSurfaces(entries: next, changedId: id, previousState: nil)
                }
                self.dismissWork[id] = work
                self.queue.asyncAfter(deadline: .now() + dismissAfterMs / 1000, execute: work)
                completion()
                return
            }

            self.entries.removeValue(forKey: id)
            let snapshot = self.sortedEntries()
            self.onChange?(snapshot)
            self.syncSurfaces(entries: snapshot, changedId: id, previousState: nil)
            completion()
        }
    }

    private func sortedEntries() -> [[String: Any]] {
        entries.values.sorted {
            (($0["updatedAt"] as? Double) ?? 0) > (($1["updatedAt"] as? Double) ?? 0)
        }
    }

    private func syncSurfaces(entries: [[String: Any]], changedId: String, previousState: String?) {
        let canLiveActivity: Bool
        if #available(iOS 16.2, *) {
            canLiveActivity = ActivityAuthorizationInfo().areActivitiesEnabled
        } else {
            canLiveActivity = false
        }

        if canLiveActivity {
            if #available(iOS 16.2, *) {
                syncLiveActivities(entries: entries, changedId: changedId, previousState: previousState)
            }
        } else if let entry = entries.first(where: { ($0["id"] as? String) == changedId }) {
            let state = entry["state"] as? String ?? "active"
            if (state == "done" || state == "failed") && state != previousState {
                postFallbackNotification(entry: entry)
            }
        }
    }

    @available(iOS 16.2, *)
    private func syncLiveActivities(entries: [[String: Any]], changedId: String, previousState: String?) {
        let slots = Self.foldSlots(entries: entries)
        let wantedIds = Set(slots.map { $0.slotId })
        let now = Date()

        Task {
            let existing = Activity<LiveStatusAttributes>.activities

            // End activities no longer in the active slot list.
            for activity in existing where !wantedIds.contains(activity.attributes.slotId) {
                await activity.end(nil, dismissalPolicy: .immediate)
            }

            // Upsert every current slot.
            for slot in slots {
                if let current = existing.first(where: { $0.attributes.slotId == slot.slotId }) {
                    let stateChanged = current.content.state.state != slot.content.state
                    let last = self.lastActivityUpdate[slot.slotId] ?? .distantPast
                    if !stateChanged && now.timeIntervalSince(last) < 0.75 {
                        continue
                    }
                    self.lastActivityUpdate[slot.slotId] = now
                    await current.update(ActivityContent(state: slot.content, staleDate: slot.staleDate))
                } else {
                    self.lastActivityUpdate[slot.slotId] = now
                    _ = try? Activity.request(
                        attributes: LiveStatusAttributes(slotId: slot.slotId),
                        content: ActivityContent(state: slot.content, staleDate: slot.staleDate),
                        pushType: nil
                    )
                }
            }
        }

        // Also send a local notification if a status finished/failed while off-screen.
        if let entry = entries.first(where: { ($0["id"] as? String) == changedId }) {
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

    @available(iOS 16.1, *)
    private struct Slot {
        let slotId: String
        let content: LiveStatusAttributes.ContentState
        let staleDate: Date?
    }

    @available(iOS 16.1, *)
    private static func foldSlots(entries: [[String: Any]]) -> [Slot] {
        var grouped: [String: [[String: Any]]] = [:]
        var standalone: [[String: Any]] = []

        for entry in entries {
            if let group = entry["group"] as? String, !group.isEmpty {
                grouped[group, default: []].append(entry)
            } else {
                standalone.append(entry)
            }
        }

        var result: [Slot] = standalone.compactMap { toSlot(entry: $0) }

        for (group, members) in grouped {
            if members.count == 1, let single = toSlot(entry: members[0]) {
                result.append(single)
                continue
            }
            let rows: [LiveStatusAttributes.ListRow] = members.prefix(4).map { each in
                let id = each["id"] as? String ?? ""
                let title = each["title"] as? String ?? id
                let state = each["state"] as? String ?? "active"
                let body = each["body"] as? [String: Any] ?? [:]
                let progress = ratioOf(body: body)
                let detail = badgeOf(state: state, subtitle: each["subtitle"] as? String, body: body)
                return LiveStatusAttributes.ListRow(id: id, label: title, detail: detail, progress: progress)
            }
            let activeCount = members.filter {
                let s = $0["state"] as? String ?? "active"
                return s == "active" || s == "paused"
            }.count
            let allFailed = members.allSatisfy { ($0["state"] as? String) == "failed" }
            let allDone = members.allSatisfy { ($0["state"] as? String) == "done" }
            let state = activeCount > 0 ? "active" : (allFailed ? "failed" : (allDone ? "done" : "active"))
            let title = group.prefix(1).uppercased() + group.dropFirst() + " (\(members.count))"
            let icon = members.first?["icon"] as? String ?? "activity"
            let badge = activeCount > 0 ? "\(activeCount) active" : (allDone ? "Done" : "Failed")
            let content = LiveStatusAttributes.ContentState(
                title: title,
                subtitle: activeCount > 0 ? "\(activeCount) in progress" : "\(members.count) items",
                icon: icon,
                state: state,
                kind: "list",
                progress: nil,
                badge: badge,
                lines: [],
                timerAt: nil,
                timerCountsDown: true,
                items: rows,
                deepLink: members.first?["deepLink"] as? String
            )
            result.append(Slot(slotId: "group:\(group)", content: content, staleDate: nil))
        }

        return result
    }

    @available(iOS 16.1, *)
    private static func toSlot(entry: [String: Any]) -> Slot? {
        guard let id = entry["id"] as? String else { return nil }
        let title = entry["title"] as? String ?? id
        let subtitle = entry["subtitle"] as? String
        let icon = entry["icon"] as? String ?? "activity"
        let state = entry["state"] as? String ?? "active"
        let body = entry["body"] as? [String: Any] ?? [:]
        let kind = body["kind"] as? String ?? "status"
        let progress = ratioOf(body: body)
        let badge = badgeOf(state: state, subtitle: subtitle, body: body)
        let lines = (body["lines"] as? [String]) ?? []
        var timerAt: Date?
        var timerCountsDown = true
        var staleDate: Date?
        if kind == "timer", let atMs = body["at"] as? Double {
            let date = Date(timeIntervalSince1970: atMs / 1000)
            timerAt = date
            timerCountsDown = (body["mode"] as? String ?? "countdown") == "countdown"
            if timerCountsDown { staleDate = date }
        }
        var items: [LiveStatusAttributes.ListRow] = []
        if kind == "list", let rawItems = body["items"] as? [[String: Any]] {
            items = rawItems.prefix(4).map { each in
                LiveStatusAttributes.ListRow(
                    id: each["id"] as? String ?? "",
                    label: each["label"] as? String ?? "",
                    detail: each["detail"] as? String ?? "",
                    progress: each["progress"] as? Double
                )
            }
        }
        let content = LiveStatusAttributes.ContentState(
            title: title,
            subtitle: subtitle,
            icon: icon,
            state: state,
            kind: kind,
            progress: progress,
            badge: badge,
            lines: lines,
            timerAt: timerAt,
            timerCountsDown: timerCountsDown,
            items: items,
            deepLink: entry["deepLink"] as? String
        )
        return Slot(slotId: id, content: content, staleDate: staleDate)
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

    private static func badgeOf(state: String, subtitle: String?, body: [String: Any]) -> String {
        if state == "done" { return "Done" }
        if state == "failed" { return "Failed" }
        if state == "paused" { return "Paused" }
        let kind = body["kind"] as? String ?? "status"
        switch kind {
        case "progress":
            if let ratio = ratioOf(body: body) {
                return "\(Int((ratio * 100).rounded()))%"
            }
            return "…"
        case "status":
            return (body["badge"] as? String) ?? subtitle ?? "Active"
        case "timer":
            return "Live"
        case "list":
            let count = (body["items"] as? [[String: Any]])?.count ?? 0
            return "\(count)"
        default:
            return "Active"
        }
    }
}
