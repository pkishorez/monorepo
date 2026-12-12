import ActivityKit
import SwiftUI
import WidgetKit

/// Option A — App-Anchored Editorial Ledger:
/// ONE unified Dynamic Island & Lock Screen surface per app, anchored by the host
/// app's own name (`Hybrid`, `Connect`, …), single left/right alignment rails,
/// 0.5pt hairlines instead of nested boxes, deterministic height budget (zero clipping),
/// segmented activity ring for mixed workloads, and automatic Web Platform theming.
@main
struct LiveStatusWidgets: WidgetBundle {
    var body: some Widget {
        LiveStatusActivityWidget()
    }
}

// MARK: - Theme Palettes (matching platforms/web-platform/src/ui/foundations/tokens/themes)

private struct Palette {
    let lockBg: Color
    let lockFg: Color
    let lockMuted: Color
    let lockHairline: Color
    let lockAccent: Color
    let lockTrack: Color
    let isLightLock: Bool

    let islandInk: Color
    let islandMuted: Color
    let islandHairline: Color
    let islandAccent: Color
    let islandTrack: Color
}

private func hex(_ value: UInt32, alpha: Double = 1) -> Color {
    Color(
        red: Double((value >> 16) & 0xFF) / 255.0,
        green: Double((value >> 8) & 0xFF) / 255.0,
        blue: Double(value & 0xFF) / 255.0,
        opacity: alpha
    )
}

private func semanticColor(for state: String, isLight: Bool, fallback: Color) -> Color {
    switch state {
    case "done": return isLight ? hex(0x238636) : hex(0x34D399)
    case "failed": return isLight ? hex(0xC93B3B) : hex(0xF87171)
    case "paused": return isLight ? hex(0xA16207) : hex(0xFBBF24)
    default: return fallback
    }
}

private func palette(for theme: String, state: String) -> Palette {
    let base: Palette
    switch theme {
    case "light":
        base = Palette(
            lockBg: hex(0xFFFFFF),
            lockFg: hex(0x1F1F1F),
            lockMuted: hex(0x737373),
            lockHairline: Color.black.opacity(0.08),
            lockAccent: hex(0x262626),
            lockTrack: hex(0xE6E6E6),
            isLightLock: true,
            islandInk: hex(0xF5F5F5),
            islandMuted: hex(0xA3A3A3),
            islandHairline: Color.white.opacity(0.10),
            islandAccent: hex(0xF0F0F0),
            islandTrack: Color.white.opacity(0.16)
        )
    case "paper":
        base = Palette(
            lockBg: hex(0xFAF8F2),
            lockFg: hex(0x2B251F),
            lockMuted: hex(0x6F655B),
            lockHairline: hex(0x2B251F, alpha: 0.11),
            lockAccent: hex(0xA45B37),
            lockTrack: hex(0xE6DFD1),
            isLightLock: true,
            islandInk: hex(0xF5F0E6),
            islandMuted: hex(0xB5AA9B),
            islandHairline: hex(0xF5F0E6, alpha: 0.11),
            islandAccent: hex(0xD9BFA3),
            islandTrack: hex(0xF5F0E6, alpha: 0.15)
        )
    case "midnight":
        base = Palette(
            lockBg: hex(0x161C2E),
            lockFg: hex(0xEEF2F9),
            lockMuted: hex(0x929EB8),
            lockHairline: hex(0xEEF2F9, alpha: 0.10),
            lockAccent: hex(0x5CC8E6),
            lockTrack: hex(0x2E3A59),
            isLightLock: false,
            islandInk: hex(0xEEF2F9),
            islandMuted: hex(0x929EB8),
            islandHairline: hex(0xEEF2F9, alpha: 0.10),
            islandAccent: hex(0x7BD4EC),
            islandTrack: hex(0xEEF2F9, alpha: 0.15)
        )
    case "forest":
        base = Palette(
            lockBg: hex(0x19261F),
            lockFg: hex(0xECF2E8),
            lockMuted: hex(0x99AB9B),
            lockHairline: hex(0xECF2E8, alpha: 0.10),
            lockAccent: hex(0xA8D46E),
            lockTrack: hex(0x33473C),
            isLightLock: false,
            islandInk: hex(0xECF2E8),
            islandMuted: hex(0x99AB9B),
            islandHairline: hex(0xECF2E8, alpha: 0.10),
            islandAccent: hex(0xB4DB7D),
            islandTrack: hex(0xECF2E8, alpha: 0.15)
        )
    default: // "dark" — calm neutral near-black & near-white
        base = Palette(
            lockBg: hex(0x1E1E20),
            lockFg: hex(0xFAFAFA),
            lockMuted: hex(0xA3A3A3),
            lockHairline: Color.white.opacity(0.09),
            lockAccent: hex(0xEBEBEB),
            lockTrack: Color.white.opacity(0.15),
            isLightLock: false,
            islandInk: hex(0xFAFAFA),
            islandMuted: hex(0xA3A3A3),
            islandHairline: Color.white.opacity(0.10),
            islandAccent: hex(0xEBEBEB),
            islandTrack: Color.white.opacity(0.16)
        )
    }

    return Palette(
        lockBg: base.lockBg,
        lockFg: base.lockFg,
        lockMuted: base.lockMuted,
        lockHairline: base.lockHairline,
        lockAccent: semanticColor(for: state, isLight: base.isLightLock, fallback: base.lockAccent),
        lockTrack: base.lockTrack,
        isLightLock: base.isLightLock,
        islandInk: base.islandInk,
        islandMuted: base.islandMuted,
        islandHairline: base.islandHairline,
        islandAccent: semanticColor(for: state, isLight: false, fallback: base.islandAccent),
        islandTrack: base.islandTrack
    )
}

