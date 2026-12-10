#!/usr/bin/env python3
"""Generate the pixel-art UI pieces of the game cabinet as SVG.

Buttons and panels are 9-slice images used through CSS border-image. One source
pixel is drawn at 4 CSS px. Each button has an "up" image (face plus a 2-pixel
key side below it) and a "down" image (face pushed down, no key side), so a press
never changes the button's size.

Run:  python3 tools/make-ui.py
Out:  assets/ui/*.svg
"""
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "assets" / "ui"
INK = "#1E1A17"

# fill, highlight, shade, key side
BUTTONS = {
    "red":     ("#B42C26", "#D9503F", "#93231E", "#6E1915"),
    "green":   ("#1D6B45", "#2E8A5B", "#165537", "#0E3D27"),
    "mustard": ("#E9A93A", "#F6CB6A", "#CB8B24", "#9A6716"),
    "pink":    ("#F39AB0", "#F9C1CF", "#DC7D95", "#B25E73"),
    "cream":   ("#F6EBCF", "#FFFBF0", "#DFCFA8", "#B9A67E"),
    "dark":    ("#3A322C", "#544941", "#2A2420", "#151210"),
}

# fill, highlight, shade (panels have no key side)
PANELS = {
    "cabinet": ("#14573A", "#1F7048", "#0F4A31"),
    "marquee": ("#B42C26", "#D9503F", "#93231E"),
    "bezel":   ("#2A2420", "#3A322C", "#1E1A17"),
    "window":  ("#F6EBCF", "#FFFBF0", "#DFCFA8"),
    "pink":    ("#F39AB0", "#F9C1CF", "#DC7D95"),
    "screen":  ("#0E2C21", "#0E2C21", "#0E2C21"),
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

    def svg(self):
        rects = []
        for y, line in enumerate(self.px):
            x = 0
            while x < self.w:
                c = line[x]
                if c is None:
                    x += 1
                    continue
                run = 1
                while x + run < self.w and line[x + run] == c:
                    run += 1
                rects.append(f'<rect x="{x}" y="{y}" width="{run}" height="1" fill="{c}"/>')
                x += run
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.w} {self.h}" '
                f'width="{self.w}" height="{self.h}" shape-rendering="crispEdges">{"".join(rects)}</svg>\n')


def key(fill, hi, lo, side, down=False):
    """11 x 9 button. Slices: top 4, sides 5, bottom 4 (center is row 4, column 5)."""
    g = Grid(11, 9)
    top = 2 if down else 0          # the face drops 2 pixels when pressed
    bottom = 8                      # bottom outline row never moves
    face_end = bottom - 1 if down else 5
    # outline with 2-step pixel corners
    g.row(top, 2, 8, INK)
    g.put(1, top + 1, INK); g.put(9, top + 1, INK)
    for y in range(top + 2, bottom - 1):
        g.put(0, y, INK); g.put(10, y, INK)
    g.put(1, bottom - 1, INK); g.put(9, bottom - 1, INK)
    g.row(bottom, 2, 8, INK)
    # face
    g.row(top + 1, 2, 8, lo if down else hi)
    for y in range(top + 2, face_end + 1):
        g.row(y, 1, 9, fill)
        if not down:
            g.put(1, y, hi)
            g.put(9, y, lo)
    if not down:
        g.row(5, 1, 9, lo)                     # bottom edge of the face
        g.put(2, 2, "#FFFFFF")                 # glint
        g.put(6, 2, hi); g.put(7, 2, hi)       # little light dashes, top right
        # key side
        g.row(6, 1, 9, side)
        g.row(7, 2, 8, side)
    else:
        g.row(bottom - 1, 2, 8, fill)
    return g


def panel(fill, hi, lo):
    """9 x 9 panel, 3-pixel slices, 2-step corners, soft bevel."""
    g = Grid(9, 9)
    g.row(0, 2, 6, INK)
    g.put(1, 1, INK); g.put(7, 1, INK)
    for y in range(2, 7):
        g.put(0, y, INK); g.put(8, y, INK)
    g.put(1, 7, INK); g.put(7, 7, INK)
    g.row(8, 2, 6, INK)
    g.row(1, 2, 6, hi)
    for y in range(2, 7):
        g.row(y, 1, 7, fill)
        g.put(1, y, hi)
        g.put(7, y, lo)
    g.row(7, 2, 6, lo)
    return g


