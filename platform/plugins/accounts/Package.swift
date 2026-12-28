// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "KestackPluginAccounts",
    platforms: [.iOS(.v16)],
    products: [
        .library(
            name: "KestackPluginAccounts",
            targets: ["AccountsPlugin"])
    ],
    dependencies: [
        .package(name: "capacitor-ios", path: "../../../ios/App/CapApp-SPM/symlinks/capacitor-ios")
    ],
    targets: [
        .target(
            name: "AccountsPlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-ios")
            ],
            path: "ios/Sources/AccountsPlugin")
    ]
)
