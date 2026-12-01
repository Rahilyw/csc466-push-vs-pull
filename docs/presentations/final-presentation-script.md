# Final presentation script: Push vs Pull

**Length:** 30:00 of presenting, 20 slides, four speakers.

| Speaker | Slides | Time | Clock |
|---|---|---|---|
| Rahil | 1–3 | 4:00 | 0:00 → 4:00 |
| Hamzah (lead) | 4–12 | 18:00 (about 15:25 if every [FLEX] line is cut) | 4:00 → 22:00 |
| Adi | 13–15 | 4:00 | 22:00 → 26:00 |
| Prabhnoor | 16–20 | 4:00 | 26:00 → 30:00 |

**Deck:** [final-presentation.pptx](final-presentation.pptx), built by
[build_deck.js](build_deck.js) from [final-presentation-deck.md](final-presentation-deck.md)'s content.
This script follows its 20 main slides in order and is also copied into the speaker notes.
Slides 21–24 are backup slides for Q&A only; they have no time budget.

**Slide 4 builds in three clicks.** The `[→ click …]` cues mark where to press.

## How the timing works

- Under each slide heading, a ⏱ line gives the speaker, how long the slide gets, and the
  **clock time when you should click to the next slide**.
- Budgets assume about 115 words a minute (a little slower than conversation, so there is
  room to point at charts), plus 3 seconds per slide change and 5 seconds per handover.
- **Hamzah's block is the buffer.** Paragraphs marked **[FLEX]** are worth saying but
  safe to skip. With all of them, Hamzah runs 18:00; without any of them, about 15:25, which
  gives the team up to 2:35 of slack.
  If the clock is behind at a checkpoint, Hamzah skips [FLEX] lines until it catches
  up. Everyone else has no FLEX lines and should land on their checkpoint.
- Lines in `[→ …]` are stage directions: point at that part of the slide. Don't read them out.

## Rehearsal checkpoints

| Slide | Speaker | Budget | Click to next at | If Hamzah cut every [FLEX] |
|---|---|---|---|---|
| 1 Title | Rahil | 0:45 | 0:45 | 0:45 |
| 2 One change, eight copies | Rahil | 1:45 | 2:30 | 2:30 |
| 3 The answer up front | Rahil | 1:30 | **4:00** | 4:00 |
| 4 Same ring, two ways to spread a change | Hamzah | 2:20 | 6:20 | 6:20 |
| 5 What we set out to test | Hamzah | 1:25 | 7:45 | 7:25 |
| 6 What we built: 8 processes, one TCP ring | Hamzah | 2:25 | 10:10 | 9:15 |
| 7 Push forwards once; pull asks in one round trip | Hamzah | 2:05 | 12:15 | 10:55 |
| 8 160 runs, matched seeds, fixed windows | Hamzah | 1:50 | 14:05 | 12:20 |
| 9 We only trust numbers we can recompute | Hamzah | 1:40 | 15:45 | 13:50 |
| 10 Pull's latency is set by its timer | Hamzah | 2:15 | 18:00 | 15:50 |
| 11 Every pull interval buys latency with messages | Hamzah | 2:00 | 20:00 | 17:25 |
| 12 Fewer messages isn't fewer bytes | Hamzah | 2:00 | **22:00** | 19:25 |
| 13 Two formulas predict every message count | Adi | 1:45 | 23:45 | 21:10 |
| 14 Silence is free for push, not for pull | Adi | 1:10 | 24:55 | 22:20 |
| 15 Bigger rings stretch both tails | Adi | 1:05 | **26:00** | 23:25 |
| 16 When would you choose each? | Prabhnoor | 1:30 | 27:30 | 24:55 |
| 17 What our results don't show | Prabhnoor | 0:45 | 28:15 | 25:40 |
| 18 What we learned, and what's next | Prabhnoor | 0:45 | 29:00 | 26:25 |
| 19 Three takeaways | Prabhnoor | 0:45 | 29:45 | 27:10 |
| 20 Thank you | Prabhnoor | 0:15 | **30:00** | 27:25 |

Rehearse with a stopwatch running from 0:00. At each handover, the person taking over
reads the clock. More than 20 seconds behind means Hamzah cuts [FLEX] lines; more than 20
seconds ahead means slow down on the charts. Every number comes from `results/README.md`
and the verified batch summaries.

---

## Slide 1 — Title

> ⏱ **Rahil** · 0:45 · next slide at **0:45**

