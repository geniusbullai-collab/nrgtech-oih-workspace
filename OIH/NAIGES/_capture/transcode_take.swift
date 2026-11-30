// Prepares an avatar training take for HeyGen: optional trim, scale so the long edge is 1920,
// H.264 at a target bitrate, audio passed through untouched (the twin needs her real voice).
// Rotation from the phone is baked into the pixels. macOS AVFoundation only (no ffmpeg here).
// Usage: transcode_take <in.mov> <out.mp4> [startSec=0] [endSec=0(=end)] [kbps=8000] [maxLongEdge=1920] [cropX cropY cropW cropH]
// The optional crop is in upright source pixels (after the phone rotation is applied); it keeps the
// crop's aspect ratio and scales so the long edge is maxLongEdge.
import Foundation
import AVFoundation
import CoreGraphics

let a = CommandLine.arguments
guard a.count >= 3 else { print("usage: transcode_take.swift in out [startSec] [endSec] [kbps] [maxLongEdge]"); exit(2) }
let inURL = URL(fileURLWithPath: a[1]), outURL = URL(fileURLWithPath: a[2])
let startSec = a.count > 3 ? Double(a[3])! : 0
let endSec = a.count > 4 ? Double(a[4])! : 0
let kbps = a.count > 5 ? Int(a[5])! : 8000
let maxEdge = a.count > 6 ? Int(a[6])! : 1920

let asset = AVURLAsset(url: inURL)
// Load the metadata before touching tracks/duration: the synchronous accessors can come back empty
// on a file that has not finished loading, which showed up as a spurious "no video track".
let loadSem = DispatchSemaphore(value: 0)
asset.loadValuesAsynchronously(forKeys: ["tracks", "duration"]) { loadSem.signal() }
loadSem.wait()
guard FileManager.default.fileExists(atPath: inURL.path) else { print("FAILED: input file not found: \(inURL.path)"); exit(1) }
guard let vTrack = asset.tracks(withMediaType: .video).first else { print("FAILED: no video track in \(inURL.lastPathComponent)"); exit(1) }
let aTrack = asset.tracks(withMediaType: .audio).first
let dur = CMTimeGetSeconds(asset.duration)
let end = endSec > 0 ? min(endSec, dur) : dur
let range = CMTimeRange(start: CMTime(seconds: startSec, preferredTimescale: 600), end: CMTime(seconds: end, preferredTimescale: 600))

// Upright size, then cap the long edge.
let t = vTrack.preferredTransform
let srcRect = CGRect(origin: .zero, size: vTrack.naturalSize).applying(t)
let uprightW = abs(srcRect.width), uprightH = abs(srcRect.height)
var cropX: CGFloat = 0, cropY: CGFloat = 0, srcW = uprightW, srcH = uprightH
if a.count > 10, let cx = Double(a[7]), let cy = Double(a[8]), let cw = Double(a[9]), let ch = Double(a[10]), cw > 0, ch > 0 {
  cropX = CGFloat(cx); cropY = CGFloat(cy); srcW = min(CGFloat(cw), uprightW - cropX); srcH = min(CGFloat(ch), uprightH - cropY)
}
let scale = min(1.0, CGFloat(maxEdge) / max(srcW, srcH))
let outW = Int((srcW * scale).rounded(.down)) & ~1, outH = Int((srcH * scale).rounded(.down)) & ~1

// Let AVFoundation rotate, crop and scale through a video composition.
var fix = t
fix.tx -= srcRect.origin.x; fix.ty -= srcRect.origin.y
let full = fix.concatenating(CGAffineTransform(translationX: -cropX, y: -cropY)).concatenating(CGAffineTransform(scaleX: CGFloat(outW) / srcW, y: CGFloat(outH) / srcH))
let comp = AVMutableVideoComposition()
comp.renderSize = CGSize(width: outW, height: outH)
let fps = vTrack.nominalFrameRate > 0 ? vTrack.nominalFrameRate : 30
comp.frameDuration = CMTime(value: 1, timescale: CMTimeScale(fps.rounded()))
let instr = AVMutableVideoCompositionInstruction()
instr.timeRange = CMTimeRange(start: .zero, duration: asset.duration)
let layer = AVMutableVideoCompositionLayerInstruction(assetTrack: vTrack)
layer.setTransform(full, at: .zero)
instr.layerInstructions = [layer]
comp.instructions = [instr]

try? FileManager.default.removeItem(at: outURL)
let reader = try! AVAssetReader(asset: asset)
reader.timeRange = range
let vOut = AVAssetReaderVideoCompositionOutput(videoTracks: [vTrack], videoSettings: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA])
vOut.videoComposition = comp
reader.add(vOut)
var aOut: AVAssetReaderTrackOutput? = nil
if let at = aTrack { let o = AVAssetReaderTrackOutput(track: at, outputSettings: nil); reader.add(o); aOut = o }

let writer = try! AVAssetWriter(outputURL: outURL, fileType: .mp4)
let vSettings: [String: Any] = [
  AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: outW, AVVideoHeightKey: outH,
  AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: kbps * 1000, AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
                                    AVVideoMaxKeyFrameIntervalKey: 60, AVVideoAllowFrameReorderingKey: true] as [String: Any],
]
let vIn = AVAssetWriterInput(mediaType: .video, outputSettings: vSettings)
vIn.expectsMediaDataInRealTime = false
writer.add(vIn)
var aIn: AVAssetWriterInput? = nil
if aOut != nil, let at = aTrack, let fmt = at.formatDescriptions.first {
  // Passthrough into an .mp4 needs the source format as a hint.
  let i = AVAssetWriterInput(mediaType: .audio, outputSettings: nil, sourceFormatHint: (fmt as! CMFormatDescription))
  i.expectsMediaDataInRealTime = false; writer.add(i); aIn = i
}

guard writer.startWriting() else { print("writer failed:", writer.error?.localizedDescription ?? "?"); exit(1) }
guard reader.startReading() else { print("reader failed:", reader.error?.localizedDescription ?? "?"); exit(1) }
writer.startSession(atSourceTime: range.start)
let group = DispatchGroup()
var frames = 0
group.enter()
vIn.requestMediaDataWhenReady(on: DispatchQueue(label: "v")) {
  while vIn.isReadyForMoreMediaData {
    guard let sb = vOut.copyNextSampleBuffer() else { vIn.markAsFinished(); group.leave(); return }
    vIn.append(sb); frames += 1
  }
}
if let ai = aIn, let ao = aOut {
  group.enter()
  ai.requestMediaDataWhenReady(on: DispatchQueue(label: "a")) {
    while ai.isReadyForMoreMediaData {
      guard let sb = ao.copyNextSampleBuffer() else { ai.markAsFinished(); group.leave(); return }
      ai.append(sb)
    }
  }
}
group.wait()
let done = DispatchSemaphore(value: 0)
writer.finishWriting { done.signal() }
done.wait()
if writer.status != .completed { print("FAILED:", writer.error?.localizedDescription ?? "unknown"); exit(1) }
let bytes = (try? FileManager.default.attributesOfItem(atPath: outURL.path)[.size] as? Int) ?? 0
print("ok \(outW)x\(outH) \(frames) frames \(String(format: "%.1f", end - startSec)) s -> \(bytes / 1_000_000) MB (\(kbps) kbps video, audio passthrough)")
