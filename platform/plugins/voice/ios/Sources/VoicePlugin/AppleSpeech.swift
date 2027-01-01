import AVFoundation
import Speech

protocol SpeechEngine: Sendable {
    func install(_ tell: @escaping (Int) -> Void) async throws
    func open(_ file: URL) async throws
    func hear(from: Int, to: Int, isLast: Bool) async throws -> (words: [SpokenWord], draft: [SpokenWord])
    func close() async
}

func appleSpeech() -> SpeechEngine? {
    guard #available(iOS 26.0, *), SpeechTranscriber.isAvailable else { return nil }
    return AppleSpeech()
}

struct SpokenWord {
    var text: String
    let atMs: Double
    var endMs: Double

    var json: [String: Any] { ["text": text, "atMs": atMs, "endMs": endMs] }

    @available(iOS 26.0, *)
    static func words(in text: AttributedString) -> [SpokenWord] {
        var words: [SpokenWord] = []
        var isOpen = false
        for run in text.runs {
            let part = String(text[run.range].characters)
            let letters = part.trimmingCharacters(in: .whitespacesAndNewlines)
            let joins = isOpen && part.first?.isWhitespace == false
            isOpen = part.last?.isWhitespace == false
            guard !letters.isEmpty, let range = run.audioTimeRange else { continue }
            if joins, let last = words.indices.last {
                words[last].text += letters
                words[last].endMs = range.end.seconds * 1000
            } else {
                words.append(SpokenWord(text: letters, atMs: range.start.seconds * 1000, endMs: range.end.seconds * 1000))
            }
        }
        return words
    }
}

@available(iOS 26.0, *)
private actor AppleSpeech: SpeechEngine {
    private struct Session {
        let audio: FileHandle
        let analyzer: SpeechAnalyzer
        let results: Task<Void, Error>
        var end: CMTime?
    }

    private var session: Session?
    private var installing: Task<Void, Error>?
    private var words: [SpokenWord] = []
    private var draft: [SpokenWord] = []

    private func transcriber() -> SpeechTranscriber {
        SpeechTranscriber(locale: Locale(identifier: "en-US"), transcriptionOptions: [],
                          reportingOptions: [.volatileResults, .fastResults], attributeOptions: [.audioTimeRange])
    }

    func install(_ tell: @escaping (Int) -> Void) async throws {
        let task = installing ?? Task {
            guard let request = try await AssetInventory.assetInstallationRequest(supporting: [transcriber()]) else { return }
            let watch = request.progress.observe(\.fractionCompleted) { now, _ in tell(Int(now.fractionCompleted * 100)) }
            defer { watch.invalidate(); tell(100) }
            try await request.downloadAndInstall()
        }
        installing = task
        do { try await task.value } catch {
            installing = nil
            throw error
        }
    }

    func open(_ file: URL) async throws {
        await close()
        let transcriber = transcriber()
        let analyzer = SpeechAnalyzer(modules: [transcriber],
                                      options: .init(priority: .userInitiated, modelRetention: .processLifetime))
        let audio = try FileHandle(forReadingFrom: file)
        try await analyzer.prepareToAnalyze(in: Capture.format)
        let results = Task {
            for try await result in transcriber.results { take(result) }
        }
        session = Session(audio: audio, analyzer: analyzer, results: results)
    }

    private func take(_ result: SpeechTranscriber.Result) {
        let heard = SpokenWord.words(in: result.text)
        if result.isFinal { words += heard }
        draft = result.isFinal ? [] : heard
    }

    func hear(from: Int, to: Int, isLast: Bool) async throws -> (words: [SpokenWord], draft: [SpokenWord]) {
        guard var now = session else { throw CocoaError(.fileReadUnknown) }
        if from < to {
            let sound = try buffer(now.audio, from: from, count: to - from)
            let input = AsyncStream { $0.yield(AnalyzerInput(buffer: sound)); $0.finish() }
            now.end = try await now.analyzer.analyzeSequence(input) ?? now.end
            session = now
        }
        if isLast {
            if let end = now.end {
                try await now.analyzer.finalizeAndFinish(through: end)
                try await now.results.value
            }
            let settled = words
            await close()
            return (settled, [])
        }
        defer { words = [] }
        return (words, draft)
    }

    func close() async {
        let old = session
        session = nil
        words = []
        draft = []
        guard let old else { return }
        old.results.cancel()
        try? old.audio.close()
        await old.analyzer.cancelAndFinishNow()
    }

    private func buffer(_ audio: FileHandle, from: Int, count: Int) throws -> AVAudioPCMBuffer {
        let data = try audio.sound(from: from, count: count)
        guard let buffer = AVAudioPCMBuffer(pcmFormat: Capture.format, frameCapacity: AVAudioFrameCount(count)),
              let samples = buffer.int16ChannelData?[0] else { throw CocoaError(.fileReadCorruptFile) }
        buffer.frameLength = AVAudioFrameCount(count)
        data.withUnsafeBytes { UnsafeMutableRawPointer(samples).copyMemory(from: $0.baseAddress!, byteCount: data.count) }
        return buffer
    }
}
