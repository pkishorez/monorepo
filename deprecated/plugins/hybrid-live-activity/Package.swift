// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "HybridLiveActivity",
    platforms: [.iOS(.v16)],
    products: [
        .library(
            name: "HybridLiveActivity",
            targets: ["LiveActivityPlugin"])
    ],
    dependencies: [
        .package(name: "capacitor-ios", path: "../../@capacitor/ios")
    ],
    targets: [
        .target(
            name: "LiveActivityPlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-ios")
            ],
            path: "ios",
            exclude: ["Widget"],
            sources: ["Plugin", "Shared"])
    ]
)
