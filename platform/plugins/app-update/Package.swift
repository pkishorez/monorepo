// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "KestackPluginAppUpdate",
    platforms: [.iOS(.v16)],
    products: [
        .library(
            name: "KestackPluginAppUpdate",
            targets: ["AppUpdatePlugin"])
    ],
    dependencies: [
        .package(name: "capacitor-ios", path: "../../../ios/App/CapApp-SPM/symlinks/capacitor-ios")
    ],
    targets: [
        .target(
            name: "AppUpdatePlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-ios")
            ],
            path: "ios/Sources/AppUpdatePlugin")
    ]
)