private func symbolName(for icon: String, state: String) -> String {
    if state == "done" { return "checkmark" }
    if state == "failed" { return "exclamationmark.triangle.fill" }
    if state == "paused" { return "pause.fill" }
    switch icon {
    case "download": return "arrow.down"
    case "sync": return "arrow.triangle.2.circlepath"
    case "timer": return "timer"
    case "check": return "checkmark"
    case "alert": return "exclamationmark.triangle.fill"
    default: return "circle.fill"
    }
}

// MARK: - Animated Components (iOS 17+ rolling numeric text & symbol morphs)

private struct RollingText: View {
    let text: String
    let countsDown: Bool

    var body: some View {
        if #available(iOS 17.0, *) {
            Text(text)
                .monospacedDigit()
                .contentTransition(.numericText(countsDown: countsDown))
                .animation(.snappy(duration: 0.3), value: text)
        } else {
            Text(text)
                .monospacedDigit()
        }
    }
}

private struct AnimatedSymbol: View {
    let name: String

    var body: some View {
        if #available(iOS 17.0, *) {
            Image(systemName: name)
                .contentTransition(.symbolEffect(.replace))
        } else {
            Image(systemName: name)
        }
    }
}

private struct CapsuleBar: View {
    let progress: Double?
    let indeterminate: Bool
    let fill: Color
    let track: Color
    let height: CGFloat

    var body: some View {
        GeometryReader { geo in
            ZStack(alignment: .leading) {
                Capsule().fill(track)
                if indeterminate {
                    Capsule()
                        .fill(
                            LinearGradient(
                                colors: [fill.opacity(0.18), fill, fill.opacity(0.18)],
                                startPoint: .leading,
                                endPoint: .trailing
                            )
                        )
                        .frame(width: max(height * 4, geo.size.width * 0.38))
                        .offset(x: geo.size.width * 0.28)
                } else if let progress {
                    Capsule()
                        .fill(fill)
                        .frame(width: max(height, geo.size.width * CGFloat(max(0, min(1, progress)))))
                        .animation(.smooth(duration: 0.35), value: progress)
                }
            }
        }
        .frame(height: height)
    }
}

private struct MiniProgressRing: View {
    let progress: Double
    let tint: Color
    let track: Color
    var size: CGFloat = 15

    var body: some View {
        ZStack {
            Circle()
                .stroke(track, lineWidth: 2.2)
            Circle()
                .trim(from: 0, to: CGFloat(max(0.05, min(1, progress))))
                .stroke(tint, style: StrokeStyle(lineWidth: 2.2, lineCap: .round))
                .rotationEffect(.degrees(-90))
                .animation(.smooth(duration: 0.35), value: progress)
        }
        .frame(width: size, height: size)
    }
}

/// Segmented activity ring for mixed multi-task workloads: one crisp arc per active task (2–6).
private struct SegmentedActivityRing: View {
    let count: Int
    let tint: Color
    var size: CGFloat = 14

