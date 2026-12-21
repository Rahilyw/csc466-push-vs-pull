# Project Logbook

Push vs Pull: Keeping P2P Data Synchronized (CSC 466)

Newest entries first. Each entry covers what was done, who did it, any decisions or problems, and what's next.
Link to commits, PRs, meeting notes, or result files where they exist.

<!--
Entry template — copy this block to the top of the log:

## YYYY-MM-DD — Short title
**Who:** names
**Done:**
- ...
**Decisions / problems:**
- ...
**Next:**
- [ ] task (owner)
**Links:** commit / PR / meeting notes / results
-->

---

## 2026-12-21 — Project website finalized
**Who:** Rahil
**Done:**
- Merged the `final-presentation` branch into `main`, so the slides, script, speaker reading scripts, figures, plots and `experiments/plot.py` are published.
- Added the final report as [`docs/report/push-vs-pull-final-report.pdf`](docs/report/push-vs-pull-final-report.pdf) with an [overview page](docs/report/README.md) (abstract, contents, and where each cited source lives in the repository).
- Rewrote the homepage as the final project website: the question, design, findings with plots and hypothesis verdicts, the final presentation, a paraphrased summary of classmates' questions and our answers, limitations and future work.
- Aligned the homepage with the report: push echoes updates to its sender (an echo-free push would send 540 messages, fewer than 5 s pull's 672), all peers start polling together, and pull skipped versions in 726 write/peer pairs.
- Updated the contributions from the report's Appendix A and added each member's part of the presentation. Updated the deliverables table.

**Decisions / problems:**
- Classmates' questions are paraphrased without names because the site is public.
- The report's companion script `replicate466.py` was submitted with the report and is not in the repository.
- The final presentation video is in the course Teams channel and is not hosted here.

**Status of earlier open items:**
- [x] PR #2 merged
- [x] Comparison plots in `results/plots/`
- [x] Final report in `docs/report/`
- [x] Final presentation in `docs/presentations/`
- [x] Updates 1 and 2 posted in Teams (November 13)
- [x] Hamzah's and Prabhnoor's work credited (report Appendix A)
- [ ] Vercel check on `main` still unexplained; GitHub Pages is the published site
- [ ] A separate bi-weekly update 4 was not recorded

**Links:** [website](https://rahilyw.github.io/csc466-push-vs-pull/) · [final report](docs/report/README.md) · [final presentation](docs/presentations/final-presentation.pdf)

---

## 2026-12-19 — Replied to feedback on the final report
**Who:** Adithyakrishna Arunkumar / Adi
**Done:**
- A classmate suggested numbering each writer's writes with one sequence, so a pull request carries one number per writer instead of one version per key. Adi replied that saving about 13.2 bytes per request would close the 5 s byte gap (report Section 16). A writer's latest sequence number does not prove a peer received that writer's earlier updates to other keys, though, so missing updates would need tracking. A smaller summary also leaves pull's polling delay unchanged.

**Links:** [report overview](docs/report/README.md)

---

## 2026-12-14 — Final report submitted
**Who:** Prabhnoor (primary author), Hamzah (review), Rahil, Adi
**Done:**
- Posted the 28-page final report in the course Teams channel for the December 14 deadline. It covers the design, the 160-run benchmark, per-hop delay, the message-count model, bytes by message type, idle traffic, skipped versions, writer-sensitivity checks, limitations, a proposed outage experiment and per-seed appendices.
- New analysis beyond the presentation: push's sender echo (removing it would cut 960 messages to 540), per-hop delay (push about 101 ms per hop; pull about 243 ms for the first hop and about 500 ms for each further hop), and 726 skipped write/peer pairs under pull.
- Appendix A records contributions and AI use. An updated copy was exported on December 20.

**Links:** [report PDF](docs/report/push-vs-pull-final-report.pdf) · [overview](docs/report/README.md)

---

## 2026-12-06 to 2026-12-10 — Feedback on the final presentation
**Who:** Adithyakrishna Arunkumar / Adi, Prabhnoor
**Done:**
- Classmates highlighted the bytes result (pull's 672 messages still carried more bytes than push's 960) and the convergence and completeness checks. They asked whether a version-vector digest would let pull win on bytes, and whether push plus a slow background pull would help peers that were offline.
- Adi (December 8): a digest shrinks requests, but mismatched digests need an extra round trip. Both implementations were kept simple on purpose to isolate the push/pull trade-off. The hybrid was considered in the proposal but kept out of scope.
- Prabhnoor (December 10): compare digests on total bytes across the whole exchange, which seems most promising for large stores with few changes per poll. Test the hybrid with an outage and reconnect, measuring catch-up, recovery time and extra idle bytes.

**Links:** [discussion summary](README.md#discussion-and-feedback)

---

## 2026-12-02 — Final presentation recorded and posted
**Who:** Rahil, Hamzah, Adi, Prabhnoor
**Done:**
- Recorded the 30-minute, 20-slide presentation with all four members: Rahil (slides 1–3), Hamzah (4–12), Adi (13–15) and Prabhnoor (16–20). Rahil posted the video in the course Teams channel ahead of the December 4 deadline.

**Links:** [slides](docs/presentations/final-presentation.pdf) · [script](docs/presentations/final-presentation-script.md)

---

## 2026-11-29 to 2026-12-01 — Final presentation built
**Who:** Rahil
**Done:**
- Wrote the slide content, figures and a timed 30-minute script with rehearsal checkpoints. Hamzah's section is the time buffer, with [FLEX] lines that can be cut.
- Rebuilt the deck as a generated PowerPoint (`build_deck.js`) and generated the result plots from the verified summaries (`experiments/plot.py`).
- Added hypothesis verdicts, real-world examples (phone notifications, Bitcoin, Dynamo) and large-type reading scripts for each speaker.

**Links:** [deck source](docs/presentations/final-presentation-deck.md) · [plots](results/plots) · commits `004265e`…`8473aa3`

---

## 2026-11-29 — Windows reproducibility fix and remaining work
**Who:** Rahil
**Done:**
- Reviewed the repository after the benchmark. Code, the 160-run benchmark and its audits are complete; `main` matched `origin/main` and every local documentation link resolved.
- On a Windows checkout (Python 3.13.5), `python -m pytest` gave **81 passed, 3 failed** in `tests/test_summary.py`. Cause: `core.autocrlf` checked out `src/pushpull/*.py` with CRLF, so `source_fingerprint()` no longer matched the published `33b8d6e1…` fingerprint.
- Added `*.py text eol=lf` to `.gitattributes`, so the Windows checkout now reproduces the published fingerprint. No change to `src/pushpull/`.
- The summary-test fixture now plans against the archived pilot logs' own fingerprint, so later edits to `src/pushpull` do not break those checks.
- `summarize.py` now writes run paths with forward slashes; on Windows it had written backslashes into `summary.json`.
- Verified on Windows: **84 passed**. Reanalysis of copies of the pilot and the `peers8-rate1-pull5` batch reproduced both published summary files exactly (ignoring line endings).
- Opened [PR #2](https://github.com/Rahilyw/csc466-push-vs-pull/pull/2) from `fix/windows-reproducibility`.

**Decisions / problems:**
- First tried normalizing line endings inside `source_fingerprint()`, but any edit to `experiment.py` changes the fingerprint itself and breaks the match with published runs. Reverted in favour of `.gitattributes`.
- Existing Windows clones need a one-time re-checkout of the `.py` files to pick up LF.
- The Vercel check fails on PR #2 and also on `main`, so it predates this change. The site is published by GitHub Pages, whose checks pass. The Vercel build log has not been read yet.

**Next:**
- [ ] Review and merge PR #2 (team)
- [ ] Read the Vercel build log or disconnect the repository from Vercel (Rahil)
- [ ] Comparison plots in `results/plots/`: p95 and traffic against pull interval, ring-size scaling, idle traffic (unassigned)
- [ ] Final report in `docs/report/` (team)
- [ ] Presentation and demo in `docs/presentations/` (team)
- [ ] Bi-weekly update 4 covering the November 19 benchmark; confirm the due date (unassigned)
- [ ] Record whether updates 1 and 2 were posted on the course thread, or post them (Rahil)
- [ ] Hamzah and Prabhnoor add their work since the proposal to the logbook and README credits (Hamzah, Prabhnoor)

**Links:** [PR #2](https://github.com/Rahilyw/csc466-push-vs-pull/pull/2) · [`.gitattributes`](.gitattributes) · [summary validation](experiments/summarize.py) · [summary tests](tests/test_summary.py)

---

## 2026-11-20 to 2026-11-21 — Replied to feedback on Update 3
**Who:** Adithyakrishna Arunkumar / Adi, Rahil
**Done:**
- On peer churn: the pilot kept all peers online. Pull keeps polling, so a returning peer catches up. Push forwards only on first acceptance, so it can leave a peer permanently stale. Rahil proposed recording whether the peer ever converges, and testing a version exchange on reconnect.
- On pull's variable latency at 0 ms: each hop waits for the next poll and those waits add up. Suggested replaying writes at different offsets relative to the polls, or reporting the 10th, 50th and 90th percentiles.

---

## 2026-11-19 — Longer benchmark verification
**Who:** Adithyakrishna Arunkumar / Adi (`akaAdiArun`)

- Audited the sequential benchmark against the manifests and raw logs. All
  160 runs converged across eight batches, with zero timeouts, measured errors,
  crashes, or unfinished runs.
- Ran the full test suite after the measured queue exited. 84 tests
  passed in 21.69 seconds.
- Updated the shared README and current results pages with the verified study
  coverage, matched comparisons, and reproduction instructions.
- Confirmed that Project Update 3 was posted in Teams for the November 16 deadline.

[Verified results](results/README.md) · [Benchmark plan](results/raw/benchmark-2026-11-19/plan.md)

---

## 2026-11-19 — Longer benchmark launched and results audited
**Who:** Adithyakrishna Arunkumar / Adi (`akaAdiArun`)

- Started from `origin/main` at `58eac1c`. The baseline suite passed all 83 tests in 19.13 s. A separate four-run smoke batch converged at both added delays.
- Recorded the 60 s workload, 25 s settling and 20 s idle windows before starting the measured queue. The six eight-peer batches run in sequence before the two scaling batches. The pilot writes each batch manifest before launching workers.
- At the first checkpoint, four runs had converged with zero timeouts, measured errors, or crashes. They cover both modes and both delays at eight peers, 0.2 updates/s, a 0.5 s pull interval, and seed 1. The first batch has 16 more runs and the remaining seven batches have 140. The queue was still running when the checkpoint was recorded.
- Added a manifest audit for partial batches. It verifies the raw logs and reports convergence timeouts, measured errors, crashes, and unfinished entries separately. The focused metrics, summary, and store checks passed all 34 tests after the change. A separate reanalysis reproduced the original pilot summaries.
- Updated the shared README and GitHub Pages source with the verified pilot takeaway, benchmark coverage and contribution credit. GitHub Pages publishes the root of `main`. These changes are on the benchmark branch.

**Next:** Finish the measured queue and check the full batch summaries before publishing the updated homepage. Peer-outage measurements remain future work.

**Links:** [benchmark plan](results/raw/benchmark-2026-11-19/plan.md) · [results and audit links](results/README.md)

---

## 2026-11-18 — Verify experiment completeness before summarizing
**Who:** Adithyakrishna Arunkumar / Adi (`akaAdiArun`)
**Done:**
- Investigated a result-validation gap: copying only the five pull/0 ms runs out of the published 20-run pilot still produced a summary. Surviving seed sets alone cannot reveal an entirely missing configuration.
- Pilots now save a manifest of every planned directory/configuration and source fingerprint before starting workers. A failed pilot retains that full plan.
- Reanalysis requires the planned run set and rejects missing/extra results, changed configurations and source mismatches before replacing summaries. Raw CSV metric recomputation remains in place. Legacy runs require an explicit override and are marked `legacy_unverified` with a warning.
- Added 18 regression checks, including missing whole modes/delays, malformed plans, metadata mismatches, corrupted traffic counts, preservation of existing summaries, and planning before workers start.
- Reaudited all 20 published pilot runs using a clearly labeled retrospective manifest built from the published setup and recorded configurations. All passed; original measurements are unchanged. The plan is marked `archived_plan`, not preregistered.
- Verified `python -m pytest`: **83 passed in 22.73 s**. Focused pilot/summary checks: **29 passed in 3.53 s**. `git diff --check` passed. Updated the experiment guide, results notes and README.

**Next:**
- [ ] Run the remaining rate/interval/scaling comparisons with manifests generated before execution

**Links:** [pilot](experiments/pilot.py) · [summary validation](experiments/summarize.py) · [regression checks](tests/test_summary.py) · [audited pilot](results/README.md)

---

## 2026-11-16 — Configurable paired pilot runs
**Who:** Adithyakrishna Arunkumar / Adi (`akaAdiArun`)
**Done:**
- Added pilot CLI options for peer count, update rate, pull interval, key count and one or more one-way delays. The defaults still reproduce the existing 20-run setup; mode order still alternates by seed and workloads remain paired.
- Validate all configurations before creating output directories or starting workers. Reject duplicate seeds/delays and invalid values, including non-finite delays. Fractional delay labels preserve their values in result directory names.
- Added 11 CLI checks covering default run selection, invalid-input behaviour and a real paired three-process idle-only smoke run with custom parameters. This smoke run checks the CLI; it is not a new performance result.
- Verified `python -m pytest`: **65 passed in 18.65 s**. `git diff --check` passed. Updated the experiment guide with a future low-rate/2-second-poll example and the README test count.

**Next:**
- [ ] Use the new options for longer matched-seed measurements across the remaining rates, intervals and peer counts

**Links:** [pilot CLI](experiments/pilot.py) · [CLI tests](tests/test_pilot.py) · [experiment guide](experiments/README.md)

---

## 2026-11-15 — Seeded runner, measured pilot and repository organization
**Who:** Adithyakrishna Arunkumar / Adi (`akaAdiArun`)
**Done:**
- Built the seeded multi-process runner: independent spawned peers, fixed writers, regular update schedule, TCP ring synchronization, equal workload/settling/idle windows, cleanup and explicit timeout/error results.
- Added per-send event logs, raw workload/update/acceptance/traffic CSVs, JSON metadata, content fingerprints and final-record checks. Implemented propagation median/p95, final convergence, bytes/messages and idle rates.
- Added reanalysis that recomputes metrics from raw logs and rejects incomplete or mismatched comparisons. Paired workloads are identical across modes/delays for each seed; summary quantiles are means of per-run quantiles, with sample standard deviation across seeds.
- Extended coverage to **54 tests**, retaining the original four store tests. Verified `python -m pytest` (**54 passed**, 18.12 s) and `PYTHONASYNCIODEBUG=1 python -W error -m pytest` (**54 passed**, 19.26 s), using the workspace virtual environment and Python 3.12.14. `git diff --check` passed.
- Fixed an intermittent Python 3.12 pending-accept shutdown race exposed by the debug checks. Peers now own and join their socket accept loop; regression coverage stops peers while TCP connections are arriving.
- Ran **20 real eight-process pilot experiments**: modes push/pull × delays 0/100 ms × seeds 1–5. Each used rate 1/s, pull interval 0.5 s, 8 s workload + 2 s settling + 2 s idle. **20/20 converged**, all final records matched, 1,280 propagation samples, zero missing samples or recorded worker errors.
- Observed 128 push messages/run and 768 pull messages/run; idle rates were 0 and 64 messages/s respectively. These are pilot observations for this configuration, not full-study conclusions. Latency values and variation are in the results index and raw summaries.
- Reorganized the README around setup, implementation, experiments, evidence and team contributions; added the experiment guide and results index. Preserved Rahil's original store and historical updates. After completing code and the pilot, prepared project update 3 as Markdown and a three-page PDF at Adi's request, with test evidence, measured results and download links. The final report and course posting remain pending.

**Decisions / problems:**
- Publication was initially blocked by GitHub integration permissions. Rahil enabled access; the two implementation commits were pushed to `main` and GitHub confirmed author/committer `akaAdiArun`. Source for the pilot is `4484d97`; metadata also records a content fingerprint independent of author metadata.
- The earlier 25-test milestone passed its initial checks, but expanded debug verification exposed another intermittent shutdown issue; the 54-test suite verifies the final implementation including that fix.
- Single-host loopback timings, short windows and regular update/poll phases limit interpretation. In particular, the 0 ms pull median varies across seeds. Controller traffic is excluded; application framing is included.

**Next:**
- [ ] Longer runs across both rates and all pull intervals, then 4/16-peer scaling checks
- [ ] Investigate timing variability and repeat on a controlled host
- [x] Prepare project update 3 draft/PDF after the implementation and pilot
- [ ] Prepare the final report and presentations separately

**Links:** [experiment guide](experiments/README.md) · [findings and raw data](results/README.md) · [source commit](https://github.com/Rahilyw/csc466-push-vs-pull/commit/4484d975d41f721f8f2538412cdf3741312b8ad5)

---

## 2026-11-15 — TCP push/pull milestone verified locally
**Who:** Adi (`akaAdiArun`)
**Done:**
- Started local branch `adi/tcp-push-pull` from main `1324c57`. Verified the existing four store tests before implementation; networking and synchronization were still stubs.
- Implemented four-byte length-prefixed UTF-8 JSON over TCP, configurable one-way delay per frame, and sender message/byte counts by type. Bytes include application framing, excluding TCP/IP headers.
- Implemented push forwarding only for accepted newer versions, periodic pull with one summary request and one newer-records reply per neighbour, and in-memory monotonic acceptance events for later metric computation.
- Added real-loopback four-peer tests for final records in push and pull at both 0 ms and 100 ms added delay, bounded push forwarding under duplicate/stale injections, and exact pull request/reply counts and bytes (including empty replies).
- Added transport framing, malformed-frame, delay, timeout and peer-shutdown checks. A pending-frame shutdown test exposed a wait ordering issue on Python 3.12; handlers now close before waiting for the server to finish closing. The asyncio debug check also caught sockets left open when a handler was cancelled before its first step; a completion callback now closes them in that case.
- Verification on Python 3.12.14: `python -m pytest` — **25 passed**. Also verified with `PYTHONASYNCIODEBUG=1 python -W error -m pytest` — **25 passed**. Used a workspace virtual environment with pytest installed.
- Added README test commands and API/counter notes. Changes are local for review; no push, merge, PR, report, PDF or course post was made.

**Decisions / problems:**
- Followed the midterm's one-round-trip pull design. The four peers share an event loop in these tests but exchange synchronization traffic over real TCP sockets. This is correctness evidence, not a multi-process performance experiment.
- Acceptance events and counters are in memory; durable export and aggregate metrics remain runner work. Exchanges time out without automatic retries; background errors are retained on each peer.

**Next:**
- [ ] Build the seeded multi-process runner, durable logs and metric aggregation
- [ ] Run the planned repeated eight-peer experiments and idle windows; record actual results

**Links:** [peer](src/pushpull/peer.py) · [transport](src/pushpull/transport.py) · [peer tests](tests/test_peers.py) · [transport tests](tests/test_transport.py)

---

## 2026-11-13 — Bi-weekly update PDFs posted
**Who:** Adithyakrishna Arunkumar / Adi
**Done:**
- Posted bi-weekly update 1 and update 2 as PDFs in the course Teams channel.

**Links:** [update 1 PDF](docs/updates/update-01.pdf) · [midterm PDF](docs/updates/update-02-midterm.pdf)

---

## 2026-11-10 — Bi-weekly updates written
**Who:** Rahil
**Done:**
- Wrote bi-weekly update 1 (October 10–24) and the midterm update (October 25–November 10).
- Exported both to PDF. Re-ran `python -m pytest`: 4 passed.
- Recorded the pull change: one round trip, using `version_vector` and `newer_than`. Pull itself is not implemented.

**Decisions / problems:**
- Both updates are late. They describe only work that is in the log or the repository. Teammates still need to add anything that was not logged.
- The PDFs are not on the course thread yet.

**Next:**
- [ ] Post both PDFs on the October 10 course thread, with the website link
- [ ] Teammates add any missing work to section 6 of each update before that post
- [ ] Length-prefixed TCP, delay, and byte counts (team, 2026-11-17)
- [ ] Push, then pull (team, 2026-11-19)
- [ ] Four peers, both modes, same final versions (team, 2026-11-21)

**Links:** [update 1 PDF](docs/updates/update-01.pdf) · [midterm PDF](docs/updates/update-02-midterm.pdf) · [website](https://rahilyw.github.io/csc466-push-vs-pull/)

---

## 2026-11-10: Project repository and website set up
**Who:** Rahil
**Done:**
- Created this GitHub repository to serve as the project website and logbook.
- Added the submitted proposal ([PDF](docs/proposal/CSC466_Push_vs_Pull_Project_Proposal.pdf)).
- Added templates for bi-weekly updates and meeting notes, and a Python package skeleton for the testbed.

**Next:**
- [ ] Add every teammate as a collaborator on the repo
- [ ] Back-fill logbook entries for work done since the proposal (Weeks 1–4)
- [x] Write bi-weekly update 1 and update 2 (see the later entry on this date)
- [ ] Post both PDFs on the course thread

---

## 2026-10-10: Project proposal submitted
**Who:** Rahil, Hamzah, Prabhnoor, Adithyakrishna
**Done:**
- Submitted the project proposal: push vs pull synchronization in a P2P ring of Python peers, with versioned keys and one writer per key.
- Experiment plan: update rate (1/5 s vs 1/s), pull interval (0.5, 2, 5 s), added delay (0 vs 100 ms), 8 peers (plus 4 and 16), at least 5 seeds per configuration.
- Metrics: propagation delay (median, p95), bytes and messages, final convergence time, idle traffic.

**Links:** [Proposal PDF](docs/proposal/CSC466_Push_vs_Pull_Project_Proposal.pdf)
