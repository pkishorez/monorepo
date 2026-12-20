import ActivityKit
import SwiftUI
import WidgetKit

/// Hybrid's widget extension: today only the timer's Live Activity.
@main
struct HybridWidgets: WidgetBundle {
    var body: some Widget {
        TimerActivityWidget()
    }
}

private let accent = Color.orange

/// The time left, counted down by iOS itself, or Done once it has run out.
private struct Remaining: View {
    let endsAt: Date
    let stale: Bool

    var body: some View {
        if stale || endsAt <= Date() {
            Text("Done")
        } else {
            Text(timerInterval: Date()...endsAt, countsDown: true)
                .monospacedDigit()
        }
    }
}

struct TimerActivityWidget: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: TimerAttributes.self) { context in
            HStack(spacing: 14) {
                Image(systemName: "timer")
                    .font(.title2.weight(.semibold))
                    .foregroundStyle(accent)
                VStack(alignment: .leading, spacing: 2) {
                    Text(context.attributes.title)
                        .font(.headline)
                        .lineLimit(1)
                    Text("Hybrid")
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                }
                Spacer(minLength: 8)
                Remaining(endsAt: context.state.endsAt, stale: context.isStale)
                    .font(.system(size: 36, weight: .semibold, design: .rounded))
                    .multilineTextAlignment(.trailing)
                    .frame(maxWidth: 120, alignment: .trailing)
                    .foregroundStyle(accent)
            }
            .padding(.horizontal, 18)
            .padding(.vertical, 16)
            .activityBackgroundTint(Color.black.opacity(0.82))
            .activitySystemActionForegroundColor(.white)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Label {
                        Text(context.attributes.title).lineLimit(1)
                    } icon: {
                        Image(systemName: "timer").foregroundStyle(accent)
                    }
                    .font(.headline)
                    .padding(.leading, 4)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Remaining(endsAt: context.state.endsAt, stale: context.isStale)
                        .font(.system(.title2, design: .rounded).weight(.semibold))
                        .multilineTextAlignment(.trailing)
                        .frame(maxWidth: 90, alignment: .trailing)
                        .foregroundStyle(accent)
                        .padding(.trailing, 4)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    Text("Counting down in Hybrid. Tap to open it.")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
            } compactLeading: {
                Image(systemName: "timer").foregroundStyle(accent)
            } compactTrailing: {
                Remaining(endsAt: context.state.endsAt, stale: context.isStale)
                    .multilineTextAlignment(.trailing)
                    .frame(maxWidth: 44)
                    .foregroundStyle(accent)
            } minimal: {
                Image(systemName: "timer").foregroundStyle(accent)
            }
        }
    }
}