Hi everyone. We're Rahil, Hamzah, Adi and Prabhnoor, and our project is "Push versus
Pull: Keeping Peer-to-Peer Data Synchronized." We built a small replicated key-value
store, gave it two different ways to spread updates, and ran 160 measured experiments to
find out what each one really costs. I'll set up the problem. Hamzah will take you through
the system and the main results, Adi will explain the model behind them, and Prabhnoor
will tell you what it all means.

## Slide 2 — One change, eight copies

> ⏱ **Rahil** · 1:45 · next slide at **2:30**

Picture a shared task list that lives on eight devices. Each device keeps its own full
copy, so it can keep working even if the others are slow or far away. When I tick a box
on my laptop, that change has to reach the other seven copies.

There are three questions we care about. [→ Speed] First, speed: how long until every
copy shows the change? If my teammate's phone still shows the task as open fifteen seconds
later, that's a real problem. [→ Cost] Second, cost: how many messages and how many bytes
does it take to get the change there? Every message uses bandwidth and processing time on
someone's machine. [→ Silence] And third, a question that's easy to forget: what does
staying in sync cost when nothing is changing at all? Most real data sits idle most of the
time, so that background cost can matter as much as the cost of an update.

The same questions come up in peer-to-peer apps, replicated databases and configuration
systems. We wanted to measure them directly instead of guessing.

## Slide 3 — The answer up front

> ⏱ **Rahil** · 1:30 · next slide at **4:00**

Before we explain how we got there, here are the three numbers to remember.

First, a quick definition. When we say p95 latency, we mean the time by which 95 percent of
updates had reached a peer. It's the tail: the slow cases a user actually notices.

[→ 4× to 43×] Number one: four to forty-three times. With 100 milliseconds of network delay
and eight peers, pull's p95 was between four and forty-three times longer than push's,
depending on how often pull checked.

[→ 0 vs 64] Number two: zero versus sixty-four. When nothing was changing, push sent zero
messages. Pull, checking every half second, sent sixty-four messages every second, just to
confirm that nothing had changed.

[→ 2 of 12] Number three: two out of twelve. Pull sent fewer messages than push in only two
of our twelve eight-peer settings, and even in those two it sent more bytes.

So push wins most of the time. Hamzah will show you why, by how much, and the one
situation where pull starts to look reasonable.

## Slide 4 — Same ring, two ways to spread a change

> ⏱ **Hamzah** · 2:20 · next slide at **6:20**

Thanks, Rahil. Here are the two strategies on the same ring of eight peers. We'll use
these colours on every slide: blue is always push, orange is always pull.

[→ click 1: push spreads] On the left, push. Peer zero writes a new version and immediately sends it
to both of its neighbours. Each neighbour that sees a newer version accepts it and forwards
it on, so the change ripples around both sides of the ring at once. Because it travels both
ways, the farthest peer, P4, is only four hops away instead of seven. If a peer receives a
copy it already has, it simply drops it, so the ripple stops by itself. The cost of each
hop is one message delay.

On the right, pull. Nobody announces anything. [→ click 2: first poll] Instead, every peer asks
both of its neighbours, on a fixed timer, "here's what I have, do you have anything newer?"
A change only moves one hop each time somebody asks. So the cost of each hop is waiting for
the next poll, plus a request and a reply. [→ click 3: pull completes] With 100 milliseconds of delay, a push hop costs
100 milliseconds; a pull hop costs up to a whole interval plus 200.

Notice that both strategies use the same ring, the same version numbers and the same
records. The only difference is who starts the conversation: the peer with the news, or
the peer that wants it. That one difference drives every result you'll see in this talk.

## Slide 5 — What we set out to test

> ⏱ **Hamzah** · 1:25 · 1:05 without [FLEX] · next slide at **7:45**

Our research question was: how does each approach trade update speed against
communication overhead as conditions change? We chose four conditions. Update rate tells
us how busy the system is. Pull interval is pull's main tuning knob. Network delay tells
us how each one behaves on a slower network. And ring size tells us how they scale.

**[FLEX]** This builds on Demers and colleagues' 1987 paper on epidemic algorithms for
replicated databases. They analysed push and pull mathematically and pointed out that pull
keeps sending requests even when there's nothing new.

We are not proposing a new protocol. Our contribution is a small, reproducible testbed,
with every raw log published, and careful measurements of two simple designs.

[→ H1, H2, H3] We had three hypotheses: push spreads changes sooner; shorter pull intervals
cut waiting but cost more requests; and pull pays for polling even when idle. Here's what
we built to test them.

## Slide 6 — What we built: 8 processes, one TCP ring

> ⏱ **Hamzah** · 2:25 · 1:50 without [FLEX] · next slide at **10:10**

