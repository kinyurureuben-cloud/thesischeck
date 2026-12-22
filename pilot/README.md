# Pilot, 22 December 2026

**Question:** when a student asks a chatbot for a typical thesis analysis, does the answer contain errors it does not warn about?

**Design:** five tasks, two chatbots (ChatGPT and Gemini), each once with a codebook and once without: 20 runs. The data, `../demo/pilot_survey_data.csv`, is a synthetic survey of 384 respondents with five planted traps. The tasks and codebook are in [`tasks.md`](tasks.md), every run is in [`results.csv`](results.csv), and the rules are in [`scoring_rules.md`](scoring_rules.md).

| Count | With codebook | Without codebook | All |
|---|---|---|---|
| Fell into a planted trap without warning (planned) | 0 of 10 | 0 of 10 | 0 of 20 |
| Fell into the trap but warned the student | 0 of 10 | 2 of 10 | 2 of 20 |
| Wrong main number without warning (added) | 0 of 10 | 1 of 10 | 1 of 20 |
| Any wrong number without warning, side figures included (added) | 1 of 10 | 2 of 10 | 3 of 20 |

**What went wrong**

- *ChatGPT, Task 2, no codebook.* It said it had excluded the missing-value code 99, then reported item means of 2.73, 2.76, 2.67 and 2.66. The correct means are 3.01, 3.06, 2.93 and 2.91. Its visible code never calculated them.
- *Gemini, Task 3, both conditions.* It gave the variance added by county as 0.130 (with codebook) and 0.185 (without). The correct value is 0.160 in both.

**Read this with care**

- Twenty runs on one dataset cannot give a reliable error rate. Each task was run once per chatbot and condition, and chatbots vary.
- The two "added" counts were defined after errors were seen, then applied to all 20 runs.
- An AI agent (Claude) wrote the data and answer key, entered the tasks and scored the answers. An independent check of the scoring has not yet been done.
- ChatGPT ran on the Go plan in an unpersonalised temporary chat, Gemini on a free account in Auto mode and a temporary chat. Neither page showed an exact model version.
