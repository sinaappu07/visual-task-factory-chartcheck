"""Seeded RNG (mulberry32). The same algorithm lives in index.html, so a seed
produces the same chart specification in Python and in the browser."""

M = 0xFFFFFFFF


def _imul(a, b):
    return (a * b) & M


class Rng:
    def __init__(self, seed):
        self.a = int(seed) & M

    def next(self):
        self.a = (self.a + 0x6D2B79F5) & M
        t = self.a
        t = _imul(t ^ (t >> 15), t | 1)
        t = (((t + _imul(t ^ (t >> 7), t | 61)) & M) ^ t) & M
        return ((t ^ (t >> 14)) & M) / 4294967296

    def int(self, lo, hi):
        """Inclusive integer in [lo, hi]."""
        return lo + int(self.next() * (hi - lo + 1))

    def shuffled(self, arr):
        a = list(arr)
        for i in range(len(a) - 1, 0, -1):
            j = self.int(0, i)
            a[i], a[j] = a[j], a[i]
        return a
