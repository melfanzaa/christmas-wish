#!/usr/bin/env python3
"""Generate placeholder pixel-art character sprites as SVG.

Each sprite is painted on a small grid with simple fill helpers, then a thick
ink outline is added around the silhouette automatically. Rows that touch the
bottom edge stay open there, so characters read as "half body".

Run:  python3 tools/make-sprites.py
Out:  assets/characters/<id>.svg
"""
from pathlib import Path

PAL = {
    "K": "#1E1A17",  # ink (outline)
    "G": "#14573A",  # green
    "g": "#2E7D50",  # green highlight
    "R": "#C8322B",  # red
    "r": "#9E2420",  # red shade
    "C": "#F6EBCF",  # cream
    "c": "#E2D2AB",  # cream shade
    "P": "#F39AB0",  # pink
    "M": "#E9A93A",  # mustard
    "m": "#C4851F",  # mustard shade
    "S": "#F4C39D",  # skin
    "s": "#DE9C78",  # skin shade
    "H": "#D9662B",  # hair
    "W": "#FFFFFF",  # white
    "w": "#D9E2E8",  # snow shade
    "B": "#8A5A3C",  # brown
    "b": "#5E3B26",  # dark brown
    "L": "#C99B6D",  # light brown
    "Y": "#A7AFB6",  # cloud grey
    "y": "#7F8890",  # cloud shade
    "O": "#E07B2E",  # carrot
    "U": "#8DB9DA",  # rain
}


class Grid:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.px = [[None] * w for _ in range(h)]

    def put(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.px[y][x] = c

    def row(self, y, x0, x1, c):
        for x in range(x0, x1 + 1):
            self.put(x, y, c)

    def rect(self, x0, y0, x1, y1, c):
        for y in range(y0, y1 + 1):
            self.row(y, x0, x1, c)

    def line(self, x0, y0, x1, y1, c, t=1):
        """Pixel line, t pixels thick (extra thickness goes down)."""
        n = max(abs(x1 - x0), abs(y1 - y0), 1)
        for i in range(n + 1):
            x = round(x0 + (x1 - x0) * i / n)
            y = round(y0 + (y1 - y0) * i / n)
            for k in range(t):
                self.put(x, y + k, c)

    def outline(self):
        """Ink on every empty pixel that touches a filled one (8 directions)."""
        add = []
        for y in range(self.h):
            for x in range(self.w):
                if self.px[y][x] is not None:
                    continue
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        nx, ny = x + dx, y + dy
                        if 0 <= nx < self.w and 0 <= ny < self.h and self.px[ny][nx] not in (None, "K"):
                            add.append((x, y))
                            break
                    else:
                        continue
                    break
        for x, y in add:
            self.px[y][x] = "K"

    def svg(self):
        out = [
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.w} {self.h}" '
            f'width="{self.w * 16}" height="{self.h * 16}" shape-rendering="crispEdges">'
        ]
        for y in range(self.h):
            x = 0
            while x < self.w:
                c = self.px[y][x]
                if c is None:
                    x += 1
                    continue
                run = 1
                while x + run < self.w and self.px[y][x + run] == c:
                    run += 1
                out.append(f'<rect x="{x}" y="{y}" width="{run}" height="1" fill="{PAL[c]}"/>')
                x += run
        out.append("</svg>")
        return "\n".join(out)