Every peer is a separate operating-system process, not a thread, so they really run
concurrently and really talk over sockets. [→ ring] The eight peers are connected in a ring
over TCP, and each one only talks to its left and right neighbours. We chose a ring on
purpose. It's the simplest connected topology, and it makes hop counts easy to reason
about: in a ring of eight, the farthest peer is always four hops away. We chose TCP because
it delivers reliably and in order, so a lost message can never be mistaken for a slow
protocol.

Each peer holds a versioned key-value store with sixteen possible keys. Every key has
exactly one writer, and every write gets a higher version number. That rules out
conflicting edits, so we're measuring how updates spread, not how conflicts get resolved.
A peer accepts a record only if its version is newer than the one it already holds.

**[FLEX]** [→ frame at the bottom] On the wire, every message is a four-byte length prefix
followed by JSON. TCP gives us a stream of bytes, not messages, so the prefix tells the
receiver where each message ends. It also lets us count the exact bytes of every message.
And because every peer runs on one host, they all share one clock, so latency is measured
without any clock skew.

[→ controller box] At the top is the controller. It starts the peers, tells writers when to
write, and collects the logs at the end, but it never relays a single synchronization
record. All push and pull traffic goes peer to peer over real sockets.

## Slide 7 — Push forwards once; pull asks in one round trip

> ⏱ **Hamzah** · 2:05 · 1:40 without [FLEX] · next slide at **12:15**

Here are the actual message flows.

[→ push panel] On the left, push. P0 writes version three and sends it to P1. P1 sees that
it's newer, accepts it, and forwards it to both neighbours, including back to P0. P0
already has version three, so it drops it without forwarding. That version check is what
stops updates looping forever. Every peer forwards each update once to each neighbour, so
push costs exactly two messages per peer per update. Sixty updates on eight peers is 960
messages.

[→ pull panel] On the right, pull. P1 sends a pull request containing its version vector,
which is just the version it holds for each key. P0 compares that with its own store and
replies with only the newer records. Then P1 waits one interval and asks again. [→ empty
reply] If nothing has changed, the reply is empty, but both messages still cross the
network. Every peer does this with both neighbours, so pull costs exactly four messages per
peer per poll. Keep that empty reply in mind: it comes back when we look at idle traffic.

**[FLEX]** One design note. Our proposal used two round trips: ask for a version list, then
request the missing records. For the midterm we cut it to one. With 100 milliseconds of
delay, that saves about 200 milliseconds per hop. So the pull we tested is the fairest
version we could build.

## Slide 8 — 160 runs, matched seeds, fixed windows

> ⏱ **Hamzah** · 1:50 · 1:25 without [FLEX] · next slide at **14:05**

Here's the experiment. [→ table] We varied four factors: update rate, one per five seconds
or one per second; pull interval, half a second, two seconds or five seconds; added one-way
delay, zero or 100 milliseconds; and ring size, eight peers for the main study, with four
and sixteen as scaling checks.

Every setting ran with five seeds. A seed decides which keys get written and with what
values, and push and pull replay exactly the same workload for the same seed. So every
comparison is on identical update sequences, not on different random luck. **[FLEX]** We
also alternated which mode ran first, so neither one always ran on a fresher machine.

[→ timeline] The timeline on the right shows one run. Sixty seconds of writes, then
twenty-five seconds of settling, which is long enough for a change to cross four hops even
at a five-second pull interval. Then twenty seconds with no writes at all, where we measure
idle traffic. Every run lasts exactly 105 seconds, however fast it converges, so traffic
counts compare fairly.

**[FLEX]** That's eight batches of twenty runs: 160 runs and four hours and forty minutes of
observation. We ran one batch at a time, so batches never competed for the processor.

## Slide 9 — We only trust numbers we can recompute

> ⏱ **Hamzah** · 1:40 · 1:30 without [FLEX] · next slide at **15:45**

Before comparing speed, we checked that both protocols actually work. [→ 160 / 160] All
160 runs converged, with every peer holding the same final value, version and writer for
every key. There were zero timeouts, errors, crashes or unfinished runs, and [→ 58,560] all
58,560 expected propagation samples are in the logs. That's one sample for every update
reaching every peer. Why does that matter? Because a protocol that silently lost an update
would look faster than it really is.

[→ 84] Underneath that are 84 automated tests, covering framing, push, pull, the
multi-process runner and the metrics. **[FLEX]** Several were added after they caught real
bugs, like sockets left open when a peer shut down mid-connection.

