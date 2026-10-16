// Re-encodes a clip for use as a muted web background video: H.264 High, target bitrate, no audio,
// plus a JPEG poster of one frame. macOS AVFoundation only (no ffmpeg on this Mac).
// Usage: swift encode_web.swift <in.mp4> <out.mp4> <poster.jpg> [width=1920] [kbps=4500] [posterSec=0]
import AVFoundation
import AppKit

let args = CommandLine.arguments
guard args.count >= 4 else { print("usage: encode_web.swift in out poster [width] [kbps] [posterSec]"); exit(2) }
let inURL = URL(fileURLWithPath: args[1]), outURL = URL(fileURLWithPath: args[2]), posterURL = URL(fileURLWithPath: args[3])
let targetW = args.count > 4 ? Int(args[4])! : 1920
let kbps = args.count > 5 ? Int(args[5])! : 4500
let posterSec = args.count > 6 ? Double(args[6])! : 0

let asset = AVURLAsset(url: inURL)
guard let track = asset.tracks(withMediaType: .video).first else { print("no video track"); exit(1) }
let natural = track.naturalSize.applying(track.preferredTransform)
let srcW = abs(natural.width), srcH = abs(natural.height)
let outW = min(targetW, Int(srcW)), outH = Int((Double(outW) * Double(srcH) / Double(srcW)).rounded(.down)) & ~1

try? FileManager.default.removeItem(at: outURL)
let reader = try! AVAssetReader(asset: asset)
let readerOut = AVAssetReaderTrackOutput(track: track, outputSettings: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA])
reader.add(readerOut)
let writer = try! AVAssetWriter(outputURL: outURL, fileType: .mp4)
let settings: [String: Any] = [
  AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: outW, AVVideoHeightKey: outH,
  AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: kbps * 1000, AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
                                    AVVideoMaxKeyFrameIntervalKey: 48, AVVideoAllowFrameReorderingKey: true] as [String: Any],
]
let writerIn = AVAssetWriterInput(mediaType: .video, outputSettings: settings)
writerIn.transform = track.preferredTransform
let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: writerIn, sourcePixelBufferAttributes: nil)
writer.add(writerIn); writer.shouldOptimizeForNetworkUse = true
writer.startWriting(); reader.startReading(); writer.startSession(atSourceTime: .zero)

let ciContext = CIContext()
let scale = Double(outW) / Double(srcW)
var pool: CVPixelBufferPool?
let poolAttrs: [String: Any] = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA, kCVPixelBufferWidthKey as String: outW, kCVPixelBufferHeightKey as String: outH]
CVPixelBufferPoolCreate(nil, nil, poolAttrs as CFDictionary, &pool)

let group = DispatchGroup(); group.enter()
let queue = DispatchQueue(label: "enc")
var frames = 0
writerIn.requestMediaDataWhenReady(on: queue) {
  while writerIn.isReadyForMoreMediaData {
    guard let sample = readerOut.copyNextSampleBuffer(), let pb = CMSampleBufferGetImageBuffer(sample) else {
      writerIn.markAsFinished(); writer.finishWriting { group.leave() }; return
    }
    let pts = CMSampleBufferGetPresentationTimeStamp(sample)
    if scale >= 0.999 { adaptor.append(pb, withPresentationTime: pts) }
    else {
      var outPB: CVPixelBuffer?; CVPixelBufferPoolCreatePixelBuffer(nil, pool!, &outPB)
      let img = CIImage(cvPixelBuffer: pb).transformed(by: CGAffineTransform(scaleX: scale, y: scale))
      ciContext.render(img, to: outPB!); adaptor.append(outPB!, withPresentationTime: pts)
    }
    frames += 1
  }
}
group.wait()
if writer.status != .completed { print("writer failed: \(String(describing: writer.error))"); exit(1) }

let gen = AVAssetImageGenerator(asset: asset); gen.appliesPreferredTrackTransform = true
gen.requestedTimeToleranceBefore = .zero; gen.requestedTimeToleranceAfter = .zero
gen.maximumSize = CGSize(width: outW, height: outH)
let cg = try! gen.copyCGImage(at: CMTime(seconds: posterSec, preferredTimescale: 600), actualTime: nil)
let rep = NSBitmapImageRep(cgImage: cg)
let jpg = rep.representation(using: .jpeg, properties: [.compressionFactor: 0.84])!
try! jpg.write(to: posterURL)
let bytes = (try? FileManager.default.attributesOfItem(atPath: outURL.path)[.size] as? Int) ?? 0
print("ok \(outURL.lastPathComponent) \(outW)x\(outH) \(frames) frames \(bytes) bytes; poster \(posterURL.lastPathComponent) \(jpg.count) bytes")
