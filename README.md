# Push vs Pull: Keeping P2P Data Synchronized

**University of Victoria · CSC 466 · Fall 2026**

Rahil Wijeyesekera · Hamzah Banday · Prabhnoor Singh · Adithyakrishna Arunkumar

> **Project complete.** This page is the final project website.
> [Final report (PDF)](docs/report/push-vs-pull-final-report.pdf) ·
> [Final presentation](#final-presentation) ·
> [Verified results](results/README.md) · [Logbook](LOGBOOK.md) ·
> [Source code](https://github.com/Rahilyw/csc466-push-vs-pull)

## The question

A shared task list lives on eight peers, and someone ticks a box on one of them.
How long until every copy shows the change, how many messages and bytes does
that take, and what does staying in sync cost when nothing changes?

We compared two ways to keep replicated data synchronized in a peer-to-peer
network: **push** (send an update as soon as it is accepted) and **pull** (ask
neighbours for anything newer on a timer). The work builds on Demers et al.,
*Epidemic Algorithms for Replicated Database Maintenance* (PODC 1987). Our
contribution is a reproducible testbed and measurements, not a new protocol.

## What we built

This peer-to-peer key-value store keeps a copy of each key at every peer.
Each key has one writer, and increasing version numbers let peers recognize
older copies. Peers exchange updates over TCP with their two neighbours in a ring.

| Push | Pull |
|---|---|
| Forward a newly accepted version to both neighbours immediately. | Periodically send each neighbour a version summary. |
| Drop stale and duplicate records without forwarding. | Receive only newer records in one reply on the same TCP connection. |
| No periodic synchronization traffic while idle. | Polls continue during idle windows, including empty replies. |

The pull implementation follows the [midterm design](docs/updates/update-02-midterm.md):
one request and one reply per neighbour, replacing the proposal's older two-step
exchange. Each peer runs as its own process; the experiment controller starts
runs and collects logs but never relays synchronization records.

![Controller process above an eight-peer TCP ring](docs/presentations/figures/architecture.png)

## Findings

We ran **160 measured runs** (5 matched seeds per setting) over update rates of
1 per 5 s and 1 per s, pull intervals of 0.5, 2 and 5 s, 0 and 100 ms of added
one-way delay, and rings of 4, 8 and 16 peers. **All 160 converged**, with zero
timeouts, errors, crashes or unfinished runs, and all 58,560 expected
propagation samples were present. Every metric was recomputed from raw logs
against a manifest written before each batch started.

**For this workload we favour push.** Across the 60 matched eight-peer pairs,
push had the lower p95 propagation time and sent fewer application bytes in
every pair, and fewer messages in 50 of them. The full analysis is in the
[final report](docs/report/README.md).

| Hypothesis | Verdict | Evidence |
|---|---|---|
| **H1** Push spreads changes sooner | Supported | Push had the lower mean p95 latency in all 12 eight-peer settings. At 100 ms delay, pull's p95 was 4× to 43× push's. |
| **H2** Shorter pull intervals cut waiting but cost more requests | Supported, with a twist | At 1 update/s and a 5 s interval pull sent fewer messages than push (672 vs 960), but still more bytes (about 96 KB vs 91 KB), because every request carries a version per key. That message saving also depends on our push design echoing each update back to its sender; without the echo, push would send 540 (a calculation, not measured). |
| **H3** Pull pays for polling even when idle | Supported | Push sent 0 idle messages in every run. Pull sent 64 messages/s at 8 peers and a 0.5 s interval, and 128/s at 16 peers. |

**Pull's latency is set by its timer.** At 8 peers, 1 update/s and 100 ms
delay, pull's p95 grew from 1.8 s to 7.2 s to 17.3 s as the interval went from
0.5 s to 2 s to 5 s. Push stayed near 0.41 s.

![p95 latency by pull interval; push stays near 0.41 s](results/plots/latency-by-interval-8peers-rate1.png)

**Two formulas predict every message count:** push sends 2 × peers × updates
and pull sends 4 × peers × polls. In our runs pull broke even on messages at
roughly a 3.5 s interval (1 update/s) and 17.5 s (1 update per 5 s), and it
never broke even on bytes. Push as built echoes each accepted update back to
the neighbour it came from. Dropping that echo would cost N + 1 messages per
write instead of 2N and move the break-even past 6 s.

![Message-count model against measured runs](results/plots/crossover-model-8peers.png)

**Bigger rings stretch both tails.** Push's p95 is about hops × delay (203,
406 and 814 ms at 4, 8 and 16 peers with 100 ms delay); pull stayed 3.7× to
4.6× higher at every size.

![p95 latency for 4, 8 and 16 peers](results/plots/scaling-p95-100ms.png)

**Each hop costs pull more.** At 8 peers, 1 update/s and 100 ms delay, push
added about 101 ms per hop. Pull's first hop took about 243 ms and each further
hop about 500 ms, because the next peer must wait for its own poll.

**Pull can skip versions.** Because a reply carries only the newest record,
pull sometimes took a peer straight from version 1 to version 3. We counted 726
skipped write/peer pairs, up to 11.7% of samples at 1 update/s with 5 s polls,
and none with push. That is fine for a task list's current state, but not for
an application that must act on every transition.

**When would you choose each?**

| If your system… | Prefer | Because |
|---|---|---|
| Updates rarely or sits idle | Push | It sends nothing when nothing changes |
| Needs changes everywhere fast | Push | p95 ≈ hops × network delay |
| Can tolerate seconds of staleness and must cap message count | Long-interval pull | Fewer messages than our push, but more bytes and a long tail; an echo-free push would likely remove this advantage |
| Must act on every intermediate version | Neither alone | Needs an explicit history and delivery checks |
| Has peers that drop out and return | Push + occasional pull | Pull lets a peer catch up (not tested here) |

More plots: [latency vs messages trade-off](results/plots/tradeoff-8peers-100ms.png) ·
[messages and bytes](results/plots/traffic-8peers-rate1-100ms.png) ·
[idle traffic](results/plots/idle-traffic.png). The full per-setting table,
manifests and audits are in the [results index](results/README.md); the
[benchmark plan](results/raw/benchmark-2026-11-19/plan.md) has the exact commands.

An earlier 20-run pilot (shorter windows, 1 update/s, 0.5 s interval) showed the
same direction: 128 messages per run for push versus 768 for pull, and 0 versus
64 idle messages per second. See the [pilot summary](results/raw/pilot-2026-11-15/summary.json).

### Limitations

- One host over TCP loopback, with delay added in our own messaging layer: no
  loss, jitter or bandwidth limits.
- A stable ring: no crashes, disconnects or rejoins.
- All peers start their polling timers together and writes fall on whole
  seconds, so writes and polls can line up. Pull's per-hop delays and some
  split medians may change with randomized start times.
- Push echoes each update to its sender, which inflates its message and byte
  counts.
- One writer per key, so conflicting concurrent edits are out of scope.
- Five seeds per setting, reported as means ± sample standard deviation.
- Byte counts include our 4-byte frame prefix and JSON, not TCP/IP headers.

These limit how far the exact numbers carry to a real network; they do not
change the direction of the results.

## Final presentation

Our 30-minute final presentation was recorded with all four members and
posted to the course Teams channel on December 2, 2026.

| Speaker | Slides |
|---|---|
| Rahil Wijeyesekera | 1–3: the problem and the answer up front |
| Hamzah Banday | 4–12: design, method, verification and main results |
| Adithyakrishna Arunkumar | 13–15: the message-count model, idle traffic and scaling |
| Prabhnoor Singh | 16–20: when to choose each, limitations, takeaways |

[Slides (PDF)](docs/presentations/final-presentation.pdf) ·
[Slides (PowerPoint)](docs/presentations/final-presentation.pptx) ·
[Slide text](docs/presentations/final-presentation-deck.md) ·
[Full speaker script](docs/presentations/final-presentation-script.md)

## Discussion and feedback

Classmates' questions on our updates, presentation and report shaped how we
framed the results and what we list as future work. Paraphrased:

- **What happens when a peer drops out and comes back?** Pull keeps polling, so
  a returning peer is only slow: it eventually catches up from its neighbours.
  Push forwards an update only when it is first accepted, so a peer that missed
  it can stay stale for good. An outage test should record whether the peer
  ever converges, not just how long it takes.
- **Why did pull's latency vary so much between runs at 0 ms?** Each hop waits
  for the neighbour's next poll, and those waits add up across hops. In our
  runs every peer starts polling at the same instant and writes fall on whole
  seconds, so small timing differences decide which polling round carries a
  write. With 5 s writes and 5 s polls, one seed's median was 5,002 ms while
  the other four were 11 to 16 ms. Randomizing each peer's start phase would
  test this directly, and we report per-seed values in the report's appendix.
- **Would a digest or a per-writer sequence number let pull win on bytes?**
  Possibly. At a 5 s interval, saving about 13 bytes per request would close
  the byte gap. But a mismatched digest needs an extra round trip, and a
  writer's latest sequence number does not prove a peer has that writer's
  earlier updates to other keys. Any comparison should count every byte of the
  exchange. A smaller summary would not change pull's timer-driven latency.
- **Why not a hybrid of push plus a slow background pull?** We considered it
  in the proposal and kept the comparison to pure push and pull. From our
  model, one pull every 30 s on top of push would add about 112 messages per
  run (+12% at 1 update/s) and about 1 idle message/s instead of 64. This is
  an estimate, not a measurement.
- **Why does pull send fewer messages but more bytes at slow polling?**
  Requests are about 57% of pull's bytes at a 5 s interval: each one lists a
  version for every key the peer holds, roughly 143 bytes per pull message
  against 95 per push message.

## Future work

- **Randomized polling phases:** start each peer's timer at a random offset
  to test how much of pull's delay and variance came from aligned timers.
- **Peer outages and recovery:** disconnect a non-writer before a final
  update, reconnect it with its old data and no further writes, and measure
  whether and how fast it catches up in each mode.
- **Push plus periodic pull:** measure the recovery gained against the extra
  idle traffic.
- **Smaller pull summaries and an echo-free push:** digests or per-writer
  sequences for pull, and forwarding only away from the sender for push, all
  compared on total bytes across the whole exchange.
- **Real networks:** separate machines with real delay, loss and jitter.

## Quick start

```bash
python -m venv .venv
source .venv/bin/activate       # Windows: .venv\Scripts\activate
python -m pip install pytest
python -m pytest
```

The runtime, runner and result summaries use Python's standard library. The
broader `requirements.txt` also lists packages planned for data analysis/plots.

Run a short eight-process experiment:

```bash
python experiments/run.py --mode push --peers 8 --rate 1 --seed 1 \
  --duration 8 --settle 2 --idle 2 --delay-ms 100
```

Use `--mode pull --pull-interval 0.5` with the same seed and workload parameters
for the matching pull run. Each invocation creates a new timestamped directory
under `results/raw`. See the [experiment guide](experiments/README.md) for the
paired pilot command, every parameter, output formats and metric definitions.

## What is implemented

| Component | Behaviour and evidence |
|---|---|
| Versioned store | Increasing versions, designated-writer local writes, stale/duplicate rejection; original store tests retained. |
| TCP transport | Four-byte length prefix + UTF-8 JSON; configurable sender delay; exact application bytes/messages by type. |
| Push / pull peers | Forward only accepted push records; periodic one-round-trip pull; monotonic acceptance/send events. |
| Correctness checks | Four real-loopback peers in both modes at 0 and 100 ms; duplicate suppression, exact poll exchanges, framing and cleanup. |
| Experiment runner | One spawned process per peer; seeded writes, independent TCP ring, fixed workload/settling/idle windows, raw CSV/JSON. |
| Metrics | Propagation median/p95, final convergence/timeout, total messages/bytes and idle traffic; raw-log recomputation and planned-run completeness checks. |

For focused checks:

```bash
python -m pytest tests/test_transport.py tests/test_peers.py
python -m pytest tests/test_metrics.py tests/test_experiment.py
PYTHONASYNCIODEBUG=1 python -W error -m pytest
```

Single-process socket tests establish correctness. Multi-process runner tests
also verify separate worker PIDs, deterministic workloads, saved-log metrics,
cleanup after controller failure and explicit convergence timeouts. Performance
observations belong in [results](results/README.md), with their raw evidence and
limitations, rather than being inferred from test execution times.

## Benchmark settings

| Parameter | Values |
|---|---|
| Update rate | 1 update / 5 s; 1 update / s |
| Pull interval | 0.5 s; 2 s; 5 s |
| Added one-way delay | 0 ms; 100 ms per application message |
| Peers | 8 main; 4 and 16 scaling checks |
| Repetitions | Five matched seeds per configuration (160 runs) |
| Windows | 60 s of writes, 25 s settling, 20 s idle (105 s per run) |

The experiments use a stable ring on one host, with configurable added one-way loopback delay. Byte counts
include the four-byte application prefix and JSON and exclude TCP/IP headers
and controller messages. Acceptance
and send events use the shared host monotonic clock; raw logs make the summaries
auditable. The [experiment guide](experiments/README.md) explains deadlines,
missing samples, equal observation windows and quantile aggregation.

## Repository map

```text
src/pushpull/       store, TCP transport, peers, experiment orchestration, metrics
experiments/       command-line runner, matched-seed pilot, log reanalysis guide
tests/             store, socket, metrics and spawned-process checks
results/           findings index, raw run logs and reproducible summaries
LOGBOOK.md         dated contributions, verification and next tasks
docs/              proposal, updates, final presentation and final report
```

## Contributions

All four members co-authored the [project proposal](docs/proposal/CSC466_Push_vs_Pull_Project_Proposal.pdf)
and helped define the comparison between push and pull. The statement below
follows Appendix A of the [final report](docs/report/push-vs-pull-final-report.pdf),
with each member's part of the final presentation added.

- **Rahil Wijeyesekera** set up the repository, project website and logbook.
  He implemented the versioned store and its initial tests, wrote the first two
  project updates and fixed Windows reproducibility. He built the final slide
  deck, figures, plots and speaker scripts, and presented the opening.
  [Store and project setup](https://github.com/Rahilyw/csc466-push-vs-pull/commit/1cdcead)
- **Hamzah Banday** co-authored the proposal and contributed to project
  development and protocol design through team meetings, technical
  discussions and shared decisions. Reviewed the final report for technical
  accuracy and clarity, and presented the design, method and main results.
- **Prabhnoor Singh** co-authored the proposal and contributed to project
  development, experimental planning and protocol design. Primary author of
  the final report, responsible for its structure, technical documentation,
  results and discussion. Presented the design guidance, limitations and
  takeaways.
- **Adithyakrishna Arunkumar (Adi)** implemented the TCP push and pull
  protocols, loopback tests, the multi-process experiment runner and metrics.
  He ran the pilot and the longer benchmark and verified the manifests and raw
  results. He presented the message-count model, idle traffic and scaling.
  [Implementation history](https://github.com/Rahilyw/csc466-push-vs-pull/compare/1324c57...58eac1c) ·
  [Verified benchmark results](results/README.md)

Rahil, Adi and Prabhnoor answered classmates' questions in the course Teams
channel. The report's appendix also discloses its use of AI tools.

[Project logbook](LOGBOOK.md)

## Course deliverables

| Deliverable | Status | Link |
|---|---|---|
| Proposal | Submitted October 10, 2026 | [PDF](docs/proposal/CSC466_Push_vs_Pull_Project_Proposal.pdf) |
| Bi-weekly update 1 | Posted in Teams on November 13 | [Draft](docs/updates/update-01.md) · [PDF](docs/updates/update-01.pdf) |
| Midterm update | Posted in Teams on November 13 | [Draft](docs/updates/update-02-midterm.md) · [PDF](docs/updates/update-02-midterm.pdf) |
| Project Update 3 | Posted in Teams for the November 16 deadline | [Draft](docs/updates/update-03-networking-and-pilot.md) · [PDF](docs/updates/update-03-networking-and-pilot.pdf) |
| Final presentation | Video posted in Teams on December 2 (due December 4) | [Slides (PDF)](docs/presentations/final-presentation.pdf) · [Script](docs/presentations/final-presentation-script.md) |
| Feedback on the presentation | Answered in Teams | [Summary](#discussion-and-feedback) |
| Final report | Posted in Teams for the December 14 deadline | [PDF](docs/report/push-vs-pull-final-report.pdf) · [Overview](docs/report/README.md) |
| Feedback on the report | Answered in Teams | [Summary](#discussion-and-feedback) |
| Project website | Finalized December 21, 2026 | This page |
| Logbook | Complete | [Entries](LOGBOOK.md) |

The dated updates describe their original periods; their PDFs were not rewritten.

## References

A. Demers et al., “Epidemic Algorithms for Replicated Database Maintenance,”
*PODC*, 1987, pp. 1–12. [doi:10.1145/41840.41841](https://doi.org/10.1145/41840.41841)

R. Karp, C. Schindelhauer, S. Shenker and B. Vöcking, “Randomized Rumor
Spreading,” *FOCS*, 2000, pp. 565–574. [doi:10.1109/SFCS.2000.892324](https://doi.org/10.1109/SFCS.2000.892324)

G. DeCandia et al., “Dynamo: Amazon’s Highly Available Key-value Store,”
*SOSP*, 2007, pp. 205–220. [doi:10.1145/1294261.1294281](https://doi.org/10.1145/1294261.1294281)
