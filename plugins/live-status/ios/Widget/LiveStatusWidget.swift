import ActivityKit
import SwiftUI
import WidgetKit

/// Generic LiveStatus widget extension: renders progress bars, live counters/statuses,
/// timers, and grouped lists in both the Lock Screen and Dynamic Island.
@main
struct LiveStatusWidgets: WidgetBundle {
    var body: some Widget {
        LiveStatusActivityWidget()
    }
}

private func symbolName(for icon: String, state: String) -> String {
    if state == "done" { return "checkmark.circle.fill" }
    if state == "failed" { return "exclamationmark.triangle.fill" }
    if state == "paused" { return "pause.circle.fill" }
    switch icon {
    case "download": return "arrow.down.circle.fill"
    case "sync": return "arrow.triangle.2.circlepath"
    case "timer": return "timer"
    case "check": return "checkmark.circle.fill"
    case "alert": return "exclamationmark.triangle.fill"
    default: return "bolt.circle.fill"
    }
}

private func accentColor(for state: String) -> Color {
    switch state {
    case "done": return .green
    case "failed": return .red
    case "paused": return .yellow
    default: return .orange
    }
}

@available(iOS 16.1, *)
private struct TrailingMetric: View {
    let state: LiveStatusAttributes.ContentState
    let stale: Bool

    var body: some View {
        if state.kind == "timer", let date = state.timerAt, state.state == "active" {
            if state.timerCountsDown {
                if stale || date <= Date() {
                    Text("Done")
                } else {
                    Text(timerInterval: Date()...date, countsDown: true)
                        .monospacedDigit()
                }
            } else {
                Text(date, style: .timer)
                    .monospacedDigit()
            }
        } else {
            Text(state.badge)
                .monospacedDigit()
        }
    }
}

@available(iOS 16.2, *)
struct LiveStatusActivityWidget: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: LiveStatusAttributes.self) { context in
            let accent = accentColor(for: context.state.state)
            let symbol = symbolName(for: context.state.icon, state: context.state.state)

            VStack(alignment: .leading, spacing: 10) {
                HStack(spacing: 12) {
                    Image(systemName: symbol)
                        .font(.title2.weight(.semibold))
                        .foregroundStyle(accent)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(context.state.title)
                            .font(.headline)
                            .lineLimit(1)
                        if let subtitle = context.state.subtitle, !subtitle.isEmpty {
                            Text(subtitle)
                                .font(.subheadline)
                                .foregroundStyle(.secondary)
                                .lineLimit(1)
                        }
                    }
                    Spacer(minLength: 8)
                    TrailingMetric(state: context.state, stale: context.isStale)
                        .font(.system(.title3, design: .rounded).weight(.semibold))
                        .foregroundStyle(accent)
                        .multilineTextAlignment(.trailing)
                }

                if context.state.kind == "progress" {
                    if let progress = context.state.progress {
                        ProgressView(value: progress)
                            .tint(accent)
                    } else if context.state.state == "active" {
                        ProgressView()
                            .tint(accent)
                    }
                } else if context.state.kind == "status" && !context.state.lines.isEmpty {
                    VStack(alignment: .leading, spacing: 3) {
                        ForEach(context.state.lines.prefix(3), id: \.self) { line in
                            Text(line)
                                .font(.caption)
                                .foregroundStyle(.secondary)
                                .lineLimit(1)
                        }
                    }
                } else if context.state.kind == "list" && !context.state.items.isEmpty {
                    VStack(alignment: .leading, spacing: 6) {
                        ForEach(context.state.items.prefix(3), id: \.id) { item in
                            HStack(spacing: 8) {
                                Text(item.label)
                                    .font(.caption.weight(.medium))
                                    .lineLimit(1)
                                Spacer(minLength: 6)
                                Text(item.detail)
                                    .font(.caption.monospacedDigit())
                                    .foregroundStyle(.secondary)
                            }
                        }
                    }
                }
            }
            .padding(.horizontal, 18)
            .padding(.vertical, 14)
            .activityBackgroundTint(Color.black.opacity(0.84))
            .activitySystemActionForegroundColor(.white)
        } dynamicIsland: { context in
            let accent = accentColor(for: context.state.state)
            let symbol = symbolName(for: context.state.icon, state: context.state.state)

            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Label {
                        Text(context.state.title).lineLimit(1)
                    } icon: {
                        Image(systemName: symbol).foregroundStyle(accent)
                    }
                    .font(.headline)
                    .padding(.leading, 4)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    TrailingMetric(state: context.state, stale: context.isStale)
                        .font(.system(.headline, design: .rounded).weight(.semibold))
                        .foregroundStyle(accent)
                        .multilineTextAlignment(.trailing)
                        .padding(.trailing, 4)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(alignment: .leading, spacing: 6) {
                        if context.state.kind == "progress", let progress = context.state.progress {
                            ProgressView(value: progress).tint(accent)
                        }
                        if let subtitle = context.state.subtitle, !subtitle.isEmpty {
                            Text(subtitle)
                                .font(.caption)
                                .foregroundStyle(.secondary)
                                .lineLimit(1)
                        }
                        if context.state.kind == "list" {
                            ForEach(context.state.items.prefix(3), id: \.id) { item in
                                HStack {
                                    Text(item.label).font(.caption).lineLimit(1)
                                    Spacer()
                                    Text(item.detail).font(.caption.monospacedDigit()).foregroundStyle(.secondary)
                                }
                            }
                        }
                    }
                    .padding(.top, 2)
                }
            } compactLeading: {
                Image(systemName: symbol).foregroundStyle(accent)
            } compactTrailing: {
                TrailingMetric(state: context.state, stale: context.isStale)
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(accent)
                    .frame(maxWidth: 48, alignment: .trailing)
            } minimal: {
                Image(systemName: symbol).foregroundStyle(accent)
            }
        }
    }
}
