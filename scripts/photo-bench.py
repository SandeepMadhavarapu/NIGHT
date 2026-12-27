"""Synthetic image benchmark. Requires Pillow, DejaVu Sans and Tesseract English CLI."""
import io, json, subprocess
from PIL import Image, ImageDraw, ImageFont, ImageFilter
font = ImageFont.truetype("DejaVuSans.ttf", 30)
rows = []
for name in ["Furosemide", "Metformin", "Lisinopril", "Prednisone"]:
    for value in ["40", "0.5", "1.25", "10", "500"]:
        expected = f"MEDICINES\n{name} {value} mg by mouth once daily"
        page = Image.new("L", (900, 260), 255)
        ImageDraw.Draw(page).multiline_text((75, 65), expected, font=font, spacing=18, fill=0)
        for kind, image in [
            ("clean", page), ("tilted", page.rotate(6, resample=2, fillcolor=255)),
            ("blur", page.filter(ImageFilter.GaussianBlur(2))),
            ("small", page.resize((270, 78))), ("heavy blur", page.filter(ImageFilter.GaussianBlur(4)))
        ]:
            buf = io.BytesIO()
            image.save(buf, format="PNG")
            result = subprocess.run(["tesseract","stdin","stdout","-l","eng","--psm","6"],
                                    input=buf.getvalue(),capture_output=True,check=True)
            rows.append(dict(kind=kind, expected=expected, actual=result.stdout.decode().strip()))
print(json.dumps(rows, indent=2))
