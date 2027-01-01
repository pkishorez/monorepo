import AVFoundation
import Capacitor
import Foundation

@objc(VoicePlugin)
public class VoicePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "VoicePlugin"
    public let jsName = "KestackVoice"
    public let pluginMethods: [CAPPluginMethod] = [
        "start", "pause", "resume", "stop", "status", "read", "remove", "warm", "hear", "close",
    ].map { CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise) }

    private static let mostAtOnce = 480_000

    private let capture = Capture.shared
    private let speech = appleSpeech()

    @objc func start(_ call: CAPPluginCall) {
        AVAudioSession.sharedInstance().requestRecordPermission { granted in
            guard granted else { return call.reject("The microphone is not allowed.", "Refused") }
            self.record(call) {
                guard !self.capture.isBusy else {
                    return call.reject("Something else is being recorded.", "Busy")
                }
                try self.capture.start(try Self.sound(call))
                call.resolve()
            }
        }
    }

    @objc func pause(_ call: CAPPluginCall) {
        record(call) { self.capture.pause(); call.resolve() }
    }

    @objc func resume(_ call: CAPPluginCall) {
        record(call) { try self.capture.resume(); call.resolve() }
    }

    @objc func stop(_ call: CAPPluginCall) {
        record(call) { self.capture.stop { call.resolve() } }
    }

    @objc func status(_ call: CAPPluginCall) {
        record(call) { call.resolve(self.capture.status(of: try Self.sound(call))) }
    }

    @objc func read(_ call: CAPPluginCall) {
        do {
            guard let start = call.getInt("start"), start >= 0,
                  let length = call.getInt("length"), (1...Self.mostAtOnce).contains(length) else {
                return call.reject("There is no such sound.", "Failed")
            }
            let file = try FileHandle(forReadingFrom: Self.sound(call))
            defer { try? file.close() }
            call.resolve(["data": try file.sound(from: start, count: length).base64EncodedString()])
        } catch { Self.reject(call, error) }
    }

    @objc func remove(_ call: CAPPluginCall) {
        record(call) {
            let file = try Self.sound(call)
            guard self.capture.path != file else { return call.reject("Stop the recording first.", "Busy") }
            if FileManager.default.fileExists(atPath: file.path) { try FileManager.default.removeItem(at: file) }
            call.resolve()
        }
    }

    @objc func warm(_ call: CAPPluginCall) {
        listen(call) { speech in
            try await speech.install(self.tell)
            return [:]
        }
    }

    @objc func hear(_ call: CAPPluginCall) {
        guard let from = call.getInt("from"), let to = call.getInt("to"), 0 <= from, from <= to else {
            return call.reject("There is no such sound.", "Failed")
        }
        let isFirst = call.getBool("isFirst", false)
        let isLast = call.getBool("isLast", false)
        listen(call) { speech in
            if isFirst {
                try await speech.install(self.tell)
                try await speech.open(try Self.sound(call))
            }
            let (words, draft) = try await speech.hear(from: from, to: to, isLast: isLast)
            return ["words": words.map(\.json), "draft": draft.map(\.json)]
        }
    }

    @objc func close(_ call: CAPPluginCall) {
        listen(call) { speech in
            await speech.close()
            return [:]
        }
    }

    private func tell(_ percent: Int) {
        notifyListeners("preparing", data: ["percent": percent])
    }

    private func record(_ call: CAPPluginCall, _ work: @escaping () throws -> Void) {
        capture.queue.async {
            do { try work() } catch { Self.reject(call, error) }
        }
    }

    private func listen(_ call: CAPPluginCall, _ work: @escaping (SpeechEngine) async throws -> [String: Any]) {
        guard let speech else { return call.reject("This iPhone has no speech engine of its own.", "Failed") }
        Task(priority: .userInitiated) {
            do { call.resolve(try await work(speech)) } catch { Self.reject(call, error) }
        }
    }

    private static func reject(_ call: CAPPluginCall, _ error: Error) {
        call.reject(error.localizedDescription, "Failed")
    }

    private static func sound(_ call: CAPPluginCall) throws -> URL {
        guard let id = call.getString("id"), UUID(uuidString: id) != nil else {
            throw CocoaError(.fileReadInvalidFileName)
        }
        var folder = try FileManager.default
            .url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
            .appendingPathComponent("kestack-voice")
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try folder.setResourceValues(values)
        return folder.appendingPathComponent(id + ".pcm")
    }
}

extension FileHandle {
    func sound(from start: Int, count: Int) throws -> Data {
        try seek(toOffset: UInt64(start) * 2)
        guard let data = try read(upToCount: count * 2), data.count == count * 2 else {
            throw CocoaError(.fileReadCorruptFile)
        }
        return data
    }
}
