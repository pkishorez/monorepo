// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "KestackCapabilityAuthSession",
    platforms: [.iOS(.v16)],
    products: [
        .library(
            name: "KestackCapabilityAuthSession",
            targets: ["AuthSessionPlugin"])
    ],
    dependencies: [
        .package(name: "capacitor-ios", path: "../../@capacitor/ios")
    ],
    targets: [
        .target(
            name: "AuthSessionPlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-ios")
            ],
            path: "ios/Sources/AuthSessionPlugin")
    ]
)
