import ActivityKit
import SwiftUI
import WidgetKit

/// Unified LiveStatus widget extension: ONE single Dynamic Island & Lock Screen
/// surface per app, styled with the user's real Web Platform theme
/// (light / dark / paper / midnight / forest), smooth rolling numeric transitions,
/// and strict zero-ellipsis layouts.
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
    let lockSurface: Color
    let lockAccent: Color
    let lockIconBg: Color
    let lockTrack: Color
    let isLightLock: Bool

    let islandInk: Color
    let islandMuted: Color
    let islandAccent: Color
    let islandIconBg: Color
    let islandRowBg: Color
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

private func palette(for theme: String, state: String) -> Palette {
    let base: Palette
    switch theme {
    case "light":
        base = Palette(
            lockBg: hex(0xFFFFFF, alpha: 0.96),
            lockFg: hex(0x1F1F1F),
            lockMuted: hex(0x737373),
            lockSurface: hex(0xF4F4F4),
            lockAccent: hex(0x262626),
            lockIconBg: hex(0xF0F0F0),
            lockTrack: hex(0xE6E6E6),
            isLightLock: true,
            islandInk: hex(0xF5F5F5),
            islandMuted: hex(0xA3A3A3),
            islandAccent: hex(0xF0F0F0),
            islandIconBg: Color.white.opacity(0.12),
            islandRowBg: Color.white.opacity(0.07),
            islandTrack: Color.white.opacity(0.16)
        )
    case "paper":
        base = Palette(
            lockBg: hex(0xFBF9F3, alpha: 0.97),
            lockFg: hex(0x3B332B),
            lockMuted: hex(0x786E63),
            lockSurface: hex(0xF0EBE0),
            lockAccent: hex(0x9B6446),
            lockIconBg: hex(0xECE5D8),
            lockTrack: hex(0xE3DACB),
            isLightLock: true,
            islandInk: hex(0xF5F0E6),
            islandMuted: hex(0xB5AA9B),
            islandAccent: hex(0xD9BFA3),
            islandIconBg: hex(0xD9BFA3, alpha: 0.16),
            islandRowBg: hex(0xF5F0E6, alpha: 0.07),
            islandTrack: hex(0xF5F0E6, alpha: 0.15)
        )
    case "midnight":
        base = Palette(
            lockBg: hex(0x181E30, alpha: 0.96),
            lockFg: hex(0xEEF2F9),
            lockMuted: hex(0x929EB8),
            lockSurface: hex(0x232B42),
            lockAccent: hex(0x5CC8E6),
            lockIconBg: hex(0x26314D),
            lockTrack: hex(0x2E3A59),
            isLightLock: false,
            islandInk: hex(0xEEF2F9),
            islandMuted: hex(0x929EB8),
            islandAccent: hex(0x7BD4EC),
            islandIconBg: hex(0x7BD4EC, alpha: 0.16),
            islandRowBg: hex(0xEEF2F9, alpha: 0.07),
            islandTrack: hex(0xEEF2F9, alpha: 0.15)
        )
    case "forest":
        base = Palette(
            lockBg: hex(0x1C2922, alpha: 0.96),
            lockFg: hex(0xECF2E8),
            lockMuted: hex(0x99AB9B),
            lockSurface: hex(0x26362E),
            lockAccent: hex(0xA8D46E),
            lockIconBg: hex(0x2A3C33),
            lockTrack: hex(0x33473C),
            isLightLock: false,
            islandInk: hex(0xECF2E8),
            islandMuted: hex(0x99AB9B),
            islandAccent: hex(0xB4DB7D),
            islandIconBg: hex(0xB4DB7D, alpha: 0.16),
            islandRowBg: hex(0xECF2E8, alpha: 0.07),
            islandTrack: hex(0xECF2E8, alpha: 0.15)
        )
    default: // "dark" — calm neutral near-black & near-white
        base = Palette(
            lockBg: hex(0x222222, alpha: 0.96),
            lockFg: hex(0xFAFAFA),
            lockMuted: hex(0xA3A3A3),
            lockSurface: hex(0x2E2E2E),
            lockAccent: hex(0xEBEBEB),
            lockIconBg: hex(0x323232),
            lockTrack: Color.white.opacity(0.15),
            isLightLock: false,
            islandInk: hex(0xFAFAFA),
            islandMuted: hex(0xA3A3A3),
            islandAccent: hex(0xEBEBEB),
            islandIconBg: Color.white.opacity(0.12),
            islandRowBg: Color.white.opacity(0.07),
            islandTrack: Color.white.opacity(0.16)
        )
    }

    // Preserve calm semantic accents only for terminal/paused states.
    switch state {
    case "done":
        let g = base.isLightLock ? hex(0x238636) : hex(0x34D399)
        return Palette(
            lockBg: base.lockBg, lockFg: base.lockFg, lockMuted: base.lockMuted,
            lockSurface: base.lockSurface, lockAccent: g, lockIconBg: g.opacity(0.14),
            lockTrack: base.lockTrack, isLightLock: base.isLightLock,
            islandInk: base.islandInk, islandMuted: base.islandMuted,
            islandAccent: hex(0x34D399), islandIconBg: hex(0x34D399, alpha: 0.16),
            islandRowBg: base.islandRowBg, islandTrack: base.islandTrack
        )
    case "failed":
        let r = base.isLightLock ? hex(0xC93B3B) : hex(0xF87171)
        return Palette(
            lockBg: base.lockBg, lockFg: base.lockFg, lockMuted: base.lockMuted,
            lockSurface: base.lockSurface, lockAccent: r, lockIconBg: r.opacity(0.14),
            lockTrack: base.lockTrack, isLightLock: base.isLightLock,
            islandInk: base.islandInk, islandMuted: base.islandMuted,
            islandAccent: hex(0xF87171), islandIconBg: hex(0xF87171, alpha: 0.16),
            islandRowBg: base.islandRowBg, islandTrack: base.islandTrack
        )
    case "paused":
        let a = base.isLightLock ? hex(0xA16207) : hex(0xFBBF24)
        return Palette(
            lockBg: base.lockBg, lockFg: base.lockFg, lockMuted: base.lockMuted,
            lockSurface: base.lockSurface, lockAccent: a, lockIconBg: a.opacity(0.14),
            lockTrack: base.lockTrack, isLightLock: base.isLightLock,
            islandInk: base.islandInk, islandMuted: base.islandMuted,
            islandAccent: hex(0xFBBF24), islandIconBg: hex(0xFBBF24, alpha: 0.16),
            islandRowBg: base.islandRowBg, islandTrack: base.islandTrack
        )
    default:
        return base
    }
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
    let progress: Double
    let fill: Color
    let track: Color
    let height: CGFloat

    var body: some View {
        GeometryReader { geo in
            ZStack(alignment: .leading) {
                Capsule().fill(track)
                Capsule()
                    .fill(fill)
                    .frame(width: max(height, geo.size.width * CGFloat(max(0, min(1, progress)))))
                    .animation(.smooth(duration: 0.35), value: progress)
            }
        }
        .frame(height: height)
    }
}

