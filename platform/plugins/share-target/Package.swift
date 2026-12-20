// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "KestackPluginShareTarget",
    platforms: [.iOS(.v16)],
    products: [
        .library(
            name: "KestackPluginShareTarget",
            targets: ["ShareTargetPlugin"])
    ],
    dependencies: [
        .package(name: "capacitor-ios", path: "../../@capacitor/ios")
    ],
    targets: [
        .target(
            name: "ShareTargetPlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-ios")
            ],
            path: "ios/Sources/ShareTargetPlugin")
    ]
)