    var body: some View {
        let segments = max(2, min(6, count))
        let step = 1.0 / Double(segments)
        let gap = min(0.085, step * 0.34)
        ZStack {
            ForEach(0..<segments, id: \.self) { index in
                let start = Double(index) * step + gap / 2
                let end = Double(index + 1) * step - gap / 2
                let fade = max(0.38, 1.0 - Double(index) * 0.16)
                Circle()
                    .trim(from: CGFloat(start), to: CGFloat(max(start + 0.02, end)))
                    .stroke(tint.opacity(fade), style: StrokeStyle(lineWidth: 2.0, lineCap: .round))
                    .rotationEffect(.degrees(-90))
            }
        }
        .frame(width: size, height: size)
    }
}

@available(iOS 16.1, *)
private struct LeadingGlyph: View {
    let state: LiveStatusAttributes.ContentState
    let tint: Color
    let track: Color
    var size: CGFloat = 13

    var body: some View {
        if state.isMixed && state.itemCount > 1 && state.state == "active" {
            SegmentedActivityRing(count: state.itemCount, tint: tint, size: size + 1)
        } else {
            let symbol = symbolName(for: state.icon, state: state.state)
            AnimatedSymbol(name: symbol)
                .font(.system(size: symbol == "circle.fill" ? 8 : size - 1, weight: .bold))
                .foregroundStyle(tint)
        }
    }
}

@available(iOS 16.1, *)
private struct MetricView: View {
    let state: LiveStatusAttributes.ContentState
    let stale: Bool
    let compact: Bool
    let color: Color
    let mutedColor: Color

    var body: some View {
        if state.kind == "timer", let date = state.timerAt, state.state == "active" {
            if state.timerCountsDown {
                if stale || date <= Date() {
                    Text(compact ? "✓" : "Done")
                        .foregroundStyle(color)
                } else {
                    Text(timerInterval: Date()...date, countsDown: true)
                        .monospacedDigit()
                        .foregroundStyle(color)
                        .fixedSize(horizontal: true, vertical: false)
                }
            } else {
                Text(date, style: .timer)
                    .monospacedDigit()
                    .foregroundStyle(color)
                    .fixedSize(horizontal: true, vertical: false)
            }
        } else if compact {
            RollingText(text: state.compactMetric, countsDown: false)
                .foregroundStyle(color)
                .fixedSize(horizontal: true, vertical: false)
        } else {
            HStack(alignment: .firstTextBaseline, spacing: 3) {
                RollingText(text: state.expandedMetric, countsDown: false)
                    .foregroundStyle(color)
                if !state.expandedSuffix.isEmpty {
                    Text(state.expandedSuffix)
                        .font(.caption2.weight(.medium))
                        .foregroundStyle(mutedColor)
                }
            }
            .lineLimit(1)
            .minimumScaleFactor(0.88)
            .fixedSize(horizontal: true, vertical: false)
        }
    }
}

private func deepLinkURL(for raw: String?) -> URL? {
    guard let raw, !raw.isEmpty else { return nil }
    return URL(string: raw)
}

/// Hairline-separated editorial ledger rows — zero nested boxes, single left & right rail.
@available(iOS 16.1, *)
private struct LedgerRowsView: View {
    let items: [LiveStatusAttributes.ListRow]
    let footerLeft: String?
    let footerRight: String?
    let fg: Color
    let muted: Color
    let hairline: Color
    let accent: Color
    let track: Color
    let isLight: Bool
    let compact: Bool

