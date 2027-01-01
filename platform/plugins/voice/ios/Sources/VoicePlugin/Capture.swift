import AVFoundation

final class Capture {
    static let shared = Capture()
    static let format = AVAudioFormat(
        commonFormat: .pcmFormatInt16, sampleRate: 16000, channels: 1, interleaved: true)!

    let queue = DispatchQueue(label: "kestack.voice", qos: .userInitiated)
    private(set) var path: URL?
    private let engine = AVAudioEngine()
    private var file: FileHandle?
    private var loudness = Loudness()
    private var isPaused = false

    private init() {
        let center = NotificationCenter.default
        center.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: nil) {
            [weak self] told in
            let kind = told.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt
            guard let self, kind == AVAudioSession.InterruptionType.began.rawValue else { return }
            self.queue.async { self.pause() }
        }
        center.addObserver(forName: .AVAudioEngineConfigurationChange, object: engine, queue: nil) {
            [weak self] _ in
            guard let self else { return }
            self.queue.async { self.listenAgain() }
        }
    }

    var isBusy: Bool { path != nil }

    func status(of sound: URL) -> [String: Any] {
        guard path == sound else {
            let size = (try? sound.resourceValues(forKeys: [.fileSizeKey]).fileSize) ?? 0
            return ["frames": size / 2, "state": "Stopped", "wave": Loudness().json]
        }
        listenAgain()
        return [
            "frames": loudness.frames,
            "state": isPaused ? "Paused" : "Recording",
            "wave": loudness.json,
        ]
    }

    func start(_ sound: URL) throws {
        let session = AVAudioSession.sharedInstance()
        try session.setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker])
        try session.setAllowHapticsAndSystemSoundsDuringRecording(true)
        do {
            try keep(in: sound)
            try listen()
        } catch {
            stop()
            throw error
        }
    }

    func pause() {
        isPaused = true
        engine.pause()
    }

    func resume() throws {
        guard isBusy else { throw CocoaError(.fileNoSuchFile) }
        try listen()
    }

    func stop(_ done: @escaping () -> Void = {}) {
        engine.stop()
        engine.inputNode.removeTap(onBus: 0)
        queue.async {
            try? self.file?.synchronize()
            try? self.file?.close()
            self.file = nil
            self.path = nil
            done()
            try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        }
    }

    private func keep(in sound: URL) throws {
        try Data().write(to: sound, options: [.withoutOverwriting, .completeFileProtectionUnlessOpen])
        file = try FileHandle(forWritingTo: sound)
        path = sound
        loudness = Loudness()
    }

    private func listen() throws {
        guard let file else { throw CocoaError(.fileNoSuchFile) }
        try AVAudioSession.sharedInstance().setActive(true)
        engine.stop()
        let input = engine.inputNode
        input.removeTap(onBus: 0)
        let source = input.outputFormat(forBus: 0)
        guard source.sampleRate > 0, source.channelCount > 0,
              let converter = AVAudioConverter(from: source, to: Self.format) else {
            throw CocoaError(.fileWriteUnknown)
        }
        input.installTap(onBus: 0, bufferSize: 1024, format: source) { [weak self] buffer, _ in
            guard let self else { return }
            let heard = Self.converted(buffer, with: converter)
            self.queue.async { self.keep(heard, in: file) }
        }
        try engine.start()
        isPaused = false
    }

    private func listenAgain() {
        guard isBusy, !isPaused, !engine.isRunning else { return }
        do { try listen() } catch { isPaused = true }
    }

    private func keep(_ heard: Data?, in handle: FileHandle) {
        guard file === handle else { return }
        do {
            guard let heard else { throw CocoaError(.fileWriteUnknown) }
            try handle.write(contentsOf: heard)
            heard.withUnsafeBytes { loudness.add($0.bindMemory(to: Int16.self)) }
        } catch { stop() }
    }

    private static func converted(_ buffer: AVAudioPCMBuffer, with converter: AVAudioConverter) -> Data? {
        let ratio = format.sampleRate / converter.inputFormat.sampleRate
        let capacity = AVAudioFrameCount(ceil(Double(buffer.frameLength) * ratio)) + 32
        guard let output = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: capacity) else { return nil }
        var isConsumed = false
        var error: NSError?
        converter.convert(to: output, error: &error) { _, status in
            status.pointee = isConsumed ? .noDataNow : .haveData
            defer { isConsumed = true }
            return isConsumed ? nil : buffer
        }
        guard error == nil, let samples = output.int16ChannelData?[0] else { return nil }
        return Data(bytes: samples, count: Int(output.frameLength) * 2)
    }
}

private struct Loudness {
    private static let block = 800
    private static let most = 40
    private(set) var frames = 0
    private var from = 0
    private var peaks: [Double] = []
    private var peak = 0
    private var filled = 0

    var json: [String: Any] { ["from": from, "peaks": peaks] }

    mutating func add(_ samples: UnsafeBufferPointer<Int16>) {
        frames += samples.count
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
