// Splits a voice-session recording into ElevenLabs-sized chunks: AAC/M4A, mono-preserving, 10-minute
// pieces (each well under 10 MB). No processing of the sound itself — ElevenLabs gets the raw take.
// macOS AVFoundation only (no ffmpeg on this Mac).
// Usage: swift voice_chunks.swift <in.m4a|.wav|.mov> <outDir> <prefix> [chunkMinutes=10]
import AVFoundation

let a = CommandLine.arguments
guard a.count >= 4 else { print("usage: voice_chunks.swift in outDir prefix [chunkMinutes]"); exit(2) }
let inURL = URL(fileURLWithPath: a[1]), outDir = URL(fileURLWithPath: a[2]), prefix = a[3]
let chunk = a.count > 4 ? Double(a[4])! * 60 : 600
try? FileManager.default.createDirectory(at: outDir, withIntermediateDirectories: true)
let asset = AVURLAsset(url: inURL)
// Load the metadata before touching tracks/duration: the synchronous accessors can come back empty
// on a file that has not finished loading, which showed up as a spurious "no video track".
let loadSem = DispatchSemaphore(value: 0)
asset.loadValuesAsynchronously(forKeys: ["tracks", "duration"]) { loadSem.signal() }
loadSem.wait()
guard let track = asset.tracks(withMediaType: .audio).first else { print("no audio"); exit(1) }
// Some downloaded files carry a wrong container duration; the track's own range is the truth.
let dur = min(CMTimeGetSeconds(asset.duration), CMTimeGetSeconds(track.timeRange.end))
guard dur > 0 else { print("empty audio"); exit(1) }
var start = 0.0, n = 0
while start < dur - 1 {
  let end = min(dur, start + chunk)
  let out = outDir.appendingPathComponent(String(format: "%@-%02d.m4a", prefix, n + 1))
  try? FileManager.default.removeItem(at: out)
  guard let ex = AVAssetExportSession(asset: asset, presetName: AVAssetExportPresetAppleM4A) else { print("export unavailable"); exit(1) }
  ex.outputURL = out; ex.outputFileType = .m4a
  ex.timeRange = CMTimeRange(start: CMTime(seconds: start, preferredTimescale: 600), end: CMTime(seconds: end, preferredTimescale: 600))
  let sem = DispatchSemaphore(value: 0)
  ex.exportAsynchronously { sem.signal() }
  sem.wait()
  if ex.status != .completed { print("FAILED chunk \(n + 1):", ex.error?.localizedDescription ?? "unknown"); exit(1) }
  let bytes = (try? FileManager.default.attributesOfItem(atPath: out.path)[.size] as? Int) ?? 0
  if bytes < 20_000 { try? FileManager.default.removeItem(at: out); print("dropped empty tail chunk"); break }
  print(String(format: "%@  %.1f–%.1f min  %d MB", out.lastPathComponent, start / 60, end / 60, bytes / 1_000_000))
  start = end; n += 1
}
print("done: \(n) chunks, \(String(format: "%.1f", dur / 60)) minutes total")
