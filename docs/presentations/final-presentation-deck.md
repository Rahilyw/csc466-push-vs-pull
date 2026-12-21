# Push vs Pull: Keeping P2P Data Synchronized

<!-- Slide content for final-presentation.pptx (built by build_deck.js). Speaker notes and timing live in final-presentation-script.md. -->

CSC 466 Final Presentation · University of Victoria · Fall 2026

Rahil Wijeyesekera · Hamzah Banday · Adithyakrishna Arunkumar · Prabhnoor Singh

---

# One change, eight copies: how fast, and at what cost?

A shared task list lives on 8 peers. You tick a box on one of them.

- **Speed:** how long until every copy shows it?
- **Cost:** how many messages and bytes does that take?
- **Silence:** what does staying in sync cost when nothing changes?

---

# The answer up front

- **4× to 43×**: how much longer pull's p95 latency was than push's at 100 ms delay (8 peers)
- **0 vs 64**: messages per second while idle: push vs pull at a 0.5 s interval
- **2 of 12**: settings where pull sent fewer messages than push, and it still sent more bytes in both

---

# Same ring, two ways to spread a change

![Push forwards a write around the ring hop by hop; pull peers poll both neighbours every interval](figures/strategies-ring.png)

- **Push:** forward each new version to both neighbours immediately; drop duplicates
- **Pull:** every interval, ask each neighbour for anything newer, in one round trip

Builds in three clicks (figures/strategies-step0.png to step3.png): push reaches every peer in 4 hops; pull waits for a poll, then moves one hop per poll.

---

# What we set out to test

How does each approach trade **update speed** for **communication overhead** as update rate, pull interval, delay and ring size change?

- **H1** Push spreads changes sooner
- **H2** Shorter pull intervals cut waiting but cost more requests
- **H3** Pull pays for polling even when idle

Builds on Demers et al., *Epidemic Algorithms for Replicated Database Maintenance*, PODC 1987. Our contribution: a reproducible testbed and measurements, not a new protocol.

---

# What we built: 8 processes, one TCP ring

![Controller process above an 8-peer TCP ring; frames are a 4-byte length prefix plus UTF-8 JSON](figures/architecture.png)

- One writer per key, increasing versions → no conflicting edits
- The controller starts runs and collects logs; it never relays sync records

---

# Push forwards once; pull asks in one round trip

![Message flows: push forwards accepted versions and drops duplicates; pull sends a version summary and gets only newer records back](figures/message-flows.png)

- Push: **2 messages per peer per update**
- Pull: **4 messages per peer per poll**, even when the reply is empty
- We cut pull from two round trips (proposal) to one (midterm design)

---

# 160 runs, matched seeds, fixed windows

| Factor | Values |
|---|---|
| Update rate | 1 per 5 s · 1 per s |
| Pull interval | 0.5 s · 2 s · 5 s |
| Added one-way delay | 0 ms · 100 ms |
| Ring size | 8 peers · 4 and 16 for scaling |
| Seeds | 5 per setting, replayed by both modes |

![Each run: 60 s of writes, 25 s settling, 20 s idle; traffic counted over all 105 s](figures/run-timeline.png)

---

# We only trust numbers we can recompute

- **160 / 160** runs converged: 0 timeouts, errors, crashes or unfinished runs
- **58,560 / 58,560** propagation samples present
- **84** automated tests: framing, push, pull, multi-process runner, metrics
- A manifest of every planned run is written **before** each batch starts
- Every metric is **recomputed from raw CSV logs** before a summary is written

---

# Pull's latency is set by its timer

![p95 latency by pull interval at 0 and 100 ms; push stays near 0.41 s](../../results/plots/latency-by-interval-8peers-rate1.png)

8 peers · 1 update/s · pull p95 at 100 ms: **1.8 s → 7.2 s → 17.3 s** · push: **0.41 s**

---

# Every pull interval buys latency with messages

![p95 latency against messages per run; pull intervals form a curve, push sits in the low-latency corner](../../results/plots/tradeoff-8peers-100ms.png)

Push sits in the low-latency corner at both update rates.

---

# Fewer messages isn't fewer bytes

