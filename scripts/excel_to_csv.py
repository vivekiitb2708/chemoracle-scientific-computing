"""Extract a two-column range from a trusted local XLSX workbook."""
import argparse
import csv
from pathlib import Path
from openpyxl import load_workbook
from openpyxl.utils.cell import range_boundaries


def convert(source, sheet, area, target):
    left, top, right, bottom = range_boundaries(area)
    if right != left + 1 or not 3 <= bottom - top + 1 <= 500:
        raise ValueError("Select two numeric columns and 3–500 rows, excluding headers")
    book = load_workbook(source, read_only=True, data_only=False)
    try:
        rows = list(book[sheet].iter_rows(min_row=top, max_row=bottom,
                    min_col=left, max_col=right, values_only=True))
        if len(rows) != bottom - top + 1 or any(
                type(v) not in (float, int) for row in rows for v in row):
            raise ValueError("Select numeric values only, without formulas or blanks")
        with Path(target).open("x", newline="", encoding="utf-8") as out:
            csv.writer(out).writerows(rows)
    finally:
        book.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("source", "sheet", "area", "target"):
        parser.add_argument(name)
    convert(**vars(parser.parse_args()))
