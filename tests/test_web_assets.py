from html.parser import HTMLParser
from pathlib import Path
import tomllib
import unittest


ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "vgn_hub" / "web"


class AssetParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.scripts = []
        self.links = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "script" and "src" in attrs:
            self.scripts.append(attrs)
        elif tag == "link" and "href" in attrs:
            self.links.append(attrs["href"])


class WebAssetTests(unittest.TestCase):
    def test_local_assets(self):
        parser = AssetParser()
        parser.feed((WEB / "index.html").read_text(encoding="utf-8"))
        parser.close()
        scripts = [script["src"] for script in parser.scripts]
        self.assertTrue(scripts)
        self.assertLess(scripts.index("js/aura_canvas.js"), scripts.index("js/render_perf.js"))
        self.assertLess(scripts.index("js/render_perf.js"), scripts.index("js/main.js"))
        self.assertLess(scripts.index("js/command_palette.js"), scripts.index("js/main.js"))
        self.assertTrue(parser.links)
        for path in scripts + parser.links:
            with self.subTest(path=path):
                self.assertTrue((WEB / path).is_file())
        for script in parser.scripts:
            self.assertIn("defer", script)
            self.assertNotEqual(script.get("type"), "module")
        self.assertCountEqual(
            [src for src in scripts if src.startswith("js/")],
            [path.relative_to(WEB).as_posix() for path in (WEB / "js").glob("*.js")],
        )

    def test_mode_artwork(self):
        for name in ("mode-basic-bg.jpg", "mode-supreme-bg.jpg"):
            with self.subTest(name=name):
                self.assertTrue((WEB / "assets" / name).is_file())

    def test_packaged_scripts(self):
        with (ROOT / "pyproject.toml").open("rb") as project:
            packages = tomllib.load(project)["tool"]["setuptools"]["package-data"]
        self.assertIn("web/js/*", packages["vgn_hub"])
