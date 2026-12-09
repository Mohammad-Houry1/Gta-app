# Crew Link: architecture and game rules

How the app is put together, and the rules for missions, XP, levels and relationships. Numbers marked **(tunable)** are starting values to adjust after the crew has used the app for a few weeks.

Status: built (supabase/04, 05 and 06 SQL files): check-ins, crew confirmation, XP, relationship points and favors. Also built: player levels, crew awards, drift (applied when someone opens the app), shared locations with auto check-in within 150 m of the pin, and the no-show warning. Not built yet: Meet Up and Check In points (they need Radio).

## 1. Architecture

```
 Phone / browser (React + Vite, later wrapped as a native app)
   │  sign-in, reads and writes through supabase-js
   │  live updates through Supabase Realtime
   ▼
 Supabase (free tier)
   ├─ Auth: email + password, email confirmation, password reset (Gmail SMTP)
   ├─ Postgres: crews, profiles, invites, missions, responses, XP and relationship ledgers
   ├─ Row-level security: a member only ever sees their own crew
   ├─ Database functions: the only place XP and relationship points are given
   └─ Scheduled jobs (pg_cron): close confirmation windows, relationship decay
 Mapbox: map tiles, road routes, arrival times, place search
 Vercel: hosts the web app (later)
```

Principles:

- **The phone never awards points.** It asks; a database function checks the rules and writes the points. Anyone editing the app's code still can't give themselves XP.
- **Points live in ledgers, not counters.** Every XP or relationship change is one row (who, how much, why, which mission). Totals are sums. A mistake is fixed by adding a correcting row, and nothing is awarded twice for the same reason.
- **Everything is per crew.** Every table carries `crew_id`, and the security rules filter on it.

### Tables

| Table | Holds | Status |
|---|---|---|
| `crews` | name, later emblem | built |
| `profiles` | nickname (unique), crew, admin flag | built |
| `invites` | single-use codes, 7-day expiry, max 6 per crew | built |
| `missions` | title, description, start time, place, pin, stars, type, state | built |
| `mission_responses` | each member's accept / delay / decline | built |
| `mission_checkins` | who showed up, and when | built |
| `mission_reports` | the proposed end of a mission: start, end, who was there | built |
| `mission_votes` | each participant's confirm or dispute of a report | built |
| `xp_events` | ledger: user, amount, reason, mission | built |
| `relationship_events` | ledger: pair of members, points, reason | built |
| `favors` | a favor one member does for another; the friend confirms it | built |
| `member_locations` | each member's last shared position, deleted when sharing stops | built |

## 2. Mission lifecycle

```
 active ──(start time, first check-in)──► underway ──(someone ends it)──► confirming
    │                                                                   │
    └──(creator cancels)──► cancelled          majority confirms ───────┼──► passed  (XP given)
                                               majority disputes / ─────┴──► failed  (no XP)
                                               window closes short
```

1. **Active.** Created and waiting. Members accept, delay or decline. Accepting means "I plan to come", not "I came".
2. **Underway.** From the start time, members tap **I'm here** to check in. Later, with location sharing, the app checks them in automatically when they're within 150 m of the mission pin, and asks them to confirm. Only checked-in members are **participants**.
3. **Ending.** Any participant taps **End mission**. That creates a report: start time (the first check-in), end time (now, or an earlier time they pick), and the participant list.
4. **Confirming.** Every other participant gets a "Confirm the mission" alert with the report, and answers **Confirm** or **Dispute** (with an optional note). The person who ended it counts as a confirm.
5. **Result.** The confirmation rule below decides passed or failed. Points are given in the same step, once.

### Confirmation rule

| Participants | Passes when |
|---|---|
| 1 | Never: a solo mission can't pass. Crew missions need at least 2 people. |
| 2 | Both confirm. |
| 3 or more | More than half confirm, and fewer than half dispute. |

- **Window: 24 hours (tunable)** after the report. Votes after that don't count.
- When the window closes, a scheduled job settles it: majority confirmed means passed; otherwise failed.
- It can settle early: as soon as a majority confirms, or as soon as passing becomes impossible.
- **Disputed times:** a confirm can come with a corrected end time. The mission uses the **median** of everyone's end times, so one person can't stretch the hours.
- **Cap: 8 hours per mission (tunable).** A forgotten "End mission" can't turn into a 30-hour hangout.

## 3. Mission XP

Each participant earns the same mission XP once the mission passes:

```
mission XP = (base + minutes together) × stars bonus × group bonus
```

