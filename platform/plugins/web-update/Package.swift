// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "KestackPluginWebUpdate",
    platforms: [.iOS(.v16)],
    products: [
        .library(
            name: "KestackPluginWebUpdate",
            targets: ["WebUpdatePlugin"])
    ],
    dependencies: [
        .package(name: "capacitor-ios", path: "../../../ios/App/CapApp-SPM/symlinks/capacitor-ios")
    ],
    targets: [
        .target(
            name: "WebUpdatePlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-ios")
            ],
            path: "ios/Sources/WebUpdatePlugin")
    ]
)
