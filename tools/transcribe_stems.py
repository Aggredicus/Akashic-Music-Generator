#!/usr/bin/env python3
"""Local neural stem transcription for Akashic. No server or audio upload.
Requires FFmpeg, Spotify Basic Pitch and (for separation) Demucs.
The JSON bundle contains estimated pitched notes only; original per-stem MIDI
retains Basic Pitch pitch bends. Drums are audio-only in this workflow.
"""
import argparse
import importlib.metadata as md
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile
import wave

SCHEMA = "akashic-transcription-1"
PROGS = {"vocals": (54, "Lead"), "bass": (33, "Bass"),
         "other": (0, "Accompaniment"), "piano": (0, "Accompaniment"),
         "guitar": (24, "Accompaniment"), "mix": (0, "Lead")}

def run(args, timeout):
    subprocess.run([str(a) for a in args], check=True, timeout=timeout)

def extract(source, out, start, duration):
    run(["ffmpeg", "-nostdin", "-v", "error", "-n", "-ss", start,
         "-i", source, "-map", "0:a:0", "-t", duration, "-vn",
         "-ac", "2", "-ar", "44100", "-c:a", "pcm_s16le", out], 180)

def notes_from_midi(midi, duration):
    notes = []
    for inst in midi.instruments:
        if inst.is_drum:
            continue
        for n in inst.notes:
            a, b = max(0., float(n.start)), min(duration, float(n.end))
            if not all(map(math.isfinite, (a, b))) or b-a < .01:
                continue
            if not 0 <= n.pitch <= 127 or not 1 <= n.velocity <= 127:
                continue
            notes.append({"midi": int(n.pitch), "start": round(a, 6),
                          "duration": round(b-a, 6), "velocity": int(n.velocity)})
    return sorted(notes, key=lambda n: (n["start"], n["midi"]))

def make_bundle(title, duration, method, tracks):
    if not 0 < duration <= 180 or not 1 <= len(tracks) <= 8:
        raise ValueError("Bundle bounds exceeded or no pitched tracks detected")
    if sum(len(t["notes"]) for t in tracks) > 12000:
        raise ValueError("Too many note events; shorten the excerpt")
    return {"version": SCHEMA, "title": title[:160], "duration": duration,
            "method": method, "tracks": tracks}

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("input", type=Path, help="Local audio or screen-recording video")
    p.add_argument("output", type=Path, help="New output directory (must not exist)")
    p.add_argument("--start", type=float, default=0)
    p.add_argument("--duration", type=float, default=60)
    p.add_argument("--mode", choices=["separate", "mix"], default="separate")
    p.add_argument("--model", choices=["htdemucs", "htdemucs_ft", "htdemucs_6s"], default="htdemucs")
    p.add_argument("--device", choices=["cpu", "cuda"], default="cpu")
    p.add_argument("--self-test", action="store_true")
    args = p.parse_args()
    if args.self_test:
        from types import SimpleNamespace as S
        notes = notes_from_midi(S(instruments=[S(is_drum=False, notes=[S(pitch=60, start=.1, end=.6, velocity=80), S(pitch=64, start=.1, end=.6, velocity=75)])]), 1)
        b = make_bundle("test", 1, "neural-mix", [{"name":"mix", "program":0, "part":"Lead", "notes":notes}])
        assert len(b["tracks"][0]["notes"]) == 2 and b["tracks"][0]["notes"][0]["duration"] == .5
        print("Bundle conversion self-test passed; no neural inference performed.")
        return
    if not math.isfinite(args.start) or args.start < 0 or not math.isfinite(args.duration) or not .2 <= args.duration <= 180:
        p.error("Start must be nonnegative; duration must be 0.2–180 seconds")
    source = args.input.expanduser().resolve(strict=True)
    if not source.is_file():
        p.error("Input must be a file")
    # Import only after validating the CLI. No model/service fallback.
    from basic_pitch.inference import predict, Model
    from basic_pitch import ICASSP_2022_MODEL_PATH
    model = Model(ICASSP_2022_MODEL_PATH)
    output = args.output.expanduser().resolve()
    output.mkdir(parents=True, exist_ok=False)
    with tempfile.TemporaryDirectory(prefix="akashic-transcribe-") as tmp:
        work = Path(tmp)
        mix = work / "excerpt.wav"
        extract(source, mix, args.start, args.duration)
        with wave.open(str(mix), 'rb') as wav:
            actual_duration = wav.getnframes() / wav.getframerate()
        if actual_duration < .2:
            raise ValueError('No usable audio in the requested excerpt')
        if args.mode == "separate":
            run([sys.executable, "-m", "demucs", "-n", args.model, "-d", args.device, "-o", output / "stems", mix], 1800)
            root = output / "stems" / args.model / "excerpt"
            sources = [(k, root / (k + ".wav")) for k in ("vocals", "bass", "other", "piano", "guitar") if (root / (k + ".wav")).is_file()]
            method = "neural-separated"
        else:
            sources = [("mix", mix)]
            method = "neural-mix"
        tracks, empty = [], []
        for name, path in sources:
            print(f"Transcribing {name} locally...", flush=True)
            _, midi, _ = predict(str(path), model)
            notes = notes_from_midi(midi, actual_duration)
            if not notes:
                empty.append(name)
                continue
            program, part = PROGS[name]
            # Keep the model's native MIDI, including bends, separately.
            midi.write(str(output / (name + ".mid")))
            tracks.append({"name":name, "program":program, "part":part, "notes":notes})
        bundle = make_bundle(source.name, actual_duration, method, tracks)
        (output / "akashic-transcription.json").write_text(json.dumps(bundle, ensure_ascii=False, indent=2), encoding="utf-8")
        versions = {k: md.version(k) for k in ["basic-pitch"] + (["demucs"] if args.mode == "separate" else [])}
        (output / "provenance.json").write_text(json.dumps({"models":versions,"separation_model":args.model if args.mode=="separate" else None,"start":args.start,"duration":actual_duration,"empty_pitched_stems":empty,"drums":"audio only; not transcribed","bundle_pitch_bends":"not included; see native stem MIDI"},indent=2),encoding="utf-8")
    print(f"Saved {len(tracks)} pitched tracks. Load akashic-transcription.json in Akashic. Review estimates before use.")

if __name__ == "__main__":
    main()
