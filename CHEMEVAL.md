# ChemEval · Reviewer guide

## A five-minute audition

1. Open **eval.html** locally alongside its scripts. Start with AN01. Decide whether each answer accounted for every term in the calibration equation.
2. Rate both responses before reading the draft reference. Identify the decisive step and supply a correction with units. Lock the review. The first verdict is retained for this session.
3. Try IN02 and AN02. Distinguish two unacceptable answers from two equally sound answers.
4. Export completed reviews as JSONL before closing the tab. Unlocked drafts stay in memory only. Restarting reshuffles positions.

Six analytical and six inorganic cases cover calibration, recovery, evidence quality, unit conversion, sample statistics, spin states, coordination geometry, charge balance, common-ion equilibrium and cell potential. These are AI-assisted teaching examples. Each reference needs independent scientific review before benchmark use.

## Rubric

| Dimension | 0 | 1 | 2 |
|---|---|---|---|
| Correctness | Central conclusion wrong | Material omission or incomplete result | Scientifically correct within stated assumptions |
| Reasoning | Unsupported or contradictory | Plausible with a missing step | Reproducible inference with adequate assumptions |
| Clarity | Ambiguous or misleading | Understandable with avoidable gaps | Clear notation, units and conclusion |

Choose the strongest acceptable response. Use tie for equally acceptable answers and neither if both fail. Prefer scientific correctness over presentation. Ratings remain separate because a polished answer can contain a decisive scientific error. Record the primary error per answer and additional issues in feedback. State the problematic claim, explain why it fails and give a corrected step. The software checks completion only. It cannot assess the quality of written feedback.

## Real outputs

Open the import panel and download the prompt file. Keep these files outside the public repository. Choose one method.

- Supply your own UTF-8 JSONL file. Each line needs **id**, **prompt** copied exactly, **models** (two distinct version labels) and **answers** (two strings in corresponding order). Use unique IDs and any subset of 1–12 cases. Maximum file size is 1 MB, with 16,000 UTF-16 code units per answer.
- Alternatively, use two trusted executable model wrappers that each read a single UTF-8 prompt on stdin and emit only the final answer on stdout. Python 3.10+ example for a POSIX terminal, with placeholder program paths and version labels below.

```sh
python scripts/collect_pairs.py ../chem-eval-prompts.jsonl ../pairs.jsonl \
  --programs /path/to/first-wrapper /path/to/second-wrapper \
  --labels first-version second-version
```

The collector runs each program once per prompt with a 300-second timeout and refuses to overwrite a result. Only run programs you control. External wrappers may incur costs or transmit prompts. Check authorization, model output rights and privacy first. Never put credentials in labels or exports. Retain a separate manifest of model versions, settings, prompts, sampling seeds if available and run dates. The collector records pair completion time. Import the resulting pairs file through the page.

## Reading the evidence

- Constructed cases use a draft preference key that follows randomized answer position. Agreement is the count matching the draft key over completed constructed reviews. It is not model accuracy.
- Imported cases share the prompt and reference only. The session report shows preference counts, ties, neither and mean correctness per model after all imported pairs are reviewed. Compare only matched prompt sets. Never pool constructed and imported records.
- The UI masks model labels. Wording, the public source, or an early export can unblind a reviewer. A facilitator should prepare batches, collect independent ratings and adjudicate disagreements before any training use. This small public set cannot establish broad model superiority.
- Each exported line retains displayed A/B order for answers, model labels and ratings, plus prompt, ID, version, source, verdict, feedback and draft reference. The source flag describes the import path. It does not authenticate provenance. Do not treat a tie or neither as a chosen/rejected pair.
- Node API in **eval-engine.js** exposes pairs(cases, jsonl), review(pair, preference, sixScores, twoErrors, feedback) and summary(records). Scores are ordered A correctness/reasoning/clarity then B in the same order. Run **node --test** to reproduce checks.

## Evaluation pilot

For a chemistry education team comparing two tutor revisions, agree on a private held-out set and rubric with the content lead. Compare the current spreadsheet review process with ChemEval using matched examples. Measure review minutes, missed critical errors against independent adjudication and reviewer disagreement. A paid pilot could deliver an annotated comparison, prioritized corrections and a follow-up retest. Consider repeat evaluations only if model updates recur and the team values the measured outcome. No customers or commercial results are claimed.
