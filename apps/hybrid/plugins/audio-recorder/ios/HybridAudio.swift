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

    static func url(_ call: CAPPluginCall) throws -> URL {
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
            self.capture.work.async {
                do {
                    try self.capture.start(try Self.url(call))
                    call.resolve()
                } catch { call.reject(error.localizedDescription) }
            }
        }
    }

    @objc func stop(_ call: CAPPluginCall) {
        capture.work.async { self.capture.stop { call.resolve() } }
    }

    @objc func pause(_ call: CAPPluginCall) {
        capture.work.async { self.capture.engine.pause(); call.resolve() }
    }

    @objc func resume(_ call: CAPPluginCall) {
        capture.work.async {
            do {
                try AVAudioSession.sharedInstance().setActive(true)
                try self.capture.engine.start()
                call.resolve()
            } catch { call.reject(error.localizedDescription) }
        }
    }

    @objc func status(_ call: CAPPluginCall) {
        capture.work.async {
            do {
                let path = try Self.url(call)
                guard self.capture.path == path else {
                    let size = (try? path.resourceValues(forKeys: [.fileSizeKey]).fileSize) ?? 0
                    call.resolve(["frames": size / 2, "state": "stopped",
                        "wave": ["from": 0, "peaks": [Double]()] as [String: Any]])
                    return
                }
                call.resolve(["frames": self.capture.frames,
                    "state": self.capture.engine.isRunning ? "recording" : "paused",
                    "wave": ["from": self.capture.loudness.from, "peaks": self.capture.loudness.peaks] as [String: Any]])
            } catch { call.reject(error.localizedDescription) }
        }
    }

    @objc func read(_ call: CAPPluginCall) {
        do {
            guard let start = call.getInt("start"), start >= 0, let count = call.getInt("length"),
                  (1...480000).contains(count) else { call.reject("Invalid range"); return }
            let handle = try FileHandle(forReadingFrom: Self.url(call))
            defer { try? handle.close() }
            try handle.seek(toOffset: UInt64(start) * 2)
            guard let data = try handle.read(upToCount: count * 2), data.count == count * 2 else {
                call.reject("Incomplete audio"); return
            }
            call.resolve(["data": data.base64EncodedString()])
        } catch { call.reject(error.localizedDescription) }
    }

    @objc func remove(_ call: CAPPluginCall) {
        capture.work.async {
            do {
                let file = try Self.url(call)
                guard self.capture.path != file else { call.reject("Stop recording first"); return }
                if FileManager.default.fileExists(atPath: file.path) { try FileManager.default.removeItem(at: file) }
                call.resolve()
            } catch { call.reject(error.localizedDescription) }
        }
    }
}

private struct Loudness {
    static let block = 800
    static let most = 40
    private(set) var from = 0
    private(set) var peaks: [Double] = []
    private var peak = 0
    private var filled = 0

    mutating func add(_ samples: UnsafeBufferPointer<Int16>) {
        for sample in samples {
            peak = max(peak, abs(Int(sample)))
            filled += 1
            guard filled == Self.block else { continue }
            peaks.append(Double(peak) / 32768)
            peak = 0
            filled = 0
            guard peaks.count > Self.most else { continue }
            peaks.removeFirst()
            from += 1
        }
    }
}

private final class VoiceCapture {
    static let shared = VoiceCapture()
    let engine = AVAudioEngine()
    let work = DispatchQueue(label: "hybrid.recording", qos: .userInitiated)
    private(set) var loudness = Loudness()
    private(set) var frames = 0
    private var file: FileHandle?
    private(set) var path: URL?

    func start(_ url: URL) throws {
        guard path == nil else { throw CocoaError(.fileWriteFileExists) }
        let session = AVAudioSession.sharedInstance()
        try session.setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker])
        try session.setAllowHapticsAndSystemSoundsDuringRecording(true)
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
            frames = 0
            loudness = Loudness()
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
                    self.work.async { if self.path == url { self.stop() } }
                    return
                }
                let data = Data(bytes: samples, count: Int(output.frameLength) * 2)
                self.work.async {
                    guard self.file === handle else { return }
                    do {
                        try handle.write(contentsOf: data)
                        self.frames += data.count / 2
                        data.withUnsafeBytes { self.loudness.add($0.bindMemory(to: Int16.self)) }
                    } catch {
                        self.work.async { if self.path == url { self.stop() } }
                    }
                }
            }
            try engine.start()
        } catch {
            stop()
            throw error
        }
    }

    func stop(_ done: @escaping () -> Void = {}) {
        engine.stop()
        if path != nil { engine.inputNode.removeTap(onBus: 0) }
        work.async {
            try? self.file?.synchronize()
            try? self.file?.close()
            self.file = nil
            self.path = nil
            done()
            try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        }
    }
}
