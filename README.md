# thesischeck

Check a thesis's data, statistics and references before the defence.

**Try it:** https://thesischeck.netlify.app · **Version:** 0.3 (prototype) · **Licence:** MIT

Postgraduate students now ask AI chatbots to run their analysis and suggest their sources. The result can look finished and still contain numbers that do not match the data, or references that do not exist. thesischeck is a free tool for students, supervisors and examiners who do not write code.

## What it checks

| Tab | Input | What it flags |
|---|---|---|
| **Data** | A CSV file and a short codebook | Missing-value codes left in the data, items that need reversing, categories stored as numbers, yes/no outcomes coded 1 and 2, and how many respondents each model really keeps |
| **Results** | A Word thesis (.docx) or pasted text | p-values that do not match their t, F, r or χ² statistic, coefficient rows where t is not B ÷ SE, ANOVA and model-summary tables that do not add up, impossible values |
| **References** | A Word thesis or a pasted reference list | DOIs that do not exist or belong to another paper, future dates, references not found in Crossref, and citations that do not match the list |

A flag means "look again". It is not a verdict.

## Privacy

Everything runs in the browser. Files are never uploaded or stored. In the References tab only, each reference entry is sent to the public [Crossref](https://www.crossref.org) service to look it up.

## Run it yourself

There is nothing to build. Download the files and open `index.html`, or put the folder on any web host.

To run the tests you need [Node.js](https://nodejs.org) 18 or later:

    node tests/run.js

## Limits of this version

- Reads CSV, not SPSS `.sav` files.
- Recognises statistics written in common formats only, so it can miss some.
- Has been tested on synthetic data and invented examples, not yet on a set of real theses. Its false-alarm rate is unknown.
- Crossref does not cover every African journal, book or report. "Not found" does not mean "invented".
- The interface is in English only.

## How it was made

The code was written with an AI assistant (Claude, by Anthropic) under the direction of Dr. Reuben Kinyuru Njuguna. P-values, reliability and descriptive figures were compared with standard Python statistics packages. The tests in `tests/` can be run by anyone.

## Pilot

In December 2026 we ran 20 small tests of two chatbots on the synthetic survey in `demo/`. The method, scoring rules, results and limits are in [`pilot/`](pilot/README.md).

## Files

- `index.html`, `app.js`: the page
- `stats.js`: probability functions
- `datacheck.js`, `resultscheck.js`, `refcheck.js`: the three checks
- `demo/`, `demo.js`: synthetic data and invented examples
- `mammoth.browser.min.js`: reads Word files ([mammoth.js](https://github.com/mwilliamson/mammoth.js), BSD-2-Clause, see `mammoth-LICENSE.txt`)

## Licences

Code: MIT. Synthetic data in `demo/`: [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Text in `pilot/`: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## Contact

Dr. Reuben Kinyuru Njuguna, Department of Business Administration, Kenyatta University, Nairobi, Kenya (njuguna.reuben@ku.ac.ke). Bug reports and suggestions are welcome in Issues. Please do not post real theses or respondents' data there.
