import sys, os
from PIL import Image, ImageDraw, ImageFont
frames_dir, out, step = sys.argv[1], sys.argv[2], float(sys.argv[3])
FPS = 30
DUR = float(sys.argv[4]) if len(sys.argv) > 4 else 58.0
LAST = int(DUR * FPS) - 1
idx = [int(round(i * step * FPS)) for i in range(int(DUR / step) + 1)]
idx = [min(i, LAST) for i in idx]
tw, th, cols = 480, 270, 5
rows = (len(idx) + cols - 1) // cols
sheet = Image.new('RGB', (cols * tw, rows * (th + 30)), (20, 20, 20))
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 20)
except Exception: font = ImageFont.load_default()
beats = [(0,'title'),(4,'run1 A3 guard OFF'),(14.2,'rewind'),(16.4,'run2 A3 guard ON'),(23.2,'A4 card'),(25.8,'run3 A4 guard ON'),(32.8,'honesty card'),(37,'closing')]
d = ImageDraw.Draw(sheet)
for k, f in enumerate(idx):
    p = os.path.join(frames_dir, f'{f:05d}.png')
    if not os.path.exists(p): continue
    im = Image.open(p).convert('RGB').resize((tw, th), Image.LANCZOS)
    x, y = (k % cols) * tw, (k // cols) * (th + 30)
    sheet.paste(im, (x, y + 30))
    t = f / FPS
    b = [n for s, n in beats if t >= s][-1]
    d.text((x + 8, y + 4), f'{t:05.2f}s  f{f}  {b}', fill=(255, 255, 255), font=font)
sheet.save(out)
print('contact sheet', out, sheet.size)
