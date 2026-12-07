#!/usr/bin/env python3
"""Bundle index.html + css/ + js/ into a single tetris3d_inline.html
(written next to the repo root). Run from anywhere."""
import os, sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRIPTS = ["three.js", "music.js", "settings.js", "game.js", "env.js", "postfx.js"]
OUT = os.path.join(os.path.dirname(REPO), "tetris3d_inline.html")

html = open(os.path.join(REPO, "index.html"), encoding="utf-8").read()
css = open(os.path.join(REPO, "css/style.css"), encoding="utf-8").read()
html = html.replace('<link rel="stylesheet" href="css/style.css" />',
                    "<style>\n" + css + "\n</style>")
for name in SCRIPTS:
    js = open(os.path.join(REPO, "js", name), encoding="utf-8").read()
    if "</script" in js.lower():
        sys.exit("error: %s contains a closing script tag" % name)
    tag = '<script src="js/%s"></script>' % name
    if tag not in html:
        sys.exit("error: script tag not found for %s" % name)
    html = html.replace(tag, "<script>\n" + js + "\n</script>")
assert 'src="js/' not in html and 'href="css/' not in html
open(OUT, "w", encoding="utf-8").write(html)
print("wrote", OUT, len(html), "bytes")