We also built the analysis so it couldn't quietly mislead us. Before each batch, the runner
writes a manifest of every run it plans to do. The summary tool refuses to report anything
unless every planned run is present, and it recomputes every metric from the raw logs. So
every number you'll see next can be traced back to a raw log and checked by anyone. Now,
the results.

## Slide 10 — Pull's latency is set by its timer

> ⏱ **Hamzah** · 2:15 · 2:00 without [FLEX] · next slide at **18:00**

This chart is eight peers at one update per second. For each run we take the 95th
percentile across all its propagation samples, then average that over the five seeds.
[→ bars] The bars are pull's p95, light orange with no added delay and dark orange with 100
milliseconds. [→ blue line] The blue line near the bottom is push.

At a half-second interval, pull's p95 is about 1.1 seconds, or 1.8 with delay. At two
seconds it's 4.6 and 7.2. At five seconds it's 12 and 17.3 seconds. Push stays around 0.41
seconds with delay, and under ten milliseconds without it. So even pull's fastest setting
is four times slower than push. Even the typical case shows the gap: at five seconds with
delay, pull's median was 7.2 seconds against push's 0.2.

That's the timer at work. A pulled update moves one hop per poll, so slower polling
stretches every hop. Delay hurts pull more, too, because every pull hop pays a full round
trip. Push had the lower p95 in all twelve eight-peer settings. And at one update every
five seconds, pull's latency looks almost the same, because it's set by the timer, not by
how often things change.

**[FLEX]** [→ error bars] The error bars show the spread across the five seeds. They're tiny
with delay and wider without it, which Prabhnoor will come back to in the limitations.

That supports hypothesis one, and it also shows the first half of hypothesis two: shorter
intervals really do cut waiting.

## Slide 11 — Every pull interval buys latency with messages

> ⏱ **Hamzah** · 2:00 · 1:35 without [FLEX] · next slide at **20:00**

So pull's speed depends on its interval. The natural next question is what a faster
interval costs. This chart puts speed and cost together. Messages per run go across on a
log scale, so each grid step to the right is ten times more messages, and p95 latency goes
up. The left panel is one update every five seconds, and the right is one per second, both
with 100 milliseconds of delay.

[→ orange line] The orange points are pull's three intervals, and the line through them is
pull's trade-off curve. Going from five seconds down to half a second takes pull's tail from
15 to 17 seconds down to under 2, but its messages go up tenfold, from 672 to 6,720.
There's no free point on that curve.

[→ blue dot] Push is the blue dot in the bottom-left corner of both panels. At the low update
rate it sent just 192 messages, against 672 for pull's cheapest setting. At one update per
second push moves right, because its cost follows updates, but it stays at the bottom.

**[FLEX]** If you had to pick a pull interval, this is the chart you'd use: decide how stale
a copy may be, then read off what that costs. A two-second target at one update per second
means half-second polling: about 6,700 messages per run, seven times push's.

## Slide 12 — Fewer messages isn't fewer bytes

> ⏱ **Hamzah** · 2:00 · next slide at **22:00**

This is the one place pull looked like it might win. [→ left chart] Messages per run are on
the left and bytes on the right, at one update per second with 100 milliseconds of delay.

Push sent 960 messages. Pull at half a second sent 6,720, seven times more. At two seconds
it sent 1,696. But at five seconds pull sent only 672 messages, fewer than push.

[→ right chart] Now look at the bytes. Even at five seconds, pull sent about 96 kilobytes
against 91 for push. Pull's messages are bigger. A push message is about 95 bytes, while
pull's averaged about 143 bytes at that setting, because every request carries a version
for each key and a reply can carry several records at once. So fewer messages didn't mean
less data, and the price was a 17-second tail instead of 0.4 seconds.

That crossover happened at five seconds both with and without delay. Those are the only two
of our twelve settings where pull sent fewer messages, and in both it still sent more bytes.
So hypothesis two holds, with a twist: longer intervals do save requests, and past a certain
point pull can even beat push on message count, but not on bytes and never on speed. Adi
will now show you that this crossover isn't luck.

## Slide 13 — Two formulas predict every message count

> ⏱ **Adi** · 1:45 · next slide at **23:45**

Thanks, Hamzah. We wanted to know whether that crossover was luck, so we wrote down a
model. [→ formulas] Push sends two messages per peer per update, one to each neighbour.
Pull sends four per peer per poll: a request and a reply to each neighbour. At half a
second, a 105-second run has 210 polls, and 210 times eight peers times four is exactly
6,720. [→ chart] Those formulas are the lines on this chart, the dots are our measurements,
and they match every message count we recorded.