| Part | Value (tunable) |
|---|---|
| Base | Main mission 100, side mission 50 |
| Minutes together | 1 XP per minute, using the confirmed time, capped at 8 hours (480) |
| Stars bonus (wanted level) | ×1.0 at ★, +0.1 per extra star, ×1.5 at ★★★★★★ |
| Group bonus | ×1.0 for 2 people, +0.1 per extra participant, ×1.4 for 6 |

Each person also gets their own punctuality bonus, separate from the shared XP:

| Checked in | Bonus |
|---|---|
| Up to 10 min after the start | +25 XP ("On time") |
| 10–30 min late | +0 |
| More than 30 min late | +0, and counts toward the Always Late award |

A failed or disputed mission gives no XP. Declining never costs XP.

**Example.** Late Night Manoushe Run: main mission, ★★★, 4 people, 2 h 30 m confirmed.
(100 + 150) × 1.2 × 1.2 = **360 XP** each. Two of them were on time: +25 each.

**Crew XP:** the crew earns each passed mission's XP once (360 in the example), not once per person, so a bigger turnout doesn't inflate the crew rank twice.

## 4. Levels and ranks

### Player level

Reaching level *n* + 1 takes **500 × n** more XP (tunable): 500 to reach level 2, 1,000 more for level 3, and so on. Level 10 needs 22,500 XP in total. That's about two passed main missions a week for a few months.

### Crew rank

| Rank | Name | Crew XP needed (tunable) |
|---|---|---|
| 1 | Strangers | 0 |
| 2 | Associates | 1,000 |
| 3 | Partners | 3,000 |
| 4 | Day Ones | 6,000 |
| 5 | Ride or Die | 10,000 |
| 6 | Vice City Legends | 15,000 |

A level-up or rank-up shows the **AWARD UNLOCKED** or **RELATIONSHIP INCREASED** style pop-up, and later a push notification.

## 5. Relationships

Every **pair** of crew members has one shared score from 0 to 100. Karim–Sarah is the same number for both of them. The tiers already in the app stay:

| Score | Tier | Heart |
|---|---|---|
| 0–39 | Strained | muted violet, full break |
| 40–69 | Warming Up | lavender, short fissure |
| 70–89 | In Sync | solid pink |
| 90–100 | Unbreakable | warm coral |

**Starting score: 50 (tunable)**, which is Warming Up, for a new pair.

### What raises it

| Event | Points for the pair (tunable) |
|---|---|
| Both were participants in a passed main mission | +3 |
| Both were participants in a passed side mission | +2 |
| Each full hour together on that mission | +1, max +3 per mission |
| Completing a favor for this friend ("will appreciate this") | +5 |
| Meet Up invite accepted and both checked in | +2 |
| Check In answered within an hour | +1, once a day |

- **Daily cap: +10 per pair**, so one long day can't max out a relationship.
- All of it goes through the same confirmed-mission and ledger rules. Nobody can tap their way up.

### What lowers it

- **Drift:** after 14 days with no passed mission together, the pair loses 1 point per week, but never drops below 40 from drift alone. Friends drift, but neglect doesn't break a bond.
- **No-show:** you accepted, didn't check in, and didn't change your answer before the start: −2 with each person who did show.
- Declining or delaying ahead of time never costs anything.

## 6. Awards from the same data

Calculated from the ledgers and check-ins, so they need no extra tracking:

- **Most reliable:** highest share of accepted missions actually checked in to, over the last 30 days.
- **Always late:** most check-ins more than 30 minutes after the start.
- **Most spontaneous:** most passed missions created less than 3 hours before they started.
- **Longest hangout, longest streak, total hours together:** from confirmed mission times.

## 7. Open decisions

1. **Majority or everyone?** This proposal uses "more than half" for 3+ people. The stricter option is that every participant must confirm. That's safer, but one person who never opens the app blocks the XP for everyone.
2. **Solo missions:** no XP (proposed), or a small amount for personal errands?
3. **Confirmation window:** 24 hours (proposed) or shorter, like 6 hours?
4. **Who can cancel a mission:** only its creator and the admin (proposed), or anyone in the crew?
5. **XP numbers:** start with the table above and adjust after a few weeks of real use?

## 8. Build order

1. Check-ins, End mission, confirm/dispute votes and the scheduled settle job. Missions then pass on crew agreement.
2. `xp_events` and the XP formula inside the settle step. Real player level and crew rank in the HUD.
3. `relationship_events`, starting scores, the mission and favor gains, and the decay job. Real hearts on the roster.
4. Favors, Meet Up and Check In feeding the same ledgers.
5. Location sharing, which turns check-ins automatic and powers Crew Link.
