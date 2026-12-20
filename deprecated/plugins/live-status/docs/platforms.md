# Platforms

One Effect service, four platform renderers, automatic fallbacks.

## iOS

- **iOS 16.2+ with Live Activities enabled:** renders every slot in the Lock Screen and Dynamic Island via `ActivityKit` (`LiveStatusAttributes` + `LiveStatusWidget`).
- **Non-Dynamic-Island iPhones (iOS 16.2+):** iOS automatically draws the exact same Live Activity on the Lock Screen.
- **Older iOS (< 16.2) or Live Activities turned off:** automatically falls back to `UNUserNotificationCenter` local notifications when an entry finishes or fails off-screen.
- **Native sibling hook:** listens to `Notification.Name("kestack.live-status.upsert")` and `"kestack.live-status.end"` so `BackgroundDownload` updates Live Activities even while JavaScript is frozen.
- **Setup:** run `ruby scripts/add-widget-target.rb path/to/ios/App/App.xcodeproj` once to embed the `LiveStatusWidgets` extension target, and set `NSSupportsLiveActivities = true` in `Info.plist`.

## Android

- **Android 16+ (API 36):** marks ongoing entries with `setRequestPromotedOngoing(true)` so they appear as promoted Live Updates in the status bar and Lock Screen.
- **Android 8–15:** renders persistent ongoing notifications updated in place by id (`setOnlyAlertOnce(true)`), using native progress bars (`progress`), native chronometers (`timer`), and `InboxStyle` (`status` / `list`).
- **Permissions:** on Android 13+, `support` returns `NeedsPermission` until `POST_NOTIFICATIONS` is granted.

## Desktop (Electron)

- Draws a compact, frameless, non-focusing floating pill at the top of the active screen and mirrors progress ratios onto Electron's Dock / Taskbar progress bar. Clicking the pill focuses the app.

## Web (browser and PWA)

- Maintains a reactive list synced across tabs over `BroadcastChannel('kestack-live-status')`.
- When the tab is hidden and Web Notification permission is already granted, posts a completion/failure notification.
