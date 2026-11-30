# Final presentation script: Push vs Pull

**Length:** 30:00 of speaking time, 20 slides. The text is about 3,300 words, or about
3,450 once the numbers are read aloud, which works out to 115 words per minute. That is a
little slower than conversation, to leave room for pointing at charts and for the three
speaker handovers.

**Speakers (proposed):** Rahil slides 1–5 (7:00) · Hamzah slides 6–9 (7:30) ·
Adi slides 10–13 (7:20) · Prabhnoor slides 14–20 (8:10).

**Deck:** [Gamma presentation](https://gamma.app/docs/pdhvay7hi6gxecd). Its 20 slides match
[final-presentation-deck.md](final-presentation-deck.md) one to one. Each heading gives
the slide's time budget and the running clock when it ends. Rehearse with a timer. If
you are more than 20 seconds behind at a checkpoint, skip the sentences marked
*(optional)* until you catch up. Every number comes from `results/README.md` and the
verified batch summaries.

---

## Slide 1 — Title · 0:30 · clock 0:30 · Rahil

Hi everyone. We're Rahil, Hamzah, Prabhnoor and Adi, and our project is "Push versus
Pull: Keeping Peer-to-Peer Data Synchronized." We built a small replicated key-value
store, gave it two different ways to spread updates, and ran 160 measured experiments to
find out what each one really costs. I'll set up the problem, Hamzah will explain the
system, Adi will present the results, and Prabhnoor will tell you what they mean.

## Slide 2 — One change, eight copies · 1:30 · clock 2:00 · Rahil

Picture a shared task list that lives on eight devices. Each device keeps its own full
copy, so it can keep working even if the others are slow or far away. When I tick a box
on my laptop, that change has to reach the other seven copies.

There are three questions we care about. First, speed: how long until every copy shows
the change? If my teammate's phone still shows the task as open fifteen seconds later,
that's a real problem. Second, cost: how many messages and how many bytes does it take to
get the change there? Every message uses bandwidth and processing time on someone's
machine. And third, a question that's easy to forget: what does staying in sync cost when
nothing is changing at all? Most real data sits idle most of the time, so that background
cost can matter as much as the cost of an update.

The same questions come up in peer-to-peer apps, replicated databases and configuration
systems. We wanted to measure them directly instead of guessing.

## Slide 3 — The answer up front · 1:30 · clock 3:30 · Rahil

Before we explain how we got there, here are the three numbers to remember.

First, a quick definition. When we say p95 latency, we mean the time by which 95 percent of
updates had reached a peer. It's the tail: the slow cases a user actually notices.

Number one: four to forty-three times. With 100 milliseconds of network delay and eight
peers, pull's p95 was between four and forty-three times longer than push's, depending on
how often pull checked.

Number two: zero versus sixty-four. When nothing was changing, push sent zero messages.
Pull, checking every half second, sent sixty-four messages every second, just to confirm
that nothing had changed.

Number three: two out of twelve. Pull sent fewer messages than push in only two of our
twelve eight-peer settings, and even in those two it sent more bytes.

So push wins most of the time. The rest of the talk is about why, by how much, and the one
situation where pull starts to look reasonable.

## Slide 4 — Same ring, two ways · 2:00 · clock 5:30 · Rahil

Here are the two strategies on the same ring of eight peers. We'll use these colours on
every slide: blue is always push, orange is always pull.

On the left, push. Peer zero writes a new version and immediately sends it to both of its
neighbours. Each neighbour that sees a newer version accepts it and forwards it on, so the
change ripples around both sides of the ring at once. Because it travels both ways, the
farthest peer, P4, is only four hops away instead of seven. If a peer receives a copy it
already has, it simply drops it, so the ripple stops by itself. The cost of each hop is one
message delay.

On the right, pull. Nobody announces anything. Instead, every peer asks both of its
neighbours, on a fixed timer, "here's what I have, do you have anything newer?" A change
only moves one hop each time somebody asks. So the cost of each hop is waiting for the next
poll, plus a request and a reply.

Notice that both strategies use the same ring, the same version numbers and the same
records. The only difference is who starts the conversation: the peer with the news, or
the peer that wants it. That one difference drives every result you'll see in this talk.

## Slide 5 — What we set out to test · 1:30 · clock 7:00 · Rahil

Our research question was: how does each approach trade update speed against
communication overhead as conditions change? We chose four conditions. Update rate tells
us how busy the system is. Pull interval is pull's main tuning knob. Network delay tells
us how each one behaves on a slower network. And ring size tells us how they scale.

This builds on Demers and colleagues' 1987 paper on epidemic algorithms for replicated
databases. They analysed push and pull mathematically and pointed out that pull keeps
sending requests even when there's nothing new. We are not proposing a new protocol. Our
contribution is a small, reproducible testbed, with every raw log published, and careful
measurements of two simple designs.

We had three hypotheses: push spreads changes sooner; shorter pull intervals cut waiting
but cost more requests; and pull pays for polling even when idle. Hamzah will now walk you
through what we built to test them.

## Slide 6 — What we built · 2:00 · clock 9:00 · Hamzah

Thanks, Rahil. Every peer is a separate operating-system process, not a thread, so they
really run concurrently and really talk over sockets. The eight peers are connected in a
ring over TCP, and each one only talks to its left and right neighbours. We chose a ring on
purpose. It's the simplest connected topology, and it makes hop counts easy to reason
about: in a ring of eight, the farthest peer is always four hops away.

Each peer holds a versioned key-value store with sixteen possible keys. Every key has
exactly one writer, and every write gets a higher version number. That rules out
conflicting edits, so we're measuring how updates spread, not how conflicts get resolved.
A peer accepts a record only if its version is newer than the one it already holds.

On the wire, every message is a four-byte length prefix followed by JSON, shown at the
bottom of the slide. TCP gives us a stream of bytes, not messages, so the prefix tells the
receiver where each message ends. It also lets us count the exact bytes of every message.

At the top is the controller. It starts the peers, tells writers when to write, and
collects the logs at the end, but it never relays a single synchronization record. All
push and pull traffic goes peer to peer over real sockets.

## Slide 7 — Push forwards once; pull asks in one round trip · 2:00 · clock 11:00 · Hamzah

Here are the actual message flows.

On the left, push. P0 writes version three and sends it to P1. P1 sees that it's newer,
accepts it, and forwards it to both neighbours, including back to P0. P0 already has
version three, so it drops it without forwarding. That version check is what stops updates
looping forever. Every peer forwards each update once to each neighbour, so push costs
exactly two messages per peer per update. Sixty updates on eight peers is 960 messages.

On the right, pull. P1 sends a pull request containing its version vector, which is just
the version it holds for each key. P0 compares that with its own store and replies with
only the newer records. Then P1 waits one interval and asks again. If nothing has changed,
the reply is empty, but both messages still cross the network. Every peer does this with
both neighbours, so pull costs exactly four messages per peer per poll.

One design note. Our proposal used two round trips: ask for a version list, then request
the missing records. For the midterm we cut it to one. With 100 milliseconds of delay, that
saves about 200 milliseconds per hop. So the pull we tested is the fairest version we could
build.

## Slide 8 — 160 runs, matched seeds, fixed windows · 2:00 · clock 13:00 · Hamzah

Here's the experiment. We varied four factors: update rate, one per five seconds or one
per second; pull interval, half a second, two seconds or five seconds; added one-way
delay, zero or 100 milliseconds; and ring size, eight peers for the main study, with four
and sixteen as scaling checks.

Every setting ran with five seeds. A seed decides which keys get written and with what
values, and push and pull replay exactly the same workload for the same seed. So every
comparison is on identical update sequences, not on different random luck. We also
alternated which mode ran first, so neither one always ran on a fresher machine.

The timeline on the right shows one run. Sixty seconds of writes, then twenty-five seconds
of settling, which is long enough for a change to cross four hops even at a five-second pull
interval. Then twenty seconds with no writes at all, where we measure idle traffic. Every
run lasts exactly 105 seconds, however fast it converges, so traffic counts compare fairly.

That's eight batches of twenty runs: 160 runs and four hours and forty minutes of
observation. We ran one batch at a time, so batches never competed for the processor.

## Slide 9 — We only trust numbers we can recompute · 1:30 · clock 14:30 · Hamzah

Before comparing speed, we checked that both protocols actually work. All 160 runs
converged, with every peer holding the same final value, version and writer for every
key. There were zero timeouts, errors, crashes or unfinished runs, and all 58,560 expected
propagation samples are in the logs. That's one sample for every update reaching every
peer.

Underneath that are 84 automated tests, covering framing, push, pull, the multi-process
runner and the metrics. *(optional)* Several were added after they caught real bugs, like
sockets left open when a peer shut down mid-connection.

We also built the analysis so it couldn't quietly mislead us. Before each batch, the runner
writes a manifest of every run it plans to do. The summary tool refuses to report anything
unless every planned run is present, and it recomputes every metric from the raw logs. So
every number you'll see next can be traced back to a raw log and checked by anyone. Adi
will now take you through the results.

## Slide 10 — Pull's latency is set by its timer · 1:50 · clock 16:20 · Adi

Thanks, Hamzah. This chart is eight peers at one update per second. The bars are pull's
p95 latency, light orange with no added delay and dark orange with 100 milliseconds. The
blue line near the bottom is push.

At a half-second interval, pull's p95 is about 1.1 seconds, or 1.8 with delay. At two
seconds it's 4.6 and 7.2. At five seconds it's 12 and 17.3 seconds. Push stays around 0.41
seconds with delay, and under ten milliseconds without it. Even the typical case shows the
gap: at five seconds with delay, pull's median was 7.2 seconds against push's 0.2.

That's the timer at work. A pulled update moves one hop per poll, so slower polling
stretches every hop. Delay hurts pull more, too, because every pull hop pays a full round
trip. Push had the lower p95 in all twelve eight-peer settings. And at one update every five
seconds, pull's latency looks almost the same, because it's set by the timer, not by how
often things change.

*(optional)* The error bars show the spread across the five seeds. They're tiny with delay
and wider without it, which Prabhnoor will come back to in the limitations. That supports
hypothesis one, and it also shows hypothesis two's first half: shorter intervals really do
cut waiting.

## Slide 11 — Every pull interval buys latency with messages · 1:40 · clock 18:00 · Adi

So pull's speed depends on its interval. The natural next question is what a faster
interval costs. This chart puts speed and cost together. Messages per run go across on a log scale, and
p95 latency goes up. The left panel is one update every five seconds, and the right is one
per second, both with 100 milliseconds of delay.

The orange points are pull's three intervals, and the line through them is pull's
trade-off curve. Going from five seconds down to half a second takes pull's tail from about
17 seconds to under 2, but its messages go up tenfold, from 672 to 6,720. There's no free
point on that curve.

Push is the blue dot in the bottom-left corner of both panels. At the low update rate it sent
just 192 messages, against 672 for pull's cheapest setting. At one update per second push
moves right, because its cost follows updates, but it stays at the bottom. If you had to
pick a pull interval, this is the chart you'd use: decide how stale a copy may be, then
read off what that costs.

## Slide 12 — Fewer messages isn't fewer bytes · 1:50 · clock 19:50 · Adi

This is the one place pull looked like it might win. Messages per run are on the left and
bytes on the right, at one update per second with 100 milliseconds of delay.

Push sent 960 messages. Pull at half a second sent 6,720, seven times more. At two seconds
it sent 1,696. But at five seconds pull sent only 672 messages, fewer than push.

Now look at the bytes. Even at five seconds, pull sent about 96 kilobytes against 91 for
push. Pull's messages are bigger. A push message is about 95 bytes, while pull's averaged
about 143 bytes at that setting, because every request carries a version for each key and a
reply can carry several records at once. So fewer messages didn't mean less data, and the
price was a 17-second tail instead of 0.4 seconds.

That crossover happened at five seconds both with and without delay. Those are the only two
of our twelve settings where pull sent fewer messages, and in both it still sent more bytes.
So hypothesis two holds, with a twist: longer intervals do save requests, and past a certain
point pull can even beat push on message count, but not on bytes and never on speed.

## Slide 13 — Two formulas predict every message count · 2:00 · clock 21:50 · Adi

We wanted to know whether that crossover was luck, so we wrote down a model. Push sends two
messages per peer per update, one to each neighbour. Pull sends four messages per peer per
poll, a request and a reply to each neighbour. At half a second, a 105-second run has 210
polls, and 210 times eight peers times four is exactly 6,720. Those two formulas are the
lines on this chart, and they match every message count in our data exactly. The dots are
the measurements.

Setting the formulas equal gives the break-even interval. At one update per second it's
about three and a half seconds, which is why only the five-second setting crossed over. At
one update every five seconds, pull would need to wait about seventeen and a half seconds
between polls, and a change could then take over a minute to cross the ring.

One subtlety. Our runs include forty-five seconds without writes, which pushes those
break-even points out. If writes never stopped, break-even would be two divided by the
update rate: two seconds at one update per second. Either way, the longer your quiet
periods, the better push looks.

What we like about this slide is that it turns our measurements into a tool. You don't need
to rerun the experiment to estimate the message cost of a different ring size or interval.
You can plug the numbers in. Prabhnoor will now cover idle traffic, scaling, and what all of
this means in practice.

## Slide 14 — Silence is free for push, not for pull · 1:20 · clock 23:10 · Prabhnoor

Thanks, Adi. This chart is the last twenty seconds of each run, when nothing was written.

Push sent zero messages in every configuration. There's nothing to forward, so it's silent.

Pull kept polling. With eight peers at a half-second interval, that's 64 messages per
second: eight peers, times two neighbours, times a request and a reply, every half second.
That's about 7.8 kilobytes per second. Left running for a day, it would be about five and a
half million messages and roughly 675 megabytes, all to confirm that nothing changed.
Longer intervals bring it down, to 16 per second at two seconds and 6.4 at five, and bigger
rings push it up, to 128 per second at sixteen peers. For a phone or a battery-powered
device, this is the cost you'd notice most, because the radio has to keep waking up. That
confirms hypothesis three.

## Slide 15 — Bigger rings stretch both tails · 1:30 · clock 24:40 · Prabhnoor

Here we kept one update per second, a half-second interval and 100 milliseconds of delay,
and changed the size of the ring.

Push's p95 was 203 milliseconds at four peers, 406 at eight and 814 at sixteen. That's almost
exactly the hop count times 100 milliseconds: the farthest peer is half the ring away, so
two, four and eight hops.

Pull has the same shape, but higher: 760 milliseconds, then 1,758, then 3,730. Each pull hop
pays a round trip plus the wait for the next poll. Pull's p95 stayed between about 3.7 and 4.6
times push's at every size, so adding peers didn't change which one wins. Traffic doubles with
the ring for both: push went from 480 to 1,920 messages, and pull from 3,360 to 13,440. A ring
is the worst case for hop count, and a better-connected topology would help both. Idle
traffic scales too: pull's idle rate was 32, 64 and 128 messages per second across the three
sizes, while push stayed at zero.

## Slide 16 — When would you choose each? · 1:40 · clock 26:20 · Prabhnoor

So what would we actually recommend? We think a project like this should end with advice
someone could use, so this table turns the results into choices.

If your system updates rarely or sits idle a lot, like a configuration service, use push. It
sends nothing when nothing changes, and its cost grows only with real updates.

If changes need to reach everyone quickly, like a shared document or a game lobby, use push
too. Its tail latency is roughly the number of hops times the network delay.

If you can tolerate several seconds of staleness and need to cap the number of messages at a
high update rate, a long-interval pull can send fewer messages. But expect more bytes and a
long latency tail.

And if peers drop out and come back, which we didn't test, the usual answer is a hybrid:
push for speed, plus an occasional pull so a returning peer can catch up on what it missed.
Demers and colleagues made a similar choice, backing up fast spreading with an occasional
full comparison between neighbours, and it's our main piece of future work.

## Slide 17 — What our results don't show · 1:20 · clock 27:40 · Prabhnoor

We want to be clear about the limits. Everything ran on one machine over loopback, with
delay added in our own messaging layer, so there's no packet loss, jitter or bandwidth
limit. The ring was stable, with no crashes or rejoins, which is exactly where pull is said
to shine. Our writes and polls are both regular, so at zero delay their timing can line up
differently between seeds, which explains some large standard deviations. With five seeds
we report means and standard deviations, not confidence intervals, so small differences
shouldn't be over-read. The big ones, seconds against milliseconds, are far outside that
noise. And byte counts exclude TCP and IP headers. At short intervals pull sends many more
small messages, so real headers would add more to its cost there. None of these limits
change the direction of our results, but they do limit how far the exact numbers carry over
to a real network.

## Slide 18 — What we learned, and what's next · 1:10 · clock 28:50 · Prabhnoor

Three lessons. First, verify before you measure. Writing the plan down before each batch, and
refusing to summarize incomplete data, caught real problems before they reached a chart.
Second, write down the model. Once we had two simple formulas, a surprising result became
something we could explain and predict.

Third, a more practical lesson: small engineering details decide whether results are
trustworthy. Matched seeds, fixed windows and a shared clock sound boring, but without them
none of the comparisons you saw would be fair.

Next steps: first, peer outages and recovery, which is where pull should earn its keep.
Second, the push-plus-pull hybrid from the last table, to measure what an occasional pull
actually costs. And third, the same experiments on real machines with real network delay,
loss and jitter.

## Slide 19 — Three takeaways · 0:50 · clock 29:40 · Prabhnoor

If you remember only three things from this talk, make it these. One: push had the lower
tail latency in all twelve eight-peer settings, often by seconds, and it's silent when idle. Two: pull is tunable, but its latency follows
its timer and its polling never stops. Three: the update rate decides. The rarer the
updates, the more clearly push comes out ahead. So for that ticked box on the task list:
push it.

## Slide 20 — Thank you · 0:20 · clock 30:00 · Prabhnoor

Thank you for listening. Our code, raw data and every result we showed are on GitHub at the
link on screen. We're happy to take your questions.
