import math
import random
import struct
import wave
from pathlib import Path

SAMPLE_RATE = 44100
SOUNDS_DIR = Path(__file__).resolve().parent.parent / "static" / "sounds"


def _write_wav(path: Path, samples: list[float]) -> None:
    with wave.open(str(path), "w") as wav_file:
        wav_file.setnchannels(1)
        wav_file.setsampwidth(2)
        wav_file.setframerate(SAMPLE_RATE)
        frames = b"".join(struct.pack("<h", int(max(-1.0, min(1.0, s)) * 32767)) for s in samples)
        wav_file.writeframes(frames)


def _generate_roll_sound(
    duration_seconds: float = 3.0,
    start_interval: float = 0.035,
    end_interval: float = 0.22,
    hit_duration: float = 0.05,
    decay_rate: float = 90.0,
) -> list[float]:
    """A drumroll: percussive noise hits spaced close together at first,
    spreading out over the clip - matches the dice animation, which spins
    fast and eases out to a stop over the same 3 seconds."""
    total_samples = int(SAMPLE_RATE * duration_seconds)
    samples = [0.0] * total_samples
    hit_length_samples = int(hit_duration * SAMPLE_RATE)

    t = 0.0
    while t < duration_seconds:
        hit_start_sample = int(t * SAMPLE_RATE)
        for i in range(hit_length_samples):
            idx = hit_start_sample + i
            if idx >= total_samples:
                break
            local_t = i / SAMPLE_RATE
            decay = math.exp(-decay_rate * local_t)
            noise = random.uniform(-1, 1)
            samples[idx] += noise * decay
        progress = t / duration_seconds
        interval = start_interval + (end_interval - start_interval) * progress**2
        t += interval
    return samples


def _generate_land_sound(duration_seconds: float = 0.3, frequency: float = 90.0) -> list[float]:
    total_samples = int(SAMPLE_RATE * duration_seconds)
    samples = []
    for i in range(total_samples):
        t = i / SAMPLE_RATE
        decay = math.exp(-6 * t)
        tone = math.sin(2 * math.pi * frequency * t)
        samples.append(tone * decay)
    return samples


def main() -> None:
    SOUNDS_DIR.mkdir(parents=True, exist_ok=True)
    _write_wav(SOUNDS_DIR / "roll.wav", _generate_roll_sound())
    _write_wav(SOUNDS_DIR / "land.wav", _generate_land_sound())
    print(f"Wrote roll.wav and land.wav to {SOUNDS_DIR}")


if __name__ == "__main__":
    main()