private struct MiniProgressRing: View {
    let progress: Double
    let tint: Color
    let track: Color

    var body: some View {
        ZStack {
            Circle()
                .stroke(track, lineWidth: 2.4)
            Circle()
                .trim(from: 0, to: CGFloat(max(0.05, min(1, progress))))
                .stroke(tint, style: StrokeStyle(lineWidth: 2.4, lineCap: .round))
                .rotationEffect(.degrees(-90))
                .animation(.smooth(duration: 0.35), value: progress)
        }
        .frame(width: 15, height: 15)
    }
}

@available(iOS 16.1, *)
private struct MetricView: View {
    let state: LiveStatusAttributes.ContentState
    let stale: Bool
    let compact: Bool
    let color: Color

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
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(color.opacity(0.72))
                }
            }
            .fixedSize(horizontal: true, vertical: false)
        }
    }
}

@available(iOS 16.1, *)
private struct HubRowsView: View {
    let items: [LiveStatusAttributes.ListRow]
    let fg: Color
    let muted: Color
    let accent: Color
    let rowBg: Color
    let track: Color

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            ForEach(items.prefix(3), id: \.id) { item in
                VStack(alignment: .leading, spacing: 4) {
                    HStack(spacing: 8) {
                        Text(item.label)
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(fg)
                            .lineLimit(1)
                        Spacer(minLength: 8)
                        RollingText(text: item.detail, countsDown: false)
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(item.highlight || item.progress != nil ? accent : muted)
                            .fixedSize(horizontal: true, vertical: false)
                    }
                    if let progress = item.progress {
                        CapsuleBar(progress: progress, fill: accent, track: track, height: 3.5)
                    }
                }
                .padding(.horizontal, 10)
                .padding(.vertical, 6)
                .background(rowBg, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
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
            let symbol = symbolName(for: context.state.icon, state: context.state.state)

            VStack(alignment: .leading, spacing: 10) {
                HStack(spacing: 11) {
                    ZStack {
                        RoundedRectangle(cornerRadius: 9, style: .continuous)
                            .fill(p.lockIconBg)
                            .frame(width: 32, height: 32)
                        AnimatedSymbol(name: symbol)
                            .font(.system(size: 13, weight: .bold))
                            .foregroundStyle(p.lockAccent)
                    }
                    VStack(alignment: .leading, spacing: 2) {
                        Text(context.state.title)
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(p.lockFg)
                            .lineLimit(1)
                        if let subtitle = context.state.subtitle, !subtitle.isEmpty {
                            Text(subtitle)
                                .font(.caption)
                                .foregroundStyle(p.lockMuted)
                                .lineLimit(1)
                        }
                    }
                    Spacer(minLength: 8)
                    MetricView(state: context.state, stale: context.isStale, compact: false, color: p.lockAccent)
                        .font(.system(.title3, design: .rounded).weight(.bold))
                }

                if !context.state.items.isEmpty {
                    HubRowsView(
                        items: context.state.items,
                        fg: p.lockFg,
                        muted: p.lockMuted,
                        accent: p.lockAccent,
                        rowBg: p.lockSurface,
                        track: p.lockTrack
                    )
                } else if context.state.kind == "progress" {
                    if let progress = context.state.progress {
                        CapsuleBar(progress: progress, fill: p.lockAccent, track: p.lockTrack, height: 5.5)
                    } else if context.state.state == "active" {
                        ProgressView().tint(p.lockAccent)
                    }
                }
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 14)
            .activityBackgroundTint(p.lockBg)
            .activitySystemActionForegroundColor(p.lockFg)
        } dynamicIsland: { context in
            let p = palette(for: context.state.theme, state: context.state.state)
            let symbol = symbolName(for: context.state.icon, state: context.state.state)

            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    ZStack {
                        RoundedRectangle(cornerRadius: 9, style: .continuous)
                            .fill(p.islandIconBg)
                            .frame(width: 30, height: 30)
                        AnimatedSymbol(name: symbol)
                            .font(.system(size: 12, weight: .bold))
                            .foregroundStyle(p.islandAccent)
                    }
                    .padding(.leading, 4)
                    .padding(.top, 2)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    MetricView(state: context.state, stale: context.isStale, compact: false, color: p.islandAccent)
                        .font(.system(.headline, design: .rounded).weight(.bold))
                        .padding(.trailing, 4)
                        .padding(.top, 4)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(alignment: .leading, spacing: 8) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(context.state.title)
                                .font(.subheadline.weight(.semibold))
                                .foregroundStyle(p.islandInk)
                                .lineLimit(1)
                            if let subtitle = context.state.subtitle, !subtitle.isEmpty {
                                Text(subtitle)
                                    .font(.caption)
                                    .foregroundStyle(p.islandMuted)
                                    .lineLimit(1)
                            }
                        }

                        if !context.state.items.isEmpty {
                            HubRowsView(
                                items: context.state.items,
                                fg: p.islandInk,
                                muted: p.islandMuted,
                                accent: p.islandAccent,
                                rowBg: p.islandRowBg,
                                track: p.islandTrack
                            )
                        } else if context.state.kind == "progress", let progress = context.state.progress {
                            CapsuleBar(progress: progress, fill: p.islandAccent, track: p.islandTrack, height: 5)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, 4)
                    .padding(.top, 2)
                }
            } compactLeading: {
                if let progress = context.state.progress, context.state.state == "active" {
                    MiniProgressRing(progress: progress, tint: p.islandAccent, track: p.islandTrack)
                        .padding(.leading, 2)
                } else {
                    AnimatedSymbol(name: symbol)
                        .font(.system(size: 12, weight: .bold))
                        .foregroundStyle(p.islandAccent)
                        .padding(.leading, 2)
                }
            } compactTrailing: {
                MetricView(state: context.state, stale: context.isStale, compact: true, color: p.islandAccent)
                    .font(.caption.weight(.semibold))
                    .padding(.trailing, 2)
            } minimal: {
                if let progress = context.state.progress, context.state.state == "active" {
                    MiniProgressRing(progress: progress, tint: p.islandAccent, track: p.islandTrack)
                } else {
                    AnimatedSymbol(name: symbol)
                        .font(.system(size: 12, weight: .bold))
                        .foregroundStyle(p.islandAccent)
                }
            }
        }
    }
}
