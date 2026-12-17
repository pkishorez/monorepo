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
        .package(name: "CapacitorApp", path: "../../../../../../node_modules/.pnpm/@capacitor+app@9.0.2_@capacitor+core@9.1.0/node_modules/@capacitor/app"),
        .package(name: "CapacitorHaptics", path: "../../../../../../node_modules/.pnpm/@capacitor+haptics@9.0.0_@capacitor+core@9.1.0/node_modules/@capacitor/haptics"),
        .package(name: "CapacitorKeyboard", path: "../../../../../../node_modules/.pnpm/@capacitor+keyboard@9.0.0_@capacitor+core@9.1.0/node_modules/@capacitor/keyboard"),
        .package(name: "CapacitorLocalNotifications", path: "../../../../../../node_modules/.pnpm/@capacitor+local-notifications@9.0.0_@capacitor+core@9.1.0/node_modules/@capacitor/local-notifications"),
        .package(name: "KestackPluginAuthSession", path: "../../../node_modules/@kestack/plugin-auth-session"),
        .package(name: "KestackPluginBackgroundDownload", path: "../../../node_modules/@kestack/plugin-background-download"),
        .package(name: "KestackPluginLiveStatus", path: "../../../node_modules/@kestack/plugin-live-status"),
        .package(name: "KestackPluginLocalPages", path: "../../../node_modules/@kestack/plugin-local-pages"),
        .package(name: "KestackPluginShareTarget", path: "../../../node_modules/@kestack/plugin-share-target")
    ],
    targets: [
        .target(
            name: "CapApp-SPM",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-ios"),
                .product(name: "CapacitorApp", package: "CapacitorApp"),
                .product(name: "CapacitorHaptics", package: "CapacitorHaptics"),
                .product(name: "CapacitorKeyboard", package: "CapacitorKeyboard"),
                .product(name: "CapacitorLocalNotifications", package: "CapacitorLocalNotifications"),
                .product(name: "KestackPluginAuthSession", package: "KestackPluginAuthSession"),
                .product(name: "KestackPluginBackgroundDownload", package: "KestackPluginBackgroundDownload"),
                .product(name: "KestackPluginLiveStatus", package: "KestackPluginLiveStatus"),
                .product(name: "KestackPluginLocalPages", package: "KestackPluginLocalPages"),
                .product(name: "KestackPluginShareTarget", package: "KestackPluginShareTarget")
            ]
        )
    ]
)
