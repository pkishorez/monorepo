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
        .package(name: "CapacitorLocalNotifications", path: "../../../../../node_modules/.pnpm/@capacitor+local-notifications@9.0.0_@capacitor+core@9.1.0/node_modules/@capacitor/local-notifications"),
        .package(name: "CapacitorShare", path: "../../../../../node_modules/.pnpm/@capacitor+share@9.0.2_@capacitor+core@9.1.0/node_modules/@capacitor/share"),
        .package(name: "KestackCapabilityAuthSession", path: "../../../node_modules/@kestack/capability-auth-session"),
        .package(name: "KestackCapabilityBackgroundDownload", path: "../../../node_modules/@kestack/capability-background-download"),
        .package(name: "KestackCapabilityBackgroundSync", path: "../../../node_modules/@kestack/capability-background-sync")
    ],
    targets: [
        .target(
            name: "CapApp-SPM",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-ios"),
                .product(name: "CapacitorApp", package: "CapacitorApp"),
                .product(name: "CapacitorGeolocation", package: "CapacitorGeolocation"),
                .product(name: "CapacitorHaptics", package: "CapacitorHaptics"),
                .product(name: "CapacitorLocalNotifications", package: "CapacitorLocalNotifications"),
                .product(name: "CapacitorShare", package: "CapacitorShare"),
                .product(name: "KestackCapabilityAuthSession", package: "KestackCapabilityAuthSession"),
                .product(name: "KestackCapabilityBackgroundDownload", package: "KestackCapabilityBackgroundDownload"),
                .product(name: "KestackCapabilityBackgroundSync", package: "KestackCapabilityBackgroundSync")
            ]
        )
    ]
)
