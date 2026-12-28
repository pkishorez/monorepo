// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "KestackMobilePlatform",
    platforms: [.iOS(.v16)],
    products: [
        .library(
            name: "KestackMobilePlatform",
            targets: ["MobilePlatformPlugin"])
    ],
    dependencies: [
        .package(name: "capacitor-ios", path: "../../../ios/App/CapApp-SPM/symlinks/capacitor-ios")
    ],
    targets: [
        .target(
            name: "MobilePlatformPlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-ios")
            ],
            path: "ios/Sources/MobilePlatformPlugin")
    ]
)
