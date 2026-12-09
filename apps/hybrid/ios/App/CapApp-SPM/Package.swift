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
                .product(name: "KestackCapabilityAuthSession", package: "KestackCapabilityAuthSession"),
                .product(name: "KestackCapabilityBackgroundDownload", package: "KestackCapabilityBackgroundDownload"),
                .product(name: "KestackCapabilityBackgroundSync", package: "KestackCapabilityBackgroundSync")
            ]
        )
    ]
)
