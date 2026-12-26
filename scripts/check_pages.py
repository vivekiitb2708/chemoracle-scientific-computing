"""Use the pages like a person would, in one browser engine.

    pip install playwright && playwright install firefox
    python scripts/check_pages.py firefox        (or chromium, webkit)
"""
import os
import sys
import tempfile
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parent.parent
PAGE = (ROOT / "calibrate.html").as_uri()
EXPORT = (ROOT / "examples/instrument-export.csv").read_text(encoding="utf-8")


def main(engine):
    folder = Path(tempfile.mkdtemp())
    problems = []
    with sync_playwright() as play:
        browser = getattr(play, engine).launch(executable_path=os.environ.get("BROWSER_PATH"))
        page = browser.new_page()
        page.on("pageerror", lambda e: problems.append(str(e)))
        page.on("request", lambda r: problems.append(r.url) if r.url.startswith("http") else None)

        def save(button):
            with page.expect_download() as found:
                page.click(button)
            target = folder / f"{len(list(folder.iterdir()))} {found.value.suggested_filename}"
            found.value.save_as(target)
            return target

        # Map a file by hand. UTF-16, tabs and decimal commas, as some instruments write them.
        data = folder / "run.txt"
        data.write_bytes(EXPORT.replace(",", "\t").replace(".", ",").replace("\n", "\r\n").encode("utf-16"))
        page.goto(PAGE)
        page.set_input_files("#file", data)
        expect(page.locator("#todo")).to_contain_text("Choose the absorbance column")
        page.click("#acceptColumns")
        page.fill("#unit", "mg/L")
        page.click("#acceptRows")
        page.fill("#paste", "2 4 6 8 10")
        page.click("#applyPaste")
        page.click("#restSamples")
        for row, dilution in ((6, "2"), (8, "5"), (9, "2")):
            page.locator("#body tr").nth(row).locator("input").nth(1).fill(dilution)
        expect(page.locator("#answer")).to_contain_text("Of 4 samples: 3 with no problem found, 1 withheld.")
        expect(page.locator("#answer")).to_contain_text("36.70")
        page.fill("#d-lab", "Test laboratory")
        page.fill("#d-measured", "2026-12-20")
        expect(page.frame_locator("#preview").locator("body")).to_contain_text("Test laboratory")
        report, table, project, template = map(save, ("#saveHtml", "#saveCsv", "#saveProject", "#saveTemplate"))
        assert "10.03" in report.read_text(encoding="utf-8") and '"S4"' in table.read_text(encoding="utf-8")

        # Reopen the project in a new page. The report must be the same file.
        page.goto(PAGE)
        page.set_input_files("#project", project)
        expect(page.locator("#openMessage")).to_contain_text("All saved numbers match")
        assert save("#saveHtml").read_bytes() == report.read_bytes(), "The reopened report differs"

        # The example project was made in another browser engine.
        page.set_input_files("#project", ROOT / "examples/calibration-project.json")
        expect(page.locator("#openMessage")).to_contain_text("All saved numbers match")
        published = (ROOT / "examples/calibration-report.html").read_bytes()
        assert save("#saveHtml").read_bytes() == published, "The published report differs"

        page.goto(PAGE)
        page.set_input_files("#template", template)
        expect(page.locator("#openMessage")).to_contain_text("Template ready")
        page.set_input_files("#file", data)
        expect(page.locator("#openMessage")).to_contain_text("marked 6 rows")

        page.goto((ROOT / "lab.html").as_uri())
        expect(page.locator("#interval")).to_contain_text("10.03 ± 0.25 mg/L")
        page.set_input_files("#file", ROOT / "examples/standards.csv")
        expect(page.locator("#readnote")).to_contain_text("Read 6 rows")
        for name in ("index", "data", "calc", "audit", "eval", "research"):
            page.goto((ROOT / f"{name}.html").as_uri())
        version = browser.version
        browser.close()
    assert not problems, problems
    print(f"{engine} {version}: mapping, report, CSV, project, template and quick calibration work")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "chromium")
