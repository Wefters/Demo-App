"""Writes the test-lab plugin's icon (PNG) and chime (WAV). Standard library only.

Run from the plugin folder: python3 scripts/make-assets.py
"""
import math
import struct
import wave
import zlib


def png(path, size=96):
    """A teal rounded square with a white tick: easy to recognise on the Test Lab page."""
    rows = []
    for y in range(size):
        row = bytearray([0])
        for x in range(size):
            cx, cy = x - size / 2 + 0.5, y - size / 2 + 0.5
            r = size * 0.42
            inside = max(abs(cx), abs(cy)) < r - 8 or math.hypot(max(abs(cx) - (r - 8), 0), max(abs(cy) - (r - 8), 0)) < 8
            # Tick: two strokes.
            u, v = x / size, y / size
            tick = (abs((v - 0.55) - (u - 0.30)) < 0.05 and 0.28 < u < 0.45) or (
                abs((v - 0.70) + (u - 0.45) * 1.25) < 0.05 and 0.43 < u < 0.74
            )
            if inside and tick:
                row += bytes([255, 255, 255, 255])
            elif inside:
                row += bytes([20, 150, 140, 255])
            else:
                row += bytes([0, 0, 0, 0])
        rows.append(bytes(row))
    raw = b"".join(rows)

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)

    data = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
    data += chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")
    open(path, "wb").write(data)


def wav(path, rate=22050):
    """Two short notes (E6 then A6) with a fade, about 0.5 seconds."""
    frames = bytearray()
    for freq, length in ((1318.5, 0.18), (1760.0, 0.32)):
        n = int(rate * length)
        for i in range(n):
            env = min(1.0, i / 200) * (1 - i / n) ** 2
            frames += struct.pack("<h", int(12000 * env * math.sin(2 * math.pi * freq * i / rate)))
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(bytes(frames))


png("resources/ios/TestLabAssets.xcassets/TestLabIcon.imageset/test-lab-icon.png")
wav("resources/android/raw/test_lab_chime.wav")
wav("resources/ios/TestLabChime.wav")
print("wrote icon and chime")