![Messages and bytes per run: push 960 messages / 91 KB; pull at 5 s 672 messages / 96 KB](../../results/plots/traffic-8peers-rate1-100ms.png)

At a 5 s interval pull sent **672** messages vs push's **960**, but **96 KB** vs **91 KB**.

---

# Two formulas predict every message count

![Model lines against measured points; break-even at about 3.5 s for 1 update/s and 17.5 s for 1 update per 5 s](../../results/plots/crossover-model-8peers.png)

- **Push = 2 × peers × updates** · **Pull = 4 × peers × polls**
- Break-even in our runs: **≈3.5 s** (1 update/s) and **≈17.5 s** (1 per 5 s)
- Under continuous writes it would be **2 ÷ update rate**: 2 s and 10 s

---

# Silence is free for push, not for pull

![Idle messages per second for pull configurations; push sent zero in every run](../../results/plots/idle-traffic.png)

Push: **0** idle messages everywhere. Pull: **64/s** at 8 peers and 0.5 s, **128/s** at 16 peers.

---

# Bigger rings stretch both tails

![p95 latency for 4, 8 and 16 peers; push 203, 406, 814 ms; pull 760, 1,758, 3,730 ms](../../results/plots/scaling-p95-100ms.png)

Push p95 ≈ hops × 100 ms. Pull stays **3.7× to 4.6×** higher at every size.

---

# When would you choose each?

| If your system… | Prefer | Because |
|---|---|---|
| Updates rarely or sits idle | **Push** | It sends nothing when nothing changes |
| Needs changes everywhere fast | **Push** | p95 ≈ hops × network delay |
| Can tolerate seconds of staleness and must cap message count | **Long-interval pull** | Fewer messages, but more bytes and a long tail |
| Has peers that drop out and return | **Push + occasional pull** | Pull lets a peer catch up (not tested here) |

**Where you've seen this:** phone notifications (push over one shared connection, so the radio can sleep) · Bitcoin (push a transaction's ID, pull the full transaction) · Amazon Dynamo (replicas compare hash trees in the background).

---

# What our results don't show

- One host, TCP loopback, delay added in our own messaging layer: no loss, jitter or bandwidth limits
- A stable ring: no crashes, disconnects or rejoins
- Regular writes and regular polls can line up, adding variance at 0 ms
- Five seeds per setting; we report means ± SD, not confidence intervals
- Bytes exclude TCP/IP headers

None of these change the direction of the results; they limit how far the exact numbers carry to a real network.

---

# What we learned, and what's next

- **Verify before you measure:** manifests and audits caught gaps early
- **Write down the model:** formulas turned a surprise into an explanation
- **Small details decide trust:** matched seeds, fixed windows and one clock
- **Next:** peer outages and recovery
- **Next:** a push + periodic pull hybrid
- **Next:** real machines, real network delay

**The hybrid, from our model (an estimate, not a measurement):** a pull every 30 s on top of push adds 112 messages per run (+12% on push's 960 at 1 update/s) and about 1 idle message/s instead of 64.

---

# Three takeaways

1. **Push** had the lower p95 in all 12 eight-peer settings and is silent when idle
2. **Pull** is tunable, but its latency follows its timer and its polling never stops
3. **The update rate decides:** the rarer the updates, the more clearly push wins

**H1 ✓ · H2 ✓** with a twist: fewer messages, never fewer bytes **· H3 ✓**

---

# Thank you. Questions?

github.com/Rahilyw/csc466-push-vs-pull (with a QR code: figures/repo-qr.png)

Rahil Wijeyesekera · Hamzah Banday · Adithyakrishna Arunkumar · Prabhnoor Singh

---

# Backup slides (for questions only)

- **Latency in all 12 eight-peer settings:** push and pull median and p95, with pull ÷ push p95 at 100 ms
- **Traffic in all 12 eight-peer settings:** messages, kilobytes and pull idle messages per second
- **How we measured:** how p95 is computed, how the 100 ms delay is added, why a ring
- **Why the 0 ms results vary between seeds:** pull medians ± SD at 0 ms and 100 ms

Numbers come from `backup-data.json`, exported from the verified batch summaries.