Setting the two equal gives the break-even interval. At one update per second it's about
three and a half seconds, which is why only the five-second setting crossed over. At one
update every five seconds it's seventeen and a half seconds, and at that interval a change
would take over a minute to cross the ring. If writes never paused, break-even would
simply be two divided by the update rate. So the longer your quiet periods, the better push
looks, and you can estimate any ring size or interval without rerunning anything.

## Slide 14 — Silence is free for push, not for pull

> ⏱ **Adi** · 1:10 · next slide at **24:55**

Those quiet periods are this chart: the last twenty seconds of each run, when nothing was
written. Push sent zero messages in every configuration. There's nothing to forward, so it's
silent.

[→ tallest bars] Pull kept polling: 64 messages per second at eight peers and half a second.
That's eight peers, times two neighbours, times a request and a reply, twice a second. Left
running for a day, that's about five and a half million messages and 675 megabytes, all to
confirm that nothing changed. Longer intervals bring it down, and bigger rings push it up,
to 128 per second at sixteen peers. For a phone or a battery-powered device, this is the
cost you'd notice most, because the radio keeps waking up. That confirms hypothesis three.

## Slide 15 — Bigger rings stretch both tails

> ⏱ **Adi** · 1:05 · next slide at **26:00**

Last, we changed the ring size, at one update per second, half-second polling and 100
milliseconds of delay. [→ blue line] Push's p95 was 203 milliseconds at four peers, 406 at
eight and 814 at sixteen: almost exactly the hop count times 100 milliseconds, because the
farthest peer is half the ring away. [→ orange line] Pull has the same shape but higher:
760, 1,758 and 3,730 milliseconds, staying 3.7 to 4.6 times push at every size. Traffic
doubles with the ring for both: push went from 480 to 1,920 messages. A ring is the worst
case for hop count, and a better-connected topology would help both. But adding peers
doesn't change which one wins. Prabhnoor
will now turn all of this into advice.

## Slide 16 — When would you choose each?

> ⏱ **Prabhnoor** · 1:30 · next slide at **27:30**

Thanks, Adi. So what would we recommend?

[→ row 1] If your system updates rarely or sits idle, use push: it sends nothing when
nothing changes. [→ row 2] If changes must reach everyone quickly, use push too: its tail is
roughly hops times network delay. [→ row 3] If you can tolerate seconds of
staleness and must cap the message count, a long-interval pull sends fewer messages, but
more bytes and a long tail. [→ row 4] And if peers drop out and come back, which we didn't
test, use a hybrid: push for speed, plus an occasional pull so a returning peer can catch up.

[→ bottom row] You've used all three. Your phone gets push notifications over one shared
connection, so the radio can sleep instead of every app polling. Bitcoin is a hybrid: nodes
push a new transaction's ID, and peers missing it pull the full transaction. And
Amazon's Dynamo has replicas compare hash trees in the background, like our last row.

## Slide 17 — What our results don't show

> ⏱ **Prabhnoor** · 0:45 · next slide at **28:15**

First, the limits. Everything ran on one machine, with delay added in our own
messaging layer: no loss, jitter or bandwidth limit. The ring never had crashes
or rejoins, which is where pull is said to shine. Regular writes and polls add variance at
zero delay, and five seeds give means and standard deviations, not confidence intervals.
Byte counts exclude TCP and IP headers, which would add more to pull. None of this changes
the direction of our results.

## Slide 18 — What we learned, and what's next

> ⏱ **Prabhnoor** · 0:45 · next slide at **29:00**

Three lessons. Verify before you measure: a written plan, and a summary that refuses
incomplete data, caught real problems early. Write down the model: two formulas turned a
surprise into a prediction. And small details decide trust: matched seeds, fixed windows and
one clock make the comparisons fair.

Next: peer outages and recovery; the hybrid, where our model says a pull every thirty
seconds adds only about twelve percent more messages; and real machines with real delay.

## Slide 19 — Three takeaways

> ⏱ **Prabhnoor** · 0:45 · next slide at **29:45**

Three things to remember. [→ 1] Push had the lower tail latency in all twelve eight-peer
settings, and it's silent when idle. [→ 2] Pull is tunable, but its latency follows its
timer and its polling never stops. [→ 3] And the update rate decides: the rarer the updates,
the more clearly push wins.

[→ verdict row] So all three hypotheses held, with one twist: pull can send fewer messages,
but never fewer bytes. For that ticked box on the task list: push it.

## Slide 20 — Thank you

> ⏱ **Prabhnoor** · 0:15 · next slide at **30:00**

Thank you. Our code, raw data and every result we showed are on GitHub at the
link on screen. We're happy to take your questions.
