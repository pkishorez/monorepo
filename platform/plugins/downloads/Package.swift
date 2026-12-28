// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "KestackPluginDownloads",
    platforms: [.iOS(.v16)],
    products: [
        .library(
            name: "KestackPluginDownloads",
            targets: ["DownloadsPlugin"])
    ],
    dependencies: [
        .package(name: "capacitor-ios", path: "../../../ios/App/CapApp-SPM/symlinks/capacitor-ios")
    ],
    targets: [
        .target(
            name: "DownloadsPlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-ios")
            ],
            path: "ios/Sources/DownloadsPlugin")
    ]
)
