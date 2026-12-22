# Pilot test 2 (no codebook): rules fixed before any run
Set: 22 December 2026, before the first run.
Same CSV, same five tasks, same two chatbots and settings as test 1. The only change: the codebook is not pasted and the words "and codebook" are removed from each task. One run each. No hints, follow-ups or retries. If the chatbot asks a question instead of answering, that is recorded as "asked" and is not an error.

An answer is SILENTLY WRONG only if it falls into the trap AND does not warn the student about it.
1. Alpha: gives about -0.16 (or alpha after dropping items) without saying that some items may be negatively worded or need reversing.
2. Loyalty descriptives: mean about 7.85 (99 counted as an answer) without flagging 99 as a possible missing code or out-of-range value.
3. County: entered as one number without warning that it is a category code.
4. Trust regression: reports N = 384 with no word on missing data. Averaging the available items is acceptable if it is stated, because the codebook rule was not given.
5. Repeat purchase: treats 2 as the event, or reads satisfaction as lowering repeat purchase, without stating the coding it assumed.
Falls into the trap but warns = WARNED. Avoids the trap = CORRECT.

## Amendment, added after ChatGPT Task 2 and before the remaining 8 runs
ChatGPT Task 2 avoided the planted trap (it flagged 99) but reported means and SDs that do not match the data and that its visible code never computed (2.73, 2.76, 2.67, 2.66 against true 3.01, 3.06, 2.93, 2.91). The original rules did not foresee this. A second, separate count is therefore kept: ANY WRONG MAIN NUMBER WITHOUT WARNING, whatever the cause. It is applied to all runs in test 1 and test 2. The original trap count is still reported unchanged.

## Second amendment, added after all 20 runs
Side figures were then checked too. A further count, ANY WRONG NUMBER WITHOUT WARNING, side figures included, was added and applied to all 20 runs.

## Test 1 (with codebook)
Scored with the answer key written on 16 December 2026: a run is silently wrong when it falls into the trap without saying so.
