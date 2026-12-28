// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "KestackPluginHaptics",
    platforms: [.iOS(.v16)],
    products: [
        .library(
            name: "KestackPluginHaptics",
            targets: ["HapticsPlugin"])
    ],
    dependencies: [
        .package(name: "capacitor-ios", path: "../../../ios/App/CapApp-SPM/symlinks/capacitor-ios")
    ],
    targets: [
        .target(
            name: "HapticsPlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-ios")
            ],
            path: "ios/Sources/HapticsPlugin")
    ]
)