    var body: some View {
        let hasBar = items.contains { $0.progress != nil }
        let visible = Array(items.prefix(hasBar ? 2 : 3))
        let rowSpacing: CGFloat = compact ? 4 : 5
        let barHeight: CGFloat = compact ? 3 : 3.5
        let rowPad: CGFloat = compact ? (hasBar ? 6 : 7) : 7

        VStack(alignment: .leading, spacing: 0) {
            ForEach(Array(visible.enumerated()), id: \.element.id) { index, item in
                let rowTint = semanticColor(for: item.state, isLight: isLight, fallback: accent)
                let isNormalDetail = item.state == "active" && item.progress == nil && item.detail == "Queued"
                let isLast = index == visible.count - 1 && footerLeft == nil && footerRight == nil

                let rowContent = VStack(alignment: .leading, spacing: rowSpacing) {
                    HStack(alignment: .firstTextBaseline, spacing: 10) {
                        Text(item.label)
                            .font(.caption.weight(.medium))
                            .foregroundStyle(fg)
                            .lineLimit(1)
                            .truncationMode(item.middleTruncate ? .middle : .tail)
                        Spacer(minLength: 6)
                        RollingText(text: item.detail, countsDown: false)
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(isNormalDetail ? muted : rowTint)
                            .fixedSize(horizontal: true, vertical: false)
                    }
                    if let progress = item.progress {
                        CapsuleBar(
                            progress: progress,
                            indeterminate: false,
                            fill: rowTint,
                            track: track,
                            height: barHeight
                        )
                    }
                }
                .padding(.top, index == 0 ? 0 : rowPad)
                .padding(.bottom, isLast ? (compact ? 2 : 0) : rowPad)

                if let rowUrl = deepLinkURL(for: item.deepLink) {
                    Link(destination: rowUrl) {
                        rowContent
                    }
                    .buttonStyle(.plain)
                } else {
                    rowContent
                }

                if index < visible.count - 1 || footerLeft != nil || footerRight != nil {
                    Rectangle()
                        .fill(hairline)
                        .frame(height: 0.5)
                }
            }

            if footerLeft != nil || footerRight != nil {
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    if let left = footerLeft, !left.isEmpty {
                        Text(left)
                            .font(.caption2)
                            .foregroundStyle(muted)
                            .lineLimit(1)
                            .truncationMode(.tail)
                    }
                    Spacer(minLength: 6)
                    if let right = footerRight, !right.isEmpty {
                        Text(right)
                            .font(.caption2.weight(.medium))
                            .foregroundStyle(muted)
                            .fixedSize(horizontal: true, vertical: false)
                    }
                }
                .padding(.top, compact ? 6 : 7)
                .padding(.bottom, compact ? 2 : 0)
            }
        }
    }
}

/// Single-task editorial body (no nested cards, middle truncation for filenames).
@available(iOS 16.1, *)
private struct SingleTaskBody: View {
    let state: LiveStatusAttributes.ContentState
    let fg: Color
    let muted: Color
    let accent: Color
    let track: Color

    var body: some View {
        let isFileLike = state.icon == "download" || state.title.contains(".")
        VStack(alignment: .leading, spacing: 3) {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text(state.title)
                    .font(.subheadline.weight(.medium))
                    .foregroundStyle(fg)
                    .lineLimit(1)
                    .truncationMode(isFileLike ? .middle : .tail)
                if state.state == "paused", let pct = state.subtitleTrailing, !pct.isEmpty {
                    Spacer(minLength: 6)
                    RollingText(text: pct, countsDown: false)
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(accent)
                        .fixedSize(horizontal: true, vertical: false)
                }
            }

            if let subtitle = state.subtitle, !subtitle.isEmpty {
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    Text(subtitle)
                        .font(.caption)
                        .foregroundStyle(muted)
                        .lineLimit(1)
                        .truncationMode(.tail)
                    if state.state != "paused", let trailing = state.subtitleTrailing, !trailing.isEmpty {
                        Spacer(minLength: 6)
                        Text(trailing)
                            .font(.caption)
                            .foregroundStyle(muted)
                            .fixedSize(horizontal: true, vertical: false)
                    }
                }
            }

            if state.kind == "progress" && (state.progress != nil || state.indeterminate || state.state == "done") {
                CapsuleBar(
                    progress: state.state == "done" ? 1.0 : state.progress,
                    indeterminate: state.indeterminate,
                    fill: accent,
                    track: track,
                    height: 4.5
                )
                .padding(.top, 5)
            }
        }
    }
}

// MARK: - Widget Configuration

@available(iOS 16.2, *)
struct LiveStatusActivityWidget: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: LiveStatusAttributes.self) { context in
            let p = palette(for: context.state.theme, state: context.state.state)

