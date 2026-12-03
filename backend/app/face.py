"""Face descriptor helpers.

The browser (face-api.js) turns the camera image into a 128-number descriptor.
Two descriptors of the same person are close together (Euclidean distance < ~0.6).
"""
from __future__ import annotations

import json
import math

DESCRIPTOR_LENGTH = 128


def validate_descriptor(values: list[float]) -> list[float]:
    if len(values) != DESCRIPTOR_LENGTH:
        raise ValueError(f"Face descriptor must contain exactly {DESCRIPTOR_LENGTH} numbers")
    cleaned = [float(v) for v in values]
    if not all(math.isfinite(v) for v in cleaned):
        raise ValueError("Face descriptor contains invalid numbers")
    if all(v == 0 for v in cleaned):
        raise ValueError("Face descriptor is empty")
    return cleaned


def euclidean_distance(a: list[float], b: list[float]) -> float:
    return math.sqrt(sum((x - y) ** 2 for x, y in zip(a, b, strict=True)))


def dump(values: list[float]) -> str:
    return json.dumps([round(v, 6) for v in values])


def load(raw: str) -> list[float]:
    return [float(v) for v in json.loads(raw)]
