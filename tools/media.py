# Converts the approved assets into web media. Usage: python tools/media.py <assets dir>
# Stills: webp 3840 (q86) + 1920 (q84); phone hold stills: native 2480x2160 crop centred on the form.
# Film: every frame of k1-k3, desktop 1920x1080 (q80) and phone 1240x1080 native crop (q80),
# packed 8 frames per atlas (2 columns x 4 rows), so the site makes ~90 requests instead of ~700.
import sys, os, cv2, numpy as np
from PIL import Image, ImageFilter
A = sys.argv[1]
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
os.chdir(R)
def save(im, path, q):
    im.save(path, "WEBP", quality=q, method=6)
for n in ["a1", "a2", "a3", "a4", "a5", "a6", "l1", "l2", "l3"]:
    im = Image.open(f"{A}/{n}.png").convert("RGB")
    assert im.size == (3840, 2160), (n, im.size)
    save(im, f"img/{n}-3840.webp", 86)
    save(im.resize((1920, 1080), Image.LANCZOS), f"img/{n}-1920.webp", 84)
    if n in ("a1", "a2", "a3", "a4"):
        save(im.crop((680, 0, 3160, 2160)), f"img/{n}-m.webp", 86)
    # lookbook pages: a 4:5 crop at native pixels, centred on the subject
    if n in ("a4", "l1", "l2", "l3"):
        cxp = {"a4": 0.503, "l1": 0.505, "l2": 0.478, "l3": 0.52}[n]
        x0 = int(round(cxp * 3840 - 864)); pg = im.crop((x0, 0, x0 + 1728, 2160))
        save(pg, f"img/{n}-page.webp", 85)
        save(pg.resize((864, 1080), Image.LANCZOS), f"img/{n}-page-s.webp", 84)
    # phone crop for the worn / atelier sections (3:4, native)
    if n in ("a5", "a6"):
        cxp = {"a5": 0.5, "a6": 0.45}[n]
        x0 = int(round(cxp * 3840 - 810)); save(im.crop((x0, 0, x0 + 1620, 2160)), f"img/{n}-m.webp", 85)
og = Image.open(f"{A}/a4.png").convert("RGB").resize((2286, 1286), Image.LANCZOS)
og.crop((543, 0, 543 + 1200, 630)).save("img/og.jpg", quality=88) if False else None
o = Image.open(f"{A}/a4.png").convert("RGB").resize((1200, 675), Image.LANCZOS).crop((0, 22, 1200, 652)); o.save("img/og.jpg", quality=88)
PER = 8
for k in (1, 2, 3):
    cap = cv2.VideoCapture(f"{A}/k{k}.mp4"); fr = []
    while True:
        ok, f = cap.read()
        if not ok: break
        fr.append(cv2.cvtColor(f, cv2.COLOR_BGR2RGB))
    print("k", k, len(fr))
    for kd, box in (("d", (0, 1920)), ("m", (340, 1580))):
        os.makedirs(f"film/k{k}/{kd}", exist_ok=True)
        w = box[1] - box[0]
        for a in range((len(fr) + PER - 1) // PER):
            sheet = Image.new("RGB", (w * 2, 1080 * 4))
            for j in range(PER):
                i = a * PER + j
                if i >= len(fr): break
                sheet.paste(Image.fromarray(fr[i][:, box[0]:box[1]]), ((j % 2) * w, (j // 2) * 1080))
            save(sheet, f"film/k{k}/{kd}/{a:02d}.webp", 80)
print("done")