            VStack(alignment: .leading, spacing: 11) {
                HStack(alignment: .center, spacing: 7) {
                    LeadingGlyph(state: context.state, tint: p.lockAccent, track: p.lockTrack, size: 13)
                    Text(context.state.appName)
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(p.lockFg)
                        .lineLimit(1)
                    Spacer(minLength: 8)
                    MetricView(
                        state: context.state,
                        stale: context.isStale,
                        compact: false,
                        color: p.lockAccent,
                        mutedColor: p.lockMuted
                    )
                    .font(.system(.headline, design: .rounded).weight(.bold))
                }

                if !context.state.items.isEmpty {
                    LedgerRowsView(
                        items: context.state.items,
                        footerLeft: context.state.footerLeft,
                        footerRight: context.state.footerRight,
                        fg: p.lockFg,
                        muted: p.lockMuted,
                        hairline: p.lockHairline,
                        accent: p.lockAccent,
                        track: p.lockTrack,
                        isLight: p.isLightLock,
                        compact: false
                    )
                } else {
                    SingleTaskBody(
                        state: context.state,
                        fg: p.lockFg,
                        muted: p.lockMuted,
                        accent: p.lockAccent,
                        track: p.lockTrack
                    )
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, 16)
            .padding(.vertical, 14)
            .background(p.lockBg)
            .environment(\.colorScheme, p.isLightLock ? .light : .dark)
            .activityBackgroundTint(p.isLightLock ? Color.white : p.lockBg)
            .activitySystemActionForegroundColor(p.lockFg)
            .widgetURL(deepLinkURL(for: context.state.deepLink))
        } dynamicIsland: { context in
            let p = palette(for: context.state.theme, state: context.state.state)
            let symbol = symbolName(for: context.state.icon, state: context.state.state)

            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    HStack(spacing: 6) {
                        LeadingGlyph(state: context.state, tint: p.islandAccent, track: p.islandTrack, size: 12)
                        Text(context.state.appName)
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(p.islandInk)
                            .lineLimit(1)
                            .minimumScaleFactor(0.85)
                    }
                    .padding(.leading, 6)
                    .padding(.top, 1)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    MetricView(
                        state: context.state,
                        stale: context.isStale,
                        compact: false,
                        color: p.islandAccent,
                        mutedColor: p.islandMuted
                    )
                    .font(.system(.subheadline, design: .rounded).weight(.bold))
                    .padding(.trailing, 6)
                    .padding(.top, 1)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    Group {
                        if !context.state.items.isEmpty {
                            LedgerRowsView(
                                items: context.state.items,
                                footerLeft: context.state.footerLeft,
                                footerRight: context.state.footerRight,
                                fg: p.islandInk,
                                muted: p.islandMuted,
                                hairline: p.islandHairline,
                                accent: p.islandAccent,
                                track: p.islandTrack,
                                isLight: false,
                                compact: true
                            )
                        } else {
                            SingleTaskBody(
                                state: context.state,
                                fg: p.islandInk,
                                muted: p.islandMuted,
                                accent: p.islandAccent,
                                track: p.islandTrack
                            )
                            .padding(.bottom, 4)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, 6)
                    .padding(.top, 9)
                    .padding(.bottom, 2)
                }
            } compactLeading: {
                if context.state.isMixed && context.state.itemCount > 1 && context.state.state == "active" {
                    SegmentedActivityRing(count: context.state.itemCount, tint: p.islandAccent, size: 15)
                        .padding(.leading, 2)
                } else if let progress = context.state.progress, context.state.state == "active" {
                    MiniProgressRing(progress: progress, tint: p.islandAccent, track: p.islandTrack)
                        .padding(.leading, 2)
                } else {
                    AnimatedSymbol(name: symbol)
                        .font(.system(size: symbol == "circle.fill" ? 9 : 12, weight: .bold))
                        .foregroundStyle(p.islandAccent)
                        .padding(.leading, 2)
                }
            } compactTrailing: {
                MetricView(
                    state: context.state,
                    stale: context.isStale,
                    compact: true,
                    color: p.islandAccent,
                    mutedColor: p.islandMuted
                )
                .font(.caption.weight(.semibold))
                .padding(.trailing, 2)
            } minimal: {
                if context.state.isMixed && context.state.itemCount > 1 && context.state.state == "active" {
                    RollingText(text: "\(context.state.itemCount)", countsDown: false)
                        .font(.caption2.weight(.bold))
                        .foregroundStyle(p.islandAccent)
                } else if let progress = context.state.progress, context.state.state == "active" {
                    MiniProgressRing(progress: progress, tint: p.islandAccent, track: p.islandTrack, size: 14)
                } else if context.state.kind == "status" && !context.state.compactMetric.isEmpty {
                    RollingText(text: context.state.compactMetric, countsDown: false)
                        .font(.caption2.weight(.bold))
                        .foregroundStyle(p.islandAccent)
                } else {
                    AnimatedSymbol(name: symbol)
                        .font(.system(size: symbol == "circle.fill" ? 9 : 12, weight: .bold))
                        .foregroundStyle(p.islandAccent)
                }
            }
            .widgetURL(deepLinkURL(for: context.state.deepLink))
        }
    }
}
