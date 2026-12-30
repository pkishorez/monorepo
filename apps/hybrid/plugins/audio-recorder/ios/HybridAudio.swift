import AVFoundation
import Capacitor

@objc(HybridAudio)
final class HybridAudio: CAPPlugin, CAPBridgedPlugin {
    let identifier = "HybridAudio"
    let jsName = "HybridAudio"
    let pluginMethods: [CAPPluginMethod] = ["start","pause","resume","stop","status","read","remove"].compactMap {
        CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise)
    }

    private let capture = VoiceCapture.shared

    private func url(_ call: CAPPluginCall) throws -> URL {
        guard let id = call.getString("id"), UUID(uuidString: id) != nil else {
            throw CocoaError(.fileReadInvalidFileName)
        }
        var folder = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask,
                                                  appropriateFor: nil, create: true).appendingPathComponent("Recordings")
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try folder.setResourceValues(values)
        return folder.appendingPathComponent(id + ".pcm")
    }

    @objc func start(_ call: CAPPluginCall) {
        AVAudioSession.sharedInstance().requestRecordPermission { granted in
            guard granted else { call.reject("Microphone permission denied"); return }
            DispatchQueue.main.async {
                do {
                    try self.capture.start(try self.url(call))
                    call.resolve()
                } catch { call.reject(error.localizedDescription) }
            }
        }
    }

    @objc func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async { self.capture.stop(); call.resolve() }
    }

    @objc func pause(_ call: CAPPluginCall) {
        DispatchQueue.main.async { self.capture.engine.pause(); call.resolve() }
    }

    @objc func resume(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            do {
                try AVAudioSession.sharedInstance().setActive(true)
                try self.capture.engine.start()
                call.resolve()
            } catch { call.reject(error.localizedDescription) }
        }
    }

    @objc func status(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            do {
                let path = try self.url(call)
                let size = (try? path.resourceValues(forKeys: [.fileSizeKey]).fileSize) ?? 0
                let active = self.capture.path == path
                call.resolve(["frames": size / 2, "level": self.capture.level,
                    "state": active ? (self.capture.engine.isRunning ? "recording" : "paused") : "stopped"])
            } catch { call.reject(error.localizedDescription) }
        }
    }

    @objc func read(_ call: CAPPluginCall) {
        do {
            guard let start = call.getInt("start"), start >= 0, let count = call.getInt("length"),
                  (1...240000).contains(count) else { call.reject("Invalid range"); return }
            let handle = try FileHandle(forReadingFrom: url(call))
            defer { try? handle.close() }
            try handle.seek(toOffset: UInt64(start) * 2)
            guard let data = try handle.read(upToCount: count * 2), data.count == count * 2 else {
                call.reject("Incomplete audio"); return
            }
            call.resolve(["data": data.base64EncodedString()])
        } catch { call.reject(error.localizedDescription) }
    }

    @objc func remove(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            do {
                let file = try self.url(call)
                guard self.capture.path != file else { call.reject("Stop recording first"); return }
                if FileManager.default.fileExists(atPath: file.path) { try FileManager.default.removeItem(at: file) }
                call.resolve()
            } catch { call.reject(error.localizedDescription) }
        }
    }
}

private final class VoiceCapture {
    static let shared = VoiceCapture()
    let engine = AVAudioEngine()
    private let queue = DispatchQueue(label: "hybrid.recording")
    private var peak = 0.0
    private var file: FileHandle?
    private(set) var path: URL?
    var level: Double { queue.sync { peak } }

    func start(_ url: URL) throws {
        guard path == nil else { throw CocoaError(.fileWriteFileExists) }
        let session = AVAudioSession.sharedInstance()
        try session.setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker])
        try session.setActive(true)
        do {
            let input = engine.inputNode
            let source = input.outputFormat(forBus: 0)
            guard source.sampleRate > 0, source.channelCount > 0,
                  let format = AVAudioFormat(commonFormat: .pcmFormatInt16, sampleRate: 16000, channels: 1, interleaved: false),
                  let converter = AVAudioConverter(from: source, to: format) else {
                throw CocoaError(.fileWriteUnknown)
            }
            try Data().write(to: url, options: [.withoutOverwriting, .completeFileProtectionUnlessOpen])
            let handle = try FileHandle(forWritingTo: url)
            file = handle
            path = url
            input.installTap(onBus: 0, bufferSize: 1024, format: source) { [weak self] buffer, _ in
                guard let self else { return }
                let capacity = AVAudioFrameCount(ceil(Double(buffer.frameLength) * 16000 / source.sampleRate)) + 32
                guard let output = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: capacity) else { return }
                var consumed = false
                var error: NSError?
                converter.convert(to: output, error: &error) { _, status in
                    if consumed { status.pointee = .noDataNow; return nil }
                    consumed = true
                    status.pointee = .haveData
                    return buffer
                }
                guard error == nil, let samples = output.int16ChannelData?[0] else {
                    DispatchQueue.main.async { if self.path == url { self.stop() } }
                    return
                }
                let data = Data(bytes: samples, count: Int(output.frameLength) * 2)
                self.queue.async {
                    guard self.file === handle else { return }
                    do {
                        try handle.write(contentsOf: data)
                        self.peak = data.withUnsafeBytes { bytes in
                            bytes.bindMemory(to: Int16.self).reduce(0.0) { max($0, abs(Double($1)) / 32768) }
                        }
                    } catch {
                        DispatchQueue.main.async { if self.path == url { self.stop() } }
                    }
                }
            }
            try engine.start()
        } catch {
            stop()
            throw error
        }
    }

    func stop() {
        engine.stop()
        if path != nil { engine.inputNode.removeTap(onBus: 0) }
        queue.sync {
            try? file?.synchronize()
            try? file?.close()
            file = nil
        }
        path = nil
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }
}
