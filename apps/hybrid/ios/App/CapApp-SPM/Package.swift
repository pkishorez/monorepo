// swift-tools-version: 5.9
import PackageDescription

// DO NOT MODIFY THIS FILE - managed by Capacitor CLI commands
let package = Package(
    name: "CapApp-SPM",
    platforms: [.iOS(.v16)],
    products: [
        .library(
            name: "CapApp-SPM",
            targets: ["CapApp-SPM"])
    ],
    dependencies: [
        .package(name: "capacitor-ios", path: "../../../node_modules/@capacitor/ios"),
        .package(name: "CapacitorApp", path: "../../../../../node_modules/.pnpm/@capacitor+app@9.0.2_@capacitor+core@9.1.0/node_modules/@capacitor/app"),
        .package(name: "CapacitorGeolocation", path: "../../../../../node_modules/.pnpm/@capacitor+geolocation@9.0.0_@capacitor+core@9.1.0/node_modules/@capacitor/geolocation"),
        .package(name: "CapacitorHaptics", path: "../../../../../node_modules/.pnpm/@capacitor+haptics@9.0.0_@capacitor+core@9.1.0/node_modules/@capacitor/haptics"),
        .package(name: "CapacitorKeyboard", path: "../../../../../node_modules/.pnpm/@capacitor+keyboard@9.0.0_@capacitor+core@9.1.0/node_modules/@capacitor/keyboard"),
        .package(name: "CapacitorLocalNotifications", path: "../../../../../node_modules/.pnpm/@capacitor+local-notifications@9.0.0_@capacitor+core@9.1.0/node_modules/@capacitor/local-notifications"),
        .package(name: "CapacitorShare", path: "../../../../../node_modules/.pnpm/@capacitor+share@9.0.2_@capacitor+core@9.1.0/node_modules/@capacitor/share"),
        .package(name: "HybridLiveActivity", path: "../../../node_modules/@hybrid/live-activity"),
        .package(name: "KestackPluginAuthSession", path: "../../../node_modules/@kestack/plugin-auth-session"),
        .package(name: "KestackPluginBackgroundDownload", path: "../../../node_modules/@kestack/plugin-background-download"),
        .package(name: "KestackPluginBackgroundSync", path: "../../../node_modules/@kestack/plugin-background-sync"),
        .package(name: "KestackPluginLiveStatus", path: "../../../node_modules/@kestack/plugin-live-status")
    ],
    targets: [
        .target(
            name: "CapApp-SPM",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-ios"),
                .product(name: "CapacitorApp", package: "CapacitorApp"),
                .product(name: "CapacitorGeolocation", package: "CapacitorGeolocation"),
                .product(name: "CapacitorHaptics", package: "CapacitorHaptics"),
                .product(name: "CapacitorKeyboard", package: "CapacitorKeyboard"),
                .product(name: "CapacitorLocalNotifications", package: "CapacitorLocalNotifications"),
                .product(name: "CapacitorShare", package: "CapacitorShare"),
                .product(name: "HybridLiveActivity", package: "HybridLiveActivity"),
                .product(name: "KestackPluginAuthSession", package: "KestackPluginAuthSession"),
                .product(name: "KestackPluginBackgroundDownload", package: "KestackPluginBackgroundDownload"),
                .product(name: "KestackPluginBackgroundSync", package: "KestackPluginBackgroundSync"),
                .product(name: "KestackPluginLiveStatus", package: "KestackPluginLiveStatus")
            ]
        )
    ]
)
