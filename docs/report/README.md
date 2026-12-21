# Final report

**Push vs Pull: Keeping P2P Data Synchronized** · CSC 466 term project ·
University of Victoria · December 2026

Rahil Wijeyesekera · Hamzah Banday · Prabhnoor Singh · Adithyakrishna Arunkumar

**[Download the final report (PDF, 28 pages)](push-vs-pull-final-report.pdf)**

Posted in the course Teams channel for the December 14 deadline. This copy is
the updated version of that report, exported December 20.

## Abstract

We compared two ways of keeping copies of a key-value store up to date. In
push mode, each peer forwards a change as soon as it accepts it. In pull mode,
peers periodically ask both neighbours for newer records. We ran both protocols
on TCP rings with four, eight and sixteen peers. All 160 benchmark runs reached
the expected final state.

On the eight-peer ring, push had lower 95th-percentile (p95) propagation time
and sent fewer application bytes in all 60 matched pairs. It sent fewer
messages in 50 pairs; in the other ten (one write per second, five-second
polling) pull sent 672 messages against 960 for push. With 100 ms of added
delay per message and one write per second, mean p95 was 0.41 seconds with push
and 1.76 seconds with half-second polling, rising to 17.29 seconds with
five-second polling.

For this workload we favour push. The message saving with slow polling cost
freshness and bytes, and it depends on our push design, which echoes each
update back to its sender. By calculation, omitting that echo would reduce 960
push messages to 540, below pull's 672. Our results apply to small records on
stable rings on one host, with all peers starting their polling timers together.

## Contents

1. Introduction and research questions
2. Background and related work
3. Data model and versioning
4. Push protocol
5. Pull protocol
6. Transport and traffic accounting
7. Experimental setup
8. Observation window
9. Metrics
10. Verification
11. Pilot study
12. Results: eight peers
13. Results: effect of ring size
14. Delay by hop distance
15. Message count and poll interval
16. Bytes per run
17. Idle traffic
18. Version coverage
19. Sensitivity to including the writer
20. Limitations
21. Further work: recovery after a missed write
22. Conclusion

Appendix A: Contributions and AI use · Appendix B: Per-seed p95 results

## Sources in this repository

The report cites repository revision `f423051`.

| Report reference | Location |
|---|---|
| [2] Design | [Proposal](../proposal/CSC466_Push_vs_Pull_Project_Proposal.pdf) · [midterm update](../updates/update-02-midterm.md) |
| [3] Implementation | [`src/pushpull/`](../../src/pushpull) · [experiment guide](../../experiments/README.md) |
| [4] Benchmark | [`results/raw/benchmark-2026-11-19/`](../../results/raw/benchmark-2026-11-19/plan.md) · [results index](../../results/README.md) |
| [5] Pilot | [`results/raw/pilot-2026-11-15/`](../../results/raw/pilot-2026-11-15/summary.json) |
| [6] Project history | [README](../../README.md) · [logbook](../../LOGBOOK.md) |

To re-verify the recorded metrics, run `experiments/summarize.py --audit` on a
copy of each batch. The report's extra calculations (Sections 14–19) used a
companion script, `replicate466.py`, which was submitted with the report and
is not in this repository.
