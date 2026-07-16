import random

MIN_SIDES = 4
MAX_SIDES = 12


def roll(sides: int) -> int:
    if not isinstance(sides, int) or isinstance(sides, bool):
        raise ValueError(f"sides must be an int, got {type(sides).__name__}")
    if sides < MIN_SIDES or sides > MAX_SIDES:
        raise ValueError(f"sides must be between {MIN_SIDES} and {MAX_SIDES}, got {sides}")
    return random.randint(1, sides)
