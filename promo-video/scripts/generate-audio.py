#!/usr/bin/env python3
"""
Synthesizes studio-quality, royalty-free (original CC0-equivalent) audio stems
for the 40-second HireLens ATS product promo video (120 BPM, 48 kHz stereo).

Exact timing (30 fps, 1200 frames = 40.000s):
  - Scene 1 (Hook):          0.0s –  5.0s (frames 0–150)
  - Scene 2 (Brand Reveal):  5.0s – 11.0s (frames 150–330)
  - Scene 3 (Guest Scan):   11.0s – 18.0s (frames 330–540)
  - Scene 4 (Bulk 50+):     18.0s – 26.0s (frames 540–780)
  - Scene 5 (Blind/Studio): 26.0s – 33.0s (frames 780–990)
  - Scene 6 (Outro/CTA):    33.0s – 40.0s (frames 990–1200)
"""
import math
import os
import random
import struct
import subprocess
import wave

SR = 48000
DUR = 40.0
N = int(SR * DUR)
OUT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "../public/audio"))
os.makedirs(OUT_DIR, exist_ok=True)


def clamp(x: float) -> float:
    return -1.0 if x < -1.0 else (1.0 if x > 1.0 else x)


def write_stereo_wav(path: str, left: list[float], right: list[float]) -> None:
    buf = bytearray(len(left) * 4)
    for i, (l, r) in enumerate(zip(left, right)):
        li = int(clamp(l) * 32767.0)
        ri = int(clamp(r) * 32767.0)
        struct.pack_into("<hh", buf, i * 4, li, ri)
    with wave.open(path, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(buf)


def polish_with_ffmpeg(raw_wav: str, final_wav: str, af: str) -> None:
    subprocess.run(
        [
            "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
            "-i", raw_wav, "-af", af, "-ar", str(SR), "-ac", "2", final_wav,
        ],
        check=True,
    )
    os.remove(raw_wav)


def add_tone(L, R, start_s, dur_s, freq, amp=0.1, pan=0.0, decay=4.0, harmonics=(1.0, 0.25)):
    s0 = max(0, int(start_s * SR))
    s1 = min(len(L), int((start_s + dur_s) * SR))
    gl = amp * math.sqrt(0.5 * (1.0 - pan))
    gr = amp * math.sqrt(0.5 * (1.0 + pan))
    two_pi = 2.0 * math.pi
    for i in range(s0, s1):
        t = (i - s0) / SR
        env = (1.0 - math.exp(-t * 140.0)) * math.exp(-t * decay)
        val = 0.0
        for h_idx, h_amp in enumerate(harmonics, start=1):
            val += h_amp * math.sin(two_pi * freq * h_idx * t)
        L[i] += val * env * gl
        R[i] += val * env * gr


def add_pad_chord(L, R, start_s, dur_s, freqs, amp=0.055, fade_in=0.35, fade_out=0.6):
    s0 = max(0, int(start_s * SR))
    s1 = min(len(L), int((start_s + dur_s) * SR))
    two_pi = 2.0 * math.pi
    count = max(1, len(freqs))
    for i in range(s0, s1):
        t = (i - s0) / SR
        env_in = min(1.0, t / fade_in) if fade_in > 0 else 1.0
        env_out = min(1.0, (dur_s - t) / fade_out) if fade_out > 0 else 1.0
        env = (env_in ** 1.3) * (env_out ** 1.6)
        sl = 0.0
        sr = 0.0
        for idx, f in enumerate(freqs):
            detune = 1.0 + (idx - (count - 1) / 2.0) * 0.0022
            phase = two_pi * f * detune * t
            # Warm analog-like filtered saw/sine blend
            w1 = math.sin(phase) + 0.22 * math.sin(phase * 2.0) + 0.07 * math.sin(phase * 3.0)
            w2 = math.sin(phase * 1.003 + 0.4) + 0.20 * math.sin(phase * 2.006)
            sl += w1
            sr += w2
        L[i] += (sl / count) * env * amp
        R[i] += (sr / count) * env * amp


def add_kick(L, R, start_s, amp=0.34, f0=122.0, f1=42.0, dur_s=0.28):
    s0 = max(0, int(start_s * SR))
    s1 = min(len(L), int((start_s + dur_s) * SR))
    phase = 0.0
    two_pi = 2.0 * math.pi
    for i in range(s0, s1):
        t = (i - s0) / SR
        freq = f1 + (f0 - f1) * math.exp(-t * 28.0)
        phase += two_pi * freq / SR
        env = (1.0 - math.exp(-t * 600.0)) * math.exp(-t * 11.5)
        v = math.sin(phase) * env * amp
        L[i] += v
        R[i] += v


def add_hat(L, R, start_s, amp=0.055, dur_s=0.055, rng=None, pan=0.15):
    rng = rng or random.Random(1)
    s0 = max(0, int(start_s * SR))
    s1 = min(len(L), int((start_s + dur_s) * SR))
    prev = 0.0
    gl = amp * (1.0 - pan * 0.4)
    gr = amp * (1.0 + pan * 0.4)
    for i in range(s0, s1):
        t = (i - s0) / SR
        n = rng.uniform(-1.0, 1.0)
        hp = n - prev  # crisp simple high-pass
        prev = n * 0.65
        env = math.exp(-t * 58.0)
        L[i] += hp * env * gl
        R[i] += hp * env * gr


def add_clap_rim(L, R, start_s, amp=0.09, rng=None):
    rng = rng or random.Random(2)
    s0 = max(0, int(start_s * SR))
    s1 = min(len(L), int((start_s + 0.14) * SR))
    prev = 0.0
    for i in range(s0, s1):
        t = (i - s0) / SR
        n = rng.uniform(-1.0, 1.0)
        bp = n - 0.55 * prev
        prev = n
        env = math.exp(-t * 28.0) + 0.4 * math.exp(-max(0.0, t - 0.012) * 35.0)
        tone = math.sin(2.0 * math.pi * 680.0 * t) * math.exp(-t * 52.0) * 0.35
        v = (bp * 0.65 + tone) * env * amp
        L[i] += v * 0.96
        R[i] += v * 1.04


def add_riser(L, R, start_s, dur_s, amp=0.14, f_start=120.0, f_end=980.0, rng=None):
    rng = rng or random.Random(3)
    s0 = max(0, int(start_s * SR))
    s1 = min(len(L), int((start_s + dur_s) * SR))
    phase = 0.0
    lp = 0.0
    for i in range(s0, s1):
        p = (i - s0) / max(1, (s1 - s0))
        env = (p ** 2.1) * (1.0 - max(0.0, (p - 0.94) / 0.06))
        freq = f_start * ((f_end / f_start) ** p)
        phase += 2.0 * math.pi * freq / SR
        noise = rng.uniform(-1.0, 1.0)
        alpha = 0.02 + 0.28 * p
        lp += alpha * (noise - lp)
        sig = (lp * 0.75 + math.sin(phase) * 0.30) * env * amp
        L[i] += sig * (0.9 + 0.1 * math.sin(p * 12.0))
        R[i] += sig * (0.9 - 0.1 * math.sin(p * 12.0))


def add_whoosh(L, R, start_s, dur_s=0.45, amp=0.18, direction=1.0, rng=None):
    rng = rng or random.Random(4)
    s0 = max(0, int(start_s * SR))
    s1 = min(len(L), int((start_s + dur_s) * SR))
    lp = 0.0
    for i in range(s0, s1):
        p = (i - s0) / max(1, (s1 - s0))
        env = math.sin(math.pi * p) ** 1.7
        noise = rng.uniform(-1.0, 1.0)
        alpha = 0.03 + 0.32 * math.sin(math.pi * p)
        lp += alpha * (noise - lp)
        pan = (-0.65 + 1.3 * p) * direction
        L[i] += lp * env * amp * math.sqrt(0.5 * (1.0 - pan))
        R[i] += lp * env * amp * math.sqrt(0.5 * (1.0 + pan))


def add_click(L, R, start_s, amp=0.22, pitch=1450.0, pan=0.0):
    s0 = max(0, int(start_s * SR))
    s1 = min(len(L), int((start_s + 0.035) * SR))
    gl = amp * math.sqrt(0.5 * (1.0 - pan))
    gr = amp * math.sqrt(0.5 * (1.0 + pan))
    for i in range(s0, s1):
        t = (i - s0) / SR
        v = (
            math.sin(2.0 * math.pi * pitch * t) * math.exp(-t * 170.0)
            + 0.45 * math.sin(2.0 * math.pi * pitch * 2.1 * t) * math.exp(-t * 260.0)
        )
        L[i] += v * gl
        R[i] += v * gr


def add_paper_tick(L, R, start_s, amp=0.14, pan=0.0, rng=None):
    rng = rng or random.Random(5)
    s0 = max(0, int(start_s * SR))
    s1 = min(len(L), int((start_s + 0.085) * SR))
    prev = 0.0
    gl = amp * math.sqrt(0.5 * (1.0 - pan))
    gr = amp * math.sqrt(0.5 * (1.0 + pan))
    for i in range(s0, s1):
        t = (i - s0) / SR
        n = rng.uniform(-1.0, 1.0)
        hp = n - 0.35 * prev
        prev = n
        env = math.exp(-t * 62.0) * (1.0 - math.exp(-t * 420.0))
        L[i] += hp * env * gl
        R[i] += hp * env * gr


def generate_bgm():
    L = [0.0] * N
    R = [0.0] * N
    rng = random.Random(42)

    # Chord progression in C major / A minor (modern crisp tech SaaS palette)
    # 2 bars (4.0s) per chord at 120 BPM (beat = 0.5s)
    chords = [
        # (start, dur, pad_freqs, bass_freq, arp_freqs)
        (0.0,  5.0, [220.0, 261.63, 329.63, 392.0], 55.00, [440.0, 523.25, 659.25, 783.99]),  # Am7 tension intro
        (5.0,  4.0, [174.61, 220.0, 261.63, 329.63], 43.65, [349.23, 440.0, 523.25, 659.25]), # Fmaj7
        (9.0,  4.0, [196.0, 246.94, 293.66, 392.0], 49.00, [392.0, 493.88, 587.33, 783.99]),  # G6
        (13.0, 4.0, [220.0, 261.63, 329.63, 392.0, 493.88], 55.00, [440.0, 523.25, 659.25, 987.77]), # Am9
        (17.0, 4.0, [174.61, 220.0, 261.63, 329.63], 43.65, [349.23, 523.25, 659.25, 880.0]), # Fmaj7
        (21.0, 4.0, [261.63, 329.63, 392.0, 493.88], 65.41, [523.25, 659.25, 783.99, 987.77]), # Cmaj7
        (25.0, 4.0, [196.0, 246.94, 293.66, 392.0], 49.00, [392.0, 493.88, 587.33, 783.99]),  # G6
        (29.0, 4.0, [174.61, 220.0, 261.63, 329.63], 43.65, [349.23, 440.0, 523.25, 659.25]), # Fmaj7
        (33.0, 7.0, [261.63, 329.63, 392.0, 493.88, 587.33], 65.41, [523.25, 659.25, 783.99, 987.77]), # Cmaj9 resolve
    ]

    for start, dur, freqs, bass, arp in chords:
        pad_amp = 0.048 if start < 5.0 else (0.068 if start < 33.0 else 0.075)
        add_pad_chord(L, R, start, dur, freqs, amp=pad_amp, fade_in=0.25, fade_out=1.8 if start >= 33.0 else 0.45)

        # Warm pulsing sub bass (8th-note feel in driving sections)
        if 5.0 <= start < 33.0:
            t = start
            step = 0.5
            while t < start + dur - 0.05:
                add_tone(L, R, t, 0.42, bass, amp=0.145, decay=4.6, harmonics=(1.0, 0.32))
                add_tone(L, R, t + 0.25, 0.20, bass * 2.0, amp=0.042, decay=8.0, harmonics=(1.0,))
                t += step
        elif start >= 33.0:
            add_tone(L, R, start, 6.2, bass, amp=0.15, decay=0.45, harmonics=(1.0, 0.18))
        else:
            # Intro subtle heartbeat bass
            t = 0.0
            while t < 4.5:
                add_tone(L, R, t, 0.45, bass, amp=0.095, decay=4.5, harmonics=(1.0, 0.2))
                t += 1.0

        # Glassy minimal synth plucks (subtle arpeggio)
        if 5.0 <= start < 33.0:
            step = 0.25
            idx = 0
            t = start
            while t < start + dur - 0.05:
                note = arp[idx % len(arp)] * (1.0 if (idx // 4) % 2 == 0 else 0.5)
                pan = -0.35 if idx % 2 == 0 else 0.35
                vol = 0.048 if 18.0 <= t < 26.0 else 0.036
                add_tone(L, R, t, 0.34, note, amp=vol, pan=pan, decay=9.5, harmonics=(1.0, 0.18))
                idx += 1
                t += step

    # Beat-locked crisp minimal percussion (120 BPM = 0.5s per beat)
    beat = 0.5
    t = 5.0
    beat_idx = 0
    while t < 33.0:
        # Kick on every beat during Bulk 50+ (18-26s) and 1 & 3 elsewhere
        if 18.0 <= t < 26.0 or beat_idx % 2 == 0:
            add_kick(L, R, t, amp=0.28 if 18.0 <= t < 26.0 else 0.22)
        # Soft rim/clap on beats 2 & 4
        if beat_idx % 2 == 1 and t >= 9.0:
            add_clap_rim(L, R, t, amp=0.068, rng=rng)
        # Delicate off-beat hats
        add_hat(L, R, t + 0.25, amp=0.042 if 18.0 <= t < 26.0 else 0.028, rng=rng, pan=0.2 if beat_idx % 2 == 0 else -0.2)
        if 18.0 <= t < 26.0:
            add_hat(L, R, t + 0.125, amp=0.018, rng=rng, pan=-0.25)
        beat_idx += 1
        t += beat

    # Global gentle fade-in (0.3s) and smooth fade-out (37.0s -> 40.0s)
    fade_in = int(0.3 * SR)
    fade_out_start = int(37.0 * SR)
    for i in range(fade_in):
        g = i / fade_in
        L[i] *= g
        R[i] *= g
    for i in range(fade_out_start, N):
        g = max(0.0, 1.0 - (i - fade_out_start) / (N - fade_out_start)) ** 1.7
        L[i] *= g
        R[i] *= g

    raw = os.path.join(OUT_DIR, "_bgm_raw.wav")
    final = os.path.join(OUT_DIR, "bgm-track.wav")
    write_stereo_wav(raw, L, R)
    polish_with_ffmpeg(
        raw,
        final,
        "highpass=f=32,lowpass=f=12500,aecho=0.8:0.78:45|90:0.18|0.12,acompressor=threshold=-16dB:ratio=2.4:attack=12:release=140,alimiter=limit=0.88",
    )
    print(f"Wrote {final}")


def generate_sfx_master():
    """
    Generates a single frame-accurate 40.0s SFX master track so both
    BGM+SFX and SFX-only compositions stay 100% locked to every visual cut.
    """
    L = [0.0] * N
    R = [0.0] * N
    rng = random.Random(101)

    # Scene 1 (0.0s – 5.0s): Fanned resume cards flying in + rising tension swell
    for k in range(14):
        tk = 0.22 + k * 0.175
        pan = -0.65 + (k % 5) * 0.32
        add_paper_tick(L, R, tk, amp=0.145, pan=pan, rng=rng)
        add_click(L, R, tk + 0.01, amp=0.055, pitch=900.0 + k * 45.0, pan=pan)
    add_riser(L, R, 2.3, 2.65, amp=0.135, f_start=110.0, f_end=920.0, rng=rng)

    # Scene 2 (5.0s): FlashCut bass impact + airy brand reveal chime
    add_kick(L, R, 5.0, amp=0.42, f0=150.0, f1=36.0, dur_s=0.42)
    add_whoosh(L, R, 4.82, dur_s=0.38, amp=0.22, direction=1.0, rng=rng)
    for freq, delay, pan in [(523.25, 0.08, -0.3), (659.25, 0.16, 0.0), (783.99, 0.24, 0.3), (1046.5, 0.32, 0.1)]:
        add_tone(L, R, 5.0 + delay, 1.8, freq, amp=0.075, pan=pan, decay=2.8, harmonics=(1.0, 0.3, 0.08))

    # Scene 3 (11.0s – 18.0s): FlashCut + soft UI click + DigitRoll ticks + Score 86/100 ascending chime
    add_whoosh(L, R, 10.85, dur_s=0.35, amp=0.18, direction=-1.0, rng=rng)
    add_kick(L, R, 11.0, amp=0.30, f0=135.0, f1=42.0, dur_s=0.32)
    add_click(L, R, 12.1, amp=0.20, pitch=1380.0, pan=-0.15)  # drop/scan click
    # Score tick ramp (13.3s -> 15.1s)
    for k in range(16):
        tk = 13.3 + k * 0.105
        add_click(L, R, tk, amp=0.055, pitch=1100.0 + k * 60.0, pan=0.2)
    # Ascending chime on 86/100 lock (~15.2s)
    for freq, delay, pan in [(587.33, 0.0, -0.25), (783.99, 0.09, 0.0), (987.77, 0.18, 0.25), (1174.66, 0.27, 0.05)]:
        add_tone(L, R, 15.2 + delay, 1.65, freq, amp=0.095, pan=pan, decay=2.6, harmonics=(1.0, 0.22))

    # Scene 4 (18.0s – 26.0s): FlashCut + rhythmic card snaps synced to bulk montage
    add_whoosh(L, R, 17.85, dur_s=0.34, amp=0.20, direction=1.0, rng=rng)
    add_kick(L, R, 18.0, amp=0.36, f0=140.0, f1=40.0, dur_s=0.35)
    for snap_t, pitch, pan in [
        (18.5, 1180.0, -0.4),
        (19.0, 1260.0, 0.4),
        (19.5, 1340.0, -0.2),
        (20.5, 980.0, 0.0),   # 50/50 bar complete
        (21.5, 1460.0, 0.25), # formula badge snap
        (23.0, 1120.0, -0.3), # leaderboard snap 1
        (23.5, 1240.0, 0.0),  # leaderboard snap 2
        (24.0, 1360.0, 0.3),  # leaderboard snap 3
    ]:
        add_kick(L, R, snap_t, amp=0.18, f0=115.0, f1=48.0, dur_s=0.18)
        add_click(L, R, snap_t, amp=0.16, pitch=pitch, pan=pan)
    add_tone(L, R, 20.55, 1.2, 880.0, amp=0.065, decay=4.5, harmonics=(1.0, 0.2))

    # Scene 5 (26.0s – 33.0s): FlashCut + Blind Screening toggle click + soft swoosh into Rewriter
    add_whoosh(L, R, 25.85, dur_s=0.36, amp=0.20, direction=-1.0, rng=rng)
    add_kick(L, R, 26.0, amp=0.32, f0=132.0, f1=42.0, dur_s=0.30)
    # Blind Screening toggle ON click
    add_click(L, R, 27.3, amp=0.24, pitch=1680.0, pan=0.15)
    add_click(L, R, 27.35, amp=0.14, pitch=2150.0, pan=0.15)
    add_tone(L, R, 27.36, 0.65, 659.25, amp=0.055, decay=6.5, harmonics=(1.0,))
    # Glide swoosh into Before/After XYZ Bullet Rewriter
    add_whoosh(L, R, 29.4, dur_s=0.58, amp=0.19, direction=1.0, rng=rng)
    add_click(L, R, 30.15, amp=0.16, pitch=1320.0, pan=0.2)
    add_tone(L, R, 30.7, 1.1, 783.99, amp=0.06, pan=0.2, decay=4.2, harmonics=(1.0, 0.15))

    # Scene 6 (33.0s – 40.0s): Warm resolving chord shimmer & CTA chime
    add_whoosh(L, R, 32.82, dur_s=0.45, amp=0.17, direction=1.0, rng=rng)
    add_kick(L, R, 33.0, amp=0.34, f0=128.0, f1=38.0, dur_s=0.45)
    for freq, delay, pan in [
        (261.63, 0.0, -0.3),
        (329.63, 0.05, 0.25),
        (392.0, 0.10, -0.2),
        (493.88, 0.15, 0.3),
        (587.33, 0.22, 0.0),
        (783.99, 0.30, 0.15),
    ]:
        add_tone(L, R, 33.0 + delay, 5.8, freq, amp=0.062, pan=pan, decay=0.62, harmonics=(1.0, 0.18))

    # Fade very end smoothly to silence
    fade_out_start = int(38.5 * SR)
    for i in range(fade_out_start, N):
        g = max(0.0, 1.0 - (i - fade_out_start) / (N - fade_out_start)) ** 1.8
        L[i] *= g
        R[i] *= g

    raw = os.path.join(OUT_DIR, "_sfx_raw.wav")
    final = os.path.join(OUT_DIR, "sfx-master.wav")
    write_stereo_wav(raw, L, R)
    polish_with_ffmpeg(
        raw,
        final,
        "highpass=f=35,lowpass=f=14500,aecho=0.8:0.8:35|75:0.15|0.10,alimiter=limit=0.90",
    )
    print(f"Wrote {final}")


if __name__ == "__main__":
    generate_bgm()
    generate_sfx_master()
