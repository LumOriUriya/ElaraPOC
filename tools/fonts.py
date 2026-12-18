# Downloads the Google Fonts (OFL) used by the site into fonts/ and writes fonts/fonts.css. Run once.
import re, urllib.request, os
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36"
FAM = [
  ("Gloock", "Gloock", "Gloock", {"latin", "latin-ext"}),
  ("Playfair Display", "Playfair+Display:wght@400", "PlayfairDisplay", {"cyrillic"}),   # Cyrillic for Gloock only
  ("David Libre", "David+Libre:wght@500", "DavidLibre", {"hebrew", "latin"}),
  ("Amiri", "Amiri:wght@400", "Amiri", {"arabic"}),
  ("Karla", "Karla:wght@400;500", "Karla", {"latin", "latin-ext"}),
  ("Manrope", "Manrope:wght@400;500", "Manrope", {"cyrillic", "latin"}),
  ("Assistant", "Assistant:wght@400;500", "Assistant", {"hebrew", "latin"}),
  ("Noto Sans Arabic", "Noto+Sans+Arabic:wght@400;500", "NotoSansArabic", {"arabic"}),
]
out = ["/* self-hosted Google Fonts (OFL), no request to Google */"]
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "fonts"))
for name, q, short, keep in FAM:
    css = urllib.request.urlopen(urllib.request.Request("https://fonts.googleapis.com/css2?family=" + q + "&display=swap", headers={"User-Agent": UA})).read().decode()
    subs = re.findall(r"/\* ([\w-]+) \*/\s*(@font-face \{.*?\})", css, re.S)
    print(name, sorted({s for s, _ in subs}))
    for sub, block in subs:
        if sub not in keep: continue
        wt = re.search(r"font-weight: (\d+)", block).group(1)
        url = re.search(r"url\((.*?)\)", block).group(1)
        fn = f"{short}-{wt}-{sub}.woff2"
        if not os.path.exists(fn):
            open(fn, "wb").write(urllib.request.urlopen(url).read())
        out.append(f"/* {sub} */\n" + block.replace(url, fn))
open("fonts.css", "w", encoding="utf-8").write("\n".join(out) + "\n")
print(len(out) - 1, "faces")