def elf():
    """The Chaos Elf: floppy hat with bell, wild hair, huge grin, gift held up."""
    g = Grid(36, 36)

    # Hat cone, leaning right
    cone = {3: (21, 24), 4: (19, 25), 5: (17, 25), 6: (15, 25), 7: (13, 25), 8: (11, 25), 9: (9, 25)}
    for y, (a, b) in cone.items():
        g.row(y, a, b, "G")
        g.put(a, y, "g")
    g.row(2, 23, 25, "G")
    # stray tape stuck on the hat
    g.row(6, 15, 17, "C")
    g.row(7, 16, 18, "C")
    g.put(17, 6, "c")
    # bell
    g.row(0, 27, 28, "M")
    g.row(1, 26, 29, "M")
    g.row(2, 26, 29, "M")
    g.put(26, 1, "C")
    g.row(3, 27, 28, "m")
    # fur brim
    g.rect(6, 10, 26, 11, "C")
    for x in range(7, 26, 3):
        g.put(x, 11, "c")

    # Ears (pointy, sideways) with pink inside
    for y, (a, b) in {15: (2, 4), 16: (3, 8), 17: (5, 8), 18: (6, 8)}.items():
        g.row(y, a, b, "S")
    for y, (a, b) in {15: (27, 29), 16: (23, 28), 17: (23, 26), 18: (23, 25)}.items():
        g.row(y, a, b, "S")
    g.row(16, 5, 6, "P")
    g.row(16, 25, 26, "P")

    # Head
    for y in range(12, 22):
        g.row(y, 9, 22, "S")
    g.row(22, 10, 21, "S")
    g.row(23, 12, 19, "S")
    g.row(12, 9, 22, "s")  # shadow under the brim

    # Wild hair tufts poking out under the hat
    g.row(12, 6, 9, "H")
    g.row(13, 7, 9, "H")
    g.put(5, 11, "H")
    g.row(12, 22, 25, "H")
    g.row(13, 22, 24, "H")
    g.put(26, 11, "H")
    g.row(12, 12, 13, "H")
    g.put(12, 13, "H")
    g.row(12, 18, 19, "H")

    # Raised eyebrows, big round eyes
    g.row(14, 11, 13, "K")
    g.row(14, 18, 20, "K")
    for x in (11, 18):
        g.rect(x, 16, x + 2, 18, "K")
        g.put(x, 16, "W")
    # nose, cheeks
    g.row(18, 15, 16, "s")
    g.row(19, 9, 10, "P")
    g.row(19, 21, 22, "P")
    # big laughing mouth with teeth
    g.row(19, 12, 19, "K")
    g.put(12, 20, "K")
    g.row(20, 13, 18, "W")
    g.put(19, 20, "K")
    g.put(13, 21, "K")
    g.row(21, 14, 17, "R")
    g.put(18, 21, "K")
    g.row(22, 14, 17, "K")

    # Body: zigzag collar, tunic, buttons
    g.row(24, 9, 22, "R")
    for x in range(8, 24):
        g.put(x, 25, "R" if x % 2 == 0 else "G")
    g.rect(6, 26, 25, 35, "G")
    for y in range(26, 36):
        g.put(7, y, "g")
    g.rect(15, 28, 16, 29, "M")
    g.rect(15, 32, 16, 33, "M")

    # Left arm down (sleeve), separated by an ink seam
    g.rect(3, 27, 5, 35, "G")
    g.put(3, 27, "g")
    for y in range(28, 36):
        g.put(6, y, "K")

    # Right arm up, holding a messy gift
    g.rect(26, 27, 28, 30, "G")
    g.put(25, 27, "G")
    g.rect(27, 24, 29, 26, "S")
    g.rect(28, 19, 34, 23, "R")
    g.rect(28, 19, 28, 23, "r")
    g.row(21, 28, 34, "M")
    g.rect(31, 19, 31, 23, "M")
    g.row(18, 29, 30, "M")
    g.row(18, 32, 33, "M")
    g.put(31, 18, "m")
    g.put(29, 17, "M")
    g.put(33, 17, "M")
    # tape strip sticking out of the gift
    g.put(34, 18, "C")

    # Confetti
    for x, y, c in [(1, 6, "P"), (4, 2, "M"), (32, 9, "P"), (33, 28, "M"), (1, 23, "M")]:
        g.put(x, y, c)

    g.outline()
    return g


