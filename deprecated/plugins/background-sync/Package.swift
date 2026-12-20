// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "KestackPluginBackgroundSync",
    platforms: [.iOS(.v16)],
    products: [
        .library(
            name: "KestackPluginBackgroundSync",
            targets: ["BackgroundSyncPlugin"])
    ],
    dependencies: [
        .package(name: "capacitor-ios", path: "../../@capacitor/ios")
    ],
    targets: [
        .target(
            name: "BackgroundSyncPlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-ios")
            ],
            path: "ios/Sources/BackgroundSyncPlugin")
    ]
)
