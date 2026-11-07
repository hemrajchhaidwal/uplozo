# Generates test images: a big phone-like photo (JPEG + HEIC), a transparent PNG signature, a small valid JPEG.
import random, math
from PIL import Image, ImageDraw, ImageFilter
import pillow_heif
pillow_heif.register_heif_opener()
random.seed(7)
W, H = 3024, 4032
img = Image.new('RGB', (W, H))
d = ImageDraw.Draw(img)
for y in range(0, H, 8):
    c = int(120 + 80 * math.sin(y / 300))
    d.rectangle([0, y, W, y + 8], fill=(c, 140, 200 - c // 2))
for _ in range(1400):
    x, y, r = random.randint(0, W), random.randint(0, H), random.randint(10, 120)
    d.ellipse([x - r, y - r, x + r, y + r], fill=tuple(random.randint(0, 255) for _ in range(3)))
img = img.filter(ImageFilter.GaussianBlur(1))
noise = Image.effect_noise((W, H), 40).convert('RGB')
img = Image.blend(img, noise, 0.25)
img.save('tests/fixtures/big-photo.jpg', quality=95)
img.save('tests/fixtures/IMG_2041.HEIC', quality=90)
# signature: dark strokes on transparent background
sig = Image.new('RGBA', (1200, 500), (0, 0, 0, 0))
s = ImageDraw.Draw(sig)
pts = [(80 + i * 10, 250 + int(90 * math.sin(i / 7) + 40 * math.cos(i / 3))) for i in range(100)]
s.line(pts, fill=(20, 30, 90, 255), width=14, joint='curve')
s.line([(200, 380), (1000, 360)], fill=(20, 30, 90, 255), width=8)
sig.save('tests/fixtures/signature.png')
# already valid photo: 200x230 JPEG around 30 KB
ok = img.resize((200, 230))
ok.save('tests/fixtures/valid-photo.jpg', quality=92)
import os
for f in sorted(os.listdir('tests/fixtures')):
    print(f, os.path.getsize('tests/fixtures/' + f) // 1024, 'KB')
# A huge panorama PNG, like a stitched phone panorama (about 23800 x 10200 px).
pano = Image.new('RGB', (23833, 10217))
pd = ImageDraw.Draw(pano)
for x in range(0, 23833, 40):
    pd.rectangle([x, 0, x + 40, 10217], fill=(int(90 + 80 * math.sin(x / 900)), 150, int(180 - 60 * math.cos(x / 1300))))
for _ in range(300):
    x, y, r = random.randint(0, 23833), random.randint(0, 10217), random.randint(80, 600)
    pd.ellipse([x - r, y - r, x + r, y + r], fill=tuple(random.randint(0, 255) for _ in range(3)))
pano.save('tests/fixtures/panorama.png', optimize=False, compress_level=6)
print('panorama.png', os.path.getsize('tests/fixtures/panorama.png') // 1024, 'KB')

# ---- Documents (phase 3) ----
def scan_page(seed, w=1654, h=2339):
    random.seed(seed)
    pg = Image.new('RGB', (w, h), (246, 244, 236))
    d2 = ImageDraw.Draw(pg)
    d2.rectangle([90, 90, w - 90, h - 90], outline=(40, 60, 110), width=10)
    for y in range(260, h - 300, 46):
        x = 160
        while x < w - 200:
            ln = random.randint(40, 180)
            d2.rectangle([x, y, x + ln, y + 14], fill=(30, 30, 40))
            x += ln + random.randint(18, 40)
    d2.ellipse([w - 520, h - 520, w - 220, h - 220], outline=(150, 30, 30), width=12)
    noise = Image.effect_noise((w, h), 22).convert('RGB')
    return Image.blend(pg, noise, 0.12)
pages = [scan_page(i) for i in range(12)]
pages[0].save('tests/fixtures/scan-12-pages.pdf', save_all=True, append_images=pages[1:], resolution=200, quality=88)
scan_page(99).save('tests/fixtures/certificate.pdf', resolution=200, quality=92)
print('scan-12-pages.pdf', os.path.getsize('tests/fixtures/scan-12-pages.pdf') // 1024, 'KB')
print('certificate.pdf', os.path.getsize('tests/fixtures/certificate.pdf') // 1024, 'KB')
try:
    import docx
    doc = docx.Document()
    doc.add_heading('Curriculum Vitae', 0)
    doc.add_paragraph('Sample resume with large photos inside, for testing.')
    for i in range(3):
        p = f'/tmp/fx_{i}.jpg'
        img.resize((2400, 3200)).save(p, quality=95)
        doc.add_picture(p)
    doc.save('tests/fixtures/resume.docx')
    print('resume.docx', os.path.getsize('tests/fixtures/resume.docx') // 1024, 'KB')
except ImportError:
    print('python-docx missing: skip resume.docx')
open('tests/fixtures/old-form.doc', 'wb').write(b'\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1' + b'\0' * 4000)