def host(frame):
    """Neutral host elf for the welcome screen: calm smile, waving. frame 1 or 2."""
    g = Grid(38, 36)
    # hat (neat, no tape), bell
    cone = {3: (21, 24), 4: (19, 25), 5: (17, 25), 6: (15, 25), 7: (13, 25), 8: (11, 25), 9: (9, 25)}
    for y, (a, b) in cone.items():
        g.row(y, a, b, "G")
        g.put(a, y, "g")
    g.row(2, 23, 25, "G")
    g.row(0, 27, 28, "M")
    g.row(1, 26, 29, "M")
    g.row(2, 26, 29, "M")
    g.put(26, 1, "C")
    g.row(3, 27, 28, "m")
    g.rect(6, 10, 26, 11, "C")
    for x in range(7, 26, 3):
        g.put(x, 11, "c")
    # ears
    for y, (a, b) in {15: (2, 4), 16: (3, 8), 17: (5, 8), 18: (6, 8)}.items():
        g.row(y, a, b, "S")
    for y, (a, b) in {15: (27, 29), 16: (23, 28), 17: (23, 26), 18: (23, 25)}.items():
        g.row(y, a, b, "S")
    g.row(16, 5, 6, "P")
    g.row(16, 25, 26, "P")
    # head
    for y in range(12, 22):
        g.row(y, 9, 22, "S")
    g.row(22, 10, 21, "S")
    g.row(23, 12, 19, "S")
    g.row(12, 9, 22, "s")
    # tidy hair
    g.row(12, 8, 11, "H")
    g.row(12, 20, 23, "H")
    g.put(9, 13, "H")
    g.put(22, 13, "H")
    # calm eyes and brows
    g.row(14, 11, 12, "K")
    g.row(14, 19, 20, "K")
    for x in (11, 19):
        g.rect(x, 16, x + 1, 18, "K")
        g.put(x, 16, "W")
    g.row(18, 15, 16, "s")
    g.row(19, 9, 10, "P")
    g.row(19, 21, 22, "P")
    # soft smile
    g.put(13, 20, "K")
    g.put(18, 20, "K")
    g.row(21, 14, 17, "K")
    # body
    g.row(24, 9, 22, "R")
    for x in range(8, 24):
        g.put(x, 25, "R" if x % 2 == 0 else "G")
    g.rect(6, 26, 25, 35, "G")
    for y in range(26, 36):
        g.put(7, y, "g")
    g.rect(15, 28, 16, 29, "M")
    g.rect(15, 32, 16, 33, "M")
    g.rect(3, 27, 5, 35, "G")
    g.put(3, 27, "g")
    for y in range(28, 36):
        g.put(6, y, "K")
    # waving arm
    g.rect(26, 26, 29, 29, "G")
    if frame == 1:
        g.rect(29, 22, 31, 26, "G")
        g.rect(30, 17, 33, 21, "S")
        g.put(30, 16, "S")
        g.put(32, 16, "S")
        g.put(29, 20, "S")
    else:
        g.rect(29, 23, 31, 26, "G")
        g.rect(31, 21, 33, 22, "G")
        g.rect(32, 17, 35, 20, "S")
        g.put(33, 16, "S")
        g.put(35, 16, "S")
        g.put(36, 18, "S")
    g.outline()
    return g


def gift_box():
    """Reveal gift, bottom part."""
    g = Grid(26, 18)
    g.rect(2, 1, 23, 16, "R")
    g.rect(2, 1, 4, 16, "r")
    g.rect(11, 1, 14, 16, "M")
    g.rect(11, 1, 11, 16, "m")
    g.row(1, 2, 23, "r")
    g.outline()
    return g


def gift_lid():
    """Reveal gift, lid with bow (pops off)."""
    g = Grid(28, 13)
    # bow loops
    g.rect(7, 1, 11, 4, "M")
    g.rect(16, 1, 20, 4, "M")
    g.rect(9, 2, 10, 3, "m")
    g.rect(17, 2, 18, 3, "m")
    g.rect(12, 3, 15, 5, "M")
    # lid
    g.rect(1, 6, 26, 11, "R")
    g.row(6, 1, 26, "P")
    g.rect(12, 6, 15, 11, "M")
    g.row(11, 1, 26, "r")
    g.outline()
    return g


