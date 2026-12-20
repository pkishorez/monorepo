// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "KestackPluginBackgroundDownload",
    platforms: [.iOS(.v16)],
    products: [
        .library(
            name: "KestackPluginBackgroundDownload",
            targets: ["BackgroundDownloadPlugin"])
    ],
    dependencies: [
        .package(name: "capacitor-ios", path: "../../@capacitor/ios")
    ],
    targets: [
        .target(
            name: "BackgroundDownloadPlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-ios")
            ],
            path: "ios/Sources/BackgroundDownloadPlugin")
    ]
)
