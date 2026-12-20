// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "KestackPluginLiveStatus",
    platforms: [.iOS(.v16)],
    products: [
        .library(
            name: "KestackPluginLiveStatus",
            targets: ["LiveStatusPlugin"])
    ],
    dependencies: [
        .package(name: "capacitor-ios", path: "../../@capacitor/ios")
    ],
    targets: [
        .target(
            name: "LiveStatusPlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-ios")
            ],
            path: "ios/Sources/LiveStatusPlugin")
    ]
)
