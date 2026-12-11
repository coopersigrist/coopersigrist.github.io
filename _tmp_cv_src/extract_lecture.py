from pathlib import Path

src = Path(r"C:\CODE\Website\Manim_presentations\Linear Regression and Basis Expansion\lecture_player\index.html")
p = src.read_text(encoding="utf-8")
i = p.index("const SLIDES = ")
j = p.index("const TITLES = ")
k = p.index("const N = SLIDES.length")
raw_slides = p[i + len("const SLIDES = ") : j]
slides = raw_slides[: raw_slides.index("];") + 2]
titles = p[j + len("const TITLES = ") : k].strip().rstrip(";").strip()
out = Path(r"C:\CODE\Website\assets\js\lectures\linear-regression-data.js")
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(
    "window.LECTURE_SLIDES = " + slides + ";\nwindow.LECTURE_TITLES = " + titles + ";\n",
    encoding="utf-8",
)
print("slides", slides.count('"f"'), "bytes", out.stat().st_size)
