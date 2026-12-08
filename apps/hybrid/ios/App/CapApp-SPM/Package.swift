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
        .package(name: "KestackCapacitorBackgroundDownload", path: "../../../node_modules/@kestack/capacitor-background-download"),
        .package(name: "KestackCapacitorBackgroundSync", path: "../../../node_modules/@kestack/capacitor-background-sync")
    ],
    targets: [
        .target(
            name: "CapApp-SPM",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-ios"),
                .product(name: "KestackCapacitorBackgroundDownload", package: "KestackCapacitorBackgroundDownload"),
                .product(name: "KestackCapacitorBackgroundSync", package: "KestackCapacitorBackgroundSync")
            ]
        )
    ]
)
