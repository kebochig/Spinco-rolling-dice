import pytest

from dice import MAX_SIDES, MIN_SIDES, roll


@pytest.mark.parametrize("sides", range(MIN_SIDES, MAX_SIDES + 1))
def test_roll_stays_within_range(sides):
    for _ in range(200):
        result = roll(sides)
        assert 1 <= result <= sides


@pytest.mark.parametrize("sides", [0, 1, 2, 3, 13, 20, -1])
def test_roll_rejects_out_of_range_sides(sides):
    with pytest.raises(ValueError):
        roll(sides)


def test_roll_rejects_non_integer_sides():
    with pytest.raises(ValueError):
        roll(6.5)
