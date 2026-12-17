
from PIL import Image
from collections import deque
from pathlib import Path

SOURCE = Path("smart-chat-source.png")
OUTPUT = Path("public/icons")

SIZES = [16, 32, 48, 128]

image = Image.open(SOURCE).convert("RGBA")
width, height = image.size
pixels = image.load()

# Удаляем только внешний тёмный фон,
# не затрагивая замкнутую тёмную область внутри логотипа.
visited = bytearray(width * height)
queue = deque()

def is_background(x, y):
    r, g, b, a = pixels[x, y]
    return max(r, g, b) < 45

for x in range(width):
    queue.append((x, 0))
    queue.append((x, height - 1))

for y in range(height):
    queue.append((0, y))
    queue.append((width - 1, y))

while queue:
    x, y = queue.popleft()
    index = y * width + x

    if visited[index]:
        continue

    visited[index] = 1

    if not is_background(x, y):
        continue

    r, g, b, a = pixels[x, y]
    pixels[x, y] = (r, g, b, 0)

    for nx, ny in (
        (x - 1, y), (x + 1, y),
        (x, y - 1), (x, y + 1)
    ):
        if 0 <= nx < width and 0 <= ny < height:
            if not visited[ny * width + nx]:
                queue.append((nx, ny))

# Обрезаем прозрачные поля
bbox = image.getbbox()

if bbox is None:
    raise ValueError("Логотип не найден")

image = image.crop(bbox)

# Добавляем поля, чтобы логотип не упирался в края
size = max(image.size)
padding = round(size * 0.12)
canvas_size = size + padding * 2

canvas = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
canvas.alpha_composite(
    image,
    ((canvas_size - image.width) // 2,
     (canvas_size - image.height) // 2)
)

OUTPUT.mkdir(parents=True, exist_ok=True)

for size in SIZES:
    icon = canvas.resize((size, size), Image.Resampling.LANCZOS)
    icon.save(OUTPUT / f"icon{size}.png", optimize=True)
    print(f"Created icon{size}.png")

print("All icons generated successfully!")
