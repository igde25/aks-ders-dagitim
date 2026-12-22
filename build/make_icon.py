from PIL import Image, ImageDraw, ImageFilter, ImageFont
import os

S = 1024
img = Image.new("RGBA", (S, S), (5, 6, 12, 255))
draw = ImageDraw.Draw(img)

# yuvarlatılmış kare zemin
radius = 240
bg = Image.new("RGBA", (S, S), (0, 0, 0, 0))
bd = ImageDraw.Draw(bg)
bd.rounded_rectangle([8, 8, S - 8, S - 8], radius=radius, fill=(8, 10, 20, 255))
img = Image.alpha_composite(img, bg)
draw = ImageDraw.Draw(img)

# arka ışıltı
glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
gd = ImageDraw.Draw(glow)
gd.ellipse([S * 0.16, S * 0.16, S * 0.84, S * 0.84], fill=(80, 70, 200, 90))
glow = glow.filter(ImageFilter.GaussianBlur(120))
img = Image.alpha_composite(img, glow)

# ince halka
ring = Image.new("RGBA", (S, S), (0, 0, 0, 0))
rd = ImageDraw.Draw(ring)
rd.ellipse([S * 0.18, S * 0.18, S * 0.82, S * 0.82], outline=(34, 211, 238, 70), width=3)
rd.ellipse([S * 0.26, S * 0.26, S * 0.74, S * 0.74], outline=(139, 92, 246, 60), width=2)
img = Image.alpha_composite(img, ring)

# gradyan N
font_path = r"C:\Windows\Fonts\bahnschrift.ttf"
font = ImageFont.truetype(font_path, 520)

mask = Image.new("L", (S, S), 0)
md = ImageDraw.Draw(mask)
bbox = md.textbbox((0, 0), "N", font=font)
w, h = bbox[2] - bbox[0], bbox[3] - bbox[1]
md.text(((S - w) / 2 - bbox[0], (S - h) / 2 - bbox[1] - 20), "N", font=font, fill=255)

grad = Image.new("RGBA", (S, S), (0, 0, 0, 0))
gp = grad.load()
c1 = (34, 211, 238)
c2 = (139, 92, 246)
c3 = (232, 121, 249)
for y in range(S):
    for x in range(0, S, 4):
        t = (x / S) * 0.6 + (y / S) * 0.4
        if t < 0.5:
            tt = t / 0.5
            col = tuple(int(c1[i] + (c2[i] - c1[i]) * tt) for i in range(3))
        else:
            tt = (t - 0.5) / 0.5
            col = tuple(int(c2[i] + (c3[i] - c2[i]) * tt) for i in range(3))
        for k in range(4):
            if x + k < S:
                gp[x + k, y] = col + (255,)

text_layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
text_layer.paste(grad, (0, 0), mask)

# metin ışıltısı
tg = text_layer.filter(ImageFilter.GaussianBlur(36))
img = Image.alpha_composite(img, tg)
img = Image.alpha_composite(img, text_layer)

# alt çizgi vurgusu
line = Image.new("RGBA", (S, S), (0, 0, 0, 0))
ld = ImageDraw.Draw(line)
ld.rounded_rectangle([S * 0.36, S * 0.80, S * 0.64, S * 0.80 + 8], radius=4, fill=(34, 211, 238, 200))
img = Image.alpha_composite(img, line)

out_png = os.path.join(os.path.dirname(__file__), "icon.png")
img.save(out_png)

sizes = [(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]
img.save(os.path.join(os.path.dirname(__file__), "icon.ico"), sizes=sizes)
print("icon written", out_png)
