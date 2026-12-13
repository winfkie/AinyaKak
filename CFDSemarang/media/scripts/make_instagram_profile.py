from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
SCALE = 3
SIZE = 1080 * SCALE

RED = "#D63426"
YELLOW = "#F9D908"
INK = "#111111"
WHITE = "#FFFFFF"
GREEN = "#2E7D32"


def font(size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", size * SCALE)


def centered(draw, xy, text, face, fill):
    draw.text(xy, text, font=face, fill=fill, anchor="mm")


def tracked(draw, xy, text, face, fill, spacing=6):
    width = sum(draw.textlength(ch, font=face) for ch in text)
    width += spacing * SCALE * (len(text) - 1)
    x = xy[0] - width / 2
    for ch in text:
        draw.text((x, xy[1]), ch, font=face, fill=fill, anchor="lm")
        x += draw.textlength(ch, font=face) + spacing * SCALE


def main():
    image = Image.new("RGB", (SIZE, SIZE), INK)
    draw = ImageDraw.Draw(image)

    circle = (105 * SCALE, 105 * SCALE, 975 * SCALE, 975 * SCALE)
    draw.ellipse(circle, fill=RED, outline=YELLOW, width=26 * SCALE)

    cell = 140 * SCALE
    gap = 26 * SCALE
    step = cell + gap
    left = 540 * SCALE - (3 * cell + 2 * gap) // 2
    top = 220 * SCALE

    for row in range(3):
        for col in range(3):
            x0 = left + col * step
            y0 = top + row * step
            box = (x0, y0, x0 + cell, y0 + cell)
            fill = GREEN if (row, col) == (2, 2) else YELLOW
            draw.rounded_rectangle(box, radius=26 * SCALE, fill=fill)

    plate = (280 * SCALE, 700 * SCALE, 800 * SCALE, 880 * SCALE)
    draw.rounded_rectangle(
        plate,
        radius=30 * SCALE,
        fill=INK,
        outline=YELLOW,
        width=8 * SCALE,
    )

    centered(draw, (540 * SCALE, 762 * SCALE), "CFD", font(108), WHITE)
    tracked(draw, (540 * SCALE, 844 * SCALE), "SEMARANG", font(42), YELLOW, spacing=7)

    final = image.resize((1080, 1080), Image.Resampling.LANCZOS)

    outputs = [
        ROOT / "media" / "out" / "instagram-profile.jpg",
        ROOT / "public" / "assets" / "instagram-profile.jpg",
    ]
    for path in outputs:
        path.parent.mkdir(parents=True, exist_ok=True)
        final.save(path, quality=95, optimize=True)
        print(path)


if __name__ == "__main__":
    main()
