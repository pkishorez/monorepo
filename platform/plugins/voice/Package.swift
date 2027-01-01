// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "KestackPluginVoice",
    platforms: [.iOS(.v16)],
    products: [
        .library(
            name: "KestackPluginVoice",
            targets: ["VoicePlugin"])
    ],
    dependencies: [
        .package(name: "capacitor-ios", path: "../../../ios/App/CapApp-SPM/symlinks/capacitor-ios")
    ],
    targets: [
        .target(
            name: "VoicePlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-ios")
            ],
            path: "ios/Sources/VoicePlugin")
    ]
)
