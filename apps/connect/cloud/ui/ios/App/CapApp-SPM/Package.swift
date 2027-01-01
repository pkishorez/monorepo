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
        .package(name: "capacitor-ios", path: "symlinks/capacitor-ios"),
        .package(name: "CapacitorApp", path: "../../../../../../../node_modules/.pnpm/@capacitor+app@9.0.3_@capacitor+core@9.2.1/node_modules/@capacitor/app"),
        .package(name: "CapacitorKeyboard", path: "../../../../../../../node_modules/.pnpm/@capacitor+keyboard@9.0.0_@capacitor+core@9.2.1/node_modules/@capacitor/keyboard"),
        .package(name: "KestackPluginAccounts", path: "../../../node_modules/@kestack/plugin-accounts"),
        .package(name: "KestackPluginDownloads", path: "../../../node_modules/@kestack/plugin-downloads"),
        .package(name: "KestackPluginHaptics", path: "../../../node_modules/@kestack/plugin-haptics"),
        .package(name: "KestackPluginVoice", path: "../../../node_modules/@kestack/plugin-voice"),
        .package(name: "KestackPluginWebUpdate", path: "../../../node_modules/@kestack/plugin-web-update"),
        .package(name: "KestackMobilePlatform", path: "../../../node_modules/@kestack/mobile-platform")
    ],
    targets: [
        .target(
            name: "CapApp-SPM",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-ios"),
                .product(name: "CapacitorApp", package: "CapacitorApp"),
                .product(name: "CapacitorKeyboard", package: "CapacitorKeyboard"),
                .product(name: "KestackPluginAccounts", package: "KestackPluginAccounts"),
                .product(name: "KestackPluginDownloads", package: "KestackPluginDownloads"),
                .product(name: "KestackPluginHaptics", package: "KestackPluginHaptics"),
                .product(name: "KestackPluginVoice", package: "KestackPluginVoice"),
                .product(name: "KestackPluginWebUpdate", package: "KestackPluginWebUpdate"),
                .product(name: "KestackMobilePlatform", package: "KestackMobilePlatform")
            ]
        )
    ]
)