def reindeer():
    """The Cozy Reindeer: sleepy smile, antlers, scarf, knit sweater, cocoa mug."""
    g = Grid(36, 36)
    # antlers (left, then mirrored)
    left = [(11, 9), (10, 8), (9, 7), (9, 6), (8, 5), (8, 4), (7, 3), (7, 2), (6, 1),
            (10, 4), (11, 3), (12, 2), (6, 5), (5, 4), (4, 3)]
    for x, y in left:
        g.put(x, y, "L")
        g.put(x + 1, y, "L")
        g.put(31 - x, y, "L")
        g.put(30 - x, y, "L")
    # ears
    for y, (a, b) in {11: (4, 8), 12: (3, 8), 13: (5, 8)}.items():
        g.row(y, a, b, "B")
        g.row(y, 31 - b, 31 - a, "B")
    g.row(12, 5, 6, "P")
    g.row(12, 25, 26, "P")
    # head
    g.row(9, 11, 20, "B")
    g.row(10, 10, 21, "B")
    for y in range(11, 21):
        g.row(y, 9, 22, "B")
    g.row(21, 10, 21, "B")
    # muzzle
    g.row(17, 12, 19, "L")
    for y in range(18, 23):
        g.row(y, 11, 20, "L")
    g.row(23, 12, 19, "L")
    g.row(24, 13, 18, "L")
    # nose (dark, not red)
    g.row(17, 14, 17, "b")
    g.row(18, 13, 18, "b")
    g.row(19, 14, 17, "b")
    g.put(14, 18, "C")
    # sleepy eyes and cheeks
    g.row(15, 11, 13, "K")
    g.row(15, 18, 20, "K")
    g.put(11, 14, "K")
    g.put(20, 14, "K")
    g.put(10, 17, "P")
    g.put(21, 17, "P")
    # small content smile
    g.put(13, 21, "K")
    g.put(18, 21, "K")
    g.row(22, 14, 17, "K")
    # scarf
    g.rect(8, 25, 23, 27, "R")
    for x in range(9, 23, 3):
        g.put(x, 26, "C")
    # sweater
    g.rect(5, 28, 26, 35, "M")
    for y in range(28, 36):
        g.put(6, y, "m")
    for x in range(8, 25, 3):
        g.put(x, 34, "C")
    # scarf tail over the sweater
    g.rect(20, 28, 22, 33, "R")
    g.row(30, 20, 22, "C")
    g.put(20, 34, "R")
    g.put(22, 34, "R")
    # mug held in both hooves
    g.rect(12, 28, 17, 33, "W")
    g.row(28, 12, 17, "b")
    g.row(31, 12, 17, "R")
    g.rect(18, 29, 18, 31, "W")
    g.rect(10, 30, 11, 32, "b")
    g.rect(18, 32, 19, 33, "b")
    # steam
    for x, y in [(13, 26), (14, 25), (16, 26), (17, 25)]:
        g.put(x, y, "W")
    g.outline()
    return g


def santa():
    """The Secret Santa: Santa hat, a wink, a shush, a gift hidden behind the back."""
    g = Grid(36, 36)
    # hidden gift peeking out on the right (drawn first, body covers it)
    g.rect(24, 24, 32, 31, "R")
    g.rect(27, 24, 28, 31, "M")
    g.row(27, 24, 32, "M")
    g.rect(26, 22, 27, 23, "M")
    g.rect(29, 22, 30, 23, "M")
    g.rect(32, 32, 34, 34, "C")
    g.put(33, 33, "K")
    # hat, flopping left
    for y, (a, b) in {9: (8, 24), 8: (9, 24), 7: (10, 23), 6: (11, 22), 5: (11, 20), 4: (9, 17), 3: (7, 14), 2: (6, 10)}.items():
        g.row(y, a, b, "R")
        g.put(b, y, "r")
    g.rect(2, 1, 5, 4, "W")
    g.put(5, 4, "w")
    g.rect(7, 10, 25, 11, "W")
    for x in range(8, 25, 3):
        g.put(x, 11, "w")
    # head
    for y in range(12, 22):
        g.row(y, 9, 22, "S")
    g.row(22, 10, 21, "S")
    g.row(23, 12, 19, "S")
    g.row(12, 9, 22, "s")
    g.rect(7, 16, 8, 18, "S")
    g.rect(23, 16, 24, 18, "S")
    # hair
    g.rect(8, 12, 10, 13, "B")
    g.rect(21, 12, 23, 13, "B")
    g.put(9, 14, "B")
    g.put(22, 14, "B")
    # one eye open, one winking
    g.row(14, 11, 12, "K")
    g.row(14, 19, 20, "K")
    g.rect(11, 16, 12, 18, "K")
    g.put(11, 16, "W")
    g.put(20, 16, "K")
    g.put(19, 17, "K")
    g.put(21, 17, "K")
    g.put(10, 19, "P")
    g.put(21, 19, "P")
    # sly smile, lifted on the winking side
    g.put(13, 20, "K")
    g.row(21, 14, 17, "K")
    g.put(18, 20, "K")
    g.put(19, 19, "K")
    # sweater (cream knit with a red zigzag) and red collar
    g.rect(6, 24, 25, 35, "C")
    for y in range(24, 36):
        g.put(7, y, "c")
    g.row(24, 10, 21, "R")
    for x in range(6, 26):
        g.put(x, 30 + (x % 2), "R")
    # hand reaching back toward the hidden gift
    g.rect(23, 27, 25, 30, "C")
    g.rect(24, 31, 25, 32, "S")
    g.outline()
    return g


