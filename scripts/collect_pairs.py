"""Run two trusted local answer programs on ChemEval prompt JSONL."""
import argparse
import json
import subprocess
from datetime import datetime, timezone
from pathlib import Path


def run(program, prompt):
    completed = subprocess.run([str(Path(program).resolve())], input=prompt,
                               encoding="utf-8", capture_output=True, timeout=300,
                               check=True)
    answer = completed.stdout.strip()
    if not answer or len(answer.encode("utf-16-le")) > 32000:
        raise ValueError("Expected 1–16000 UTF-16 units of answer text")
    return answer


def collect(prompts, programs, labels, output):
    if len(set(labels)) != 2 or any(not x.strip() for x in labels):
        raise ValueError("Choose distinct, nonempty model labels")
    if Path(output).exists():
        raise FileExistsError(output)
    rows = [json.loads(line) for line in Path(prompts).read_text(encoding="utf-8").splitlines()]
    if not 1 <= len(rows) <= 12 or len({r["id"] for r in rows}) != len(rows):
        raise ValueError("Expected 1–12 unique cases")
    results = []
    for row in rows:
        prompt = row["prompt"]
        answers = [run(program, prompt) for program in programs]
        results.append(json.dumps(dict(id=row["id"], prompt=prompt, answers=answers,
                                       models=labels, collected=datetime.now(timezone.utc).isoformat()),
                                  ensure_ascii=False))
    content = "\n".join(results) + "\n"
    if len(content.encode()) > 1000000:
        raise ValueError("Split the prompt file into smaller batches")
    with Path(output).open("x", encoding="utf-8") as dest:
        dest.write(content)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("prompts")
    parser.add_argument("output")
    parser.add_argument("--programs", nargs=2, required=True)
    parser.add_argument("--labels", nargs=2, required=True)
    args = parser.parse_args()
    collect(**vars(args))