def arcade(fill, hi, lo, side, down=False):
    """Round arcade button, 16 x 16: a 14-pixel dome on a 2-pixel side."""
    g = Grid(16, 16)
    r = 6.6
    drop = 2 if down else 0

    def inside(x, y, cy):
        return (x + 0.5 - 8) ** 2 + (y + 0.5 - cy) ** 2 <= r * r

    def disc(cy, colour):
        for y in range(16):
            for x in range(16):
                if inside(x, y, cy):
                    g.put(x, y, colour)

    def ring(cy):
        for y in range(16):
            for x in range(16):
                if g.px[y][x] is None and any(
                    inside(x + dx, y + dy, cy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))
                ):
                    g.put(x, y, INK)

    if not down:
        disc(9.0, side)              # the side, 2 pixels lower
    disc(7.0 + drop, fill)
    ring(7.0 + drop) if down else None
    # shading on the dome
    cy = 7.0 + drop
    for y in range(16):
        for x in range(16):
            if inside(x, y, cy):
                dx, dy = x + 0.5 - 8, y + 0.5 - cy
                if dx * -0.6 + dy * -0.8 > 3.4:
                    g.put(x, y, hi)
                elif dx * 0.6 + dy * 0.8 > 4.2 and not down:
                    g.put(x, y, lo)
    if not down:
        # outline around the dome and its side together
        for y in range(16):
            for x in range(16):
                if g.px[y][x] is None and any(
                    inside(x + dx, y + dy, 7.0) or inside(x + dx, y + dy, 9.0)
                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))
                ):
                    g.put(x, y, INK)
        g.put(5, 3, "#FFFFFF")
    return g


def dpad():
    """33 x 33 cross (arms 11 wide). Arrows are drawn by the buttons on top."""
    fill, hi, lo, side = BUTTONS["dark"]
    g = Grid(33, 35)
    arm = lambda x, y: (11 <= x <= 21) or (11 <= y <= 21)

    def cross(oy, colour):
        for y in range(33):
            for x in range(33):
                if arm(x, y) and 0 <= y + oy < 35:
                    g.put(x, y + oy, colour)

    cross(2, side)
    cross(0, fill)
    for y in range(33):          # bevel
        for x in range(33):
            if not arm(x, y):
                continue
            if not arm(x, y - 1) or y == 0:
                g.put(x, y, hi)
            elif not arm(x - 1, y) or x == 0:
                g.put(x, y, hi)
            elif not arm(x + 1, y) or x == 32:
                g.put(x, y, lo)
    # centre dimple
    for y in range(14, 19):
        for x in range(14, 19):
            if (x - 16) ** 2 + (y - 16) ** 2 <= 5:
                g.put(x, y, lo)
    # outline
    filled = [[c is not None for c in row] for row in g.px]
    for y in range(35):
        for x in range(33):
            if filled[y][x]:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < 33 and 0 <= ny < 35 and filled[ny][nx]:
                    g.put(x, y, INK)
                    break
    return g


def snow():
    """32 x 32 tile of scattered snow pixels for the page background."""
    g = Grid(32, 32)
    dots = [(3, 4), (17, 2), (27, 9), (9, 14), (22, 18), (5, 25), (14, 29), (29, 27), (12, 7), (25, 30)]
    for i, (x, y) in enumerate(dots):
        g.put(x, y, "#F6EBCF" if i % 3 == 0 else "#3E6B57")
    return g


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    out = {}
    for name, (fill, hi, lo, side) in BUTTONS.items():
        out[f"btn-{name}.svg"] = key(fill, hi, lo, side)
        out[f"btn-{name}-down.svg"] = key(fill, hi, lo, side, down=True)
    for name, colours in PANELS.items():
        out[f"panel-{name}.svg"] = panel(*colours)
    out["arcade-red.svg"] = arcade(*BUTTONS["red"])
    out["arcade-red-down.svg"] = arcade(*BUTTONS["red"], down=True)
    out["arcade-mustard.svg"] = arcade(*BUTTONS["mustard"])
    out["arcade-mustard-down.svg"] = arcade(*BUTTONS["mustard"], down=True)
    out["dpad.svg"] = dpad()
    out["snow.svg"] = snow()
    for name, g in out.items():
        (OUT / name).write_text(g.svg())
    print(f"wrote {len(out)} files to assets/ui/")


if __name__ == "__main__":
    main()
