// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "KestackPluginLocalPages",
    platforms: [.iOS(.v16)],
    products: [
        .library(
            name: "KestackPluginLocalPages",
            targets: ["LocalPagesPlugin"])
    ],
    dependencies: [
        .package(name: "capacitor-ios", path: "../../@capacitor/ios")
    ],
    targets: [
        .target(
            name: "LocalPagesPlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-ios")
            ],
            path: "ios/Sources/LocalPagesPlugin")
    ]
)