def grouch():
    """The Grumpy Grouch: a frowning snowman in earmuffs, arms crossed, own rain cloud."""
    g = Grid(36, 36)
    # cloud + rain
    g.row(0, 14, 16, "Y")
    g.row(1, 12, 18, "Y")
    g.row(2, 10, 21, "Y")
    g.row(3, 9, 22, "Y")
    g.row(4, 10, 21, "y")
    for x in (12, 19):
        g.put(x, 6, "U")
        g.put(x, 7, "U")
    # head snowball
    g.row(9, 12, 19, "W")
    g.row(10, 10, 21, "W")
    g.row(11, 9, 22, "W")
    for y in range(12, 21):
        g.row(y, 8, 23, "W")
    g.row(21, 9, 22, "W")
    g.row(22, 11, 20, "W")
    g.row(19, 8, 9, "w")
    g.row(20, 8, 10, "w")
    g.row(21, 9, 11, "w")
    # earmuffs + band
    g.row(9, 11, 20, "P")
    g.put(10, 10, "P")
    g.put(21, 10, "P")
    g.rect(6, 13, 8, 17, "P")
    g.rect(23, 13, 25, 17, "P")
    g.rect(9, 11, 9, 12, "P")
    g.rect(22, 11, 22, 12, "P")
    # angry brows, coal eyes
    g.row(13, 10, 11, "K")
    g.row(14, 12, 13, "K")
    g.row(14, 18, 19, "K")
    g.row(13, 20, 21, "K")
    g.rect(12, 15, 13, 16, "K")
    g.rect(18, 15, 19, 16, "K")
    # carrot nose, pointing left
    g.row(17, 14, 16, "O")
    g.row(18, 11, 16, "O")
    g.row(18, 15, 16, "H")
    # frown
    g.row(20, 14, 17, "K")
    g.put(13, 21, "K")
    g.put(18, 21, "K")
    # scarf
    g.rect(8, 23, 23, 25, "R")
    for x in range(9, 23, 3):
        g.put(x, 24, "C")
    g.rect(7, 26, 9, 31, "R")
    g.row(28, 7, 9, "C")
    # lower snowball
    g.row(26, 10, 22, "W")
    g.row(27, 8, 24, "W")
    for y in range(28, 36):
        g.row(y, 5, 26, "W")
    for y in range(28, 36):
        g.put(6, y, "w")
    g.rect(7, 26, 9, 31, "R")
    g.row(28, 7, 9, "C")
    g.rect(15, 33, 16, 34, "K")
    # crossed twig arms
    # twig arms, out to the sides (a 'hmph' shrug)
    g.line(4, 31, 1, 26, "B")
    g.put(0, 25, "B")
    g.put(2, 25, "B")
    g.line(27, 31, 31, 26, "B")
    g.put(32, 25, "B")
    g.put(30, 25, "B")
    g.rect(15, 29, 16, 30, "K")
    g.outline()
    return g


SPRITES = {
    "elf": elf,
    "reindeer": reindeer,
    "santa": santa,
    "grouch": grouch,
    "host-1": lambda: host(1),
    "host-2": lambda: host(2),
    "gift-box": gift_box,
    "gift-lid": gift_lid,
}

if __name__ == "__main__":
    out_dir = Path(__file__).resolve().parent.parent / "assets" / "characters"
    out_dir.mkdir(parents=True, exist_ok=True)
    for name, fn in SPRITES.items():
        (out_dir / f"{name}.svg").write_text(fn().svg())
        print("wrote", out_dir / f"{name}.svg")
