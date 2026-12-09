# Crew Link product roadmap

Crew Link is a private GTA-inspired hangout app for 2–6 friends on iOS and Android. Its scope is one small crew with private installs. Character switching, public release, monetization, and public social features are out of scope.

See the [V1 scope and architecture](docs/v1.md) for what the prototype supports and what the private release needs. See the [visual reference guide](docs/design-reference.md) for the visual, sound, and motion direction.

## 1. Crew and friendship

- Crew Link connection animation driven by proximity.
- Relationship Meter for individual friendship progression, plus shared Crew Reputation.
- Availability statuses for available, busy, sleeping, working, and driving.
- Player statistics and achievements, plus customizable crew name and emblem.
- Check In and Meet Up with a friend, including an invite to your current location.

## 2. Missions and hangouts

- Create main and side missions with a title, description, date, and location.
- Optional objectives assigned to individual friends, daily objectives, and nearby random encounters.
- Mission countdown and live participant availability.
- Accept, delay, decline, cancel, and replay.
- Mission Accepted, Mission Passed, and Mission Failed or Canceled sequences.
- Secret missions, recurring missions, and crew voting.

### Mission card example

**LATE NIGHT MANOUSHE RUN**

Meet the crew at the usual spot.

- Tonight · 11:30 PM
- 2/4 players ready
- Accept · Delay · Decline

## 3. Favors and relationship objectives

- “[Friend] will appreciate this” suggestions based on favorite food, drinks, and activities.
- Favors owed, surprises, birthdays, friendship milestones, and relationship boosts.
- Inside-joke notifications and optional reminders to check on friends after a gap.

### Objective example

**PICK UP HIS USUAL ORDER**

Karim will appreciate this. Bring him his favorite coffee before meeting the crew.

## 4. Map, GPS, and proximity

- Tilted radar with pink navigation, player blips, live distances, and arrival estimates.
- Shared waypoints, saved safehouses, favorite hangouts, activity blips, and meet-halfway suggestions.
- Proximity alerts and a Crew Linked animation.
- Ghost Mode, temporary location sharing, and automatic meetup detection with participant confirmation.

| Provisional proximity | Distance      |
| --------------------- | ------------- |
| Weak signal           | Over 2 km     |
| Nearby                | 150 m to 2 km |
| In range              | Under 150 m   |

Make these thresholds configurable. The prototype currently treats 150 m as the start of nearby.

## 5. Progress and statistics

- Time together, missions and side missions completed, longest hangout, and longest streak.
- Distance traveled together, most visited locations, favors completed, and fastest arrival.
- Reliability, always-late, and spontaneity awards.
- Individual XP, crew XP, unlockable achievements, and individual and group leaderboards.

| Level | Crew rank         |
| ----- | ----------------- |
| 1     | Strangers         |
| 2     | Associates        |
| 3     | Partners          |
| 4     | Day Ones          |
| 5     | Ride or Die       |
| 6     | Vice City Legends |

## 6. Wanted level

The six-star scale describes how spontaneous or chaotic a hangout is.

| Stars  | Mission vibe          |
| ------ | --------------------- |
| ★☆☆☆☆☆ | Quick coffee          |
| ★★☆☆☆☆ | Casual hangout        |
| ★★★☆☆☆ | Night out             |
| ★★★★☆☆ | Spontaneous adventure |
| ★★★★★☆ | Crazy road trip       |
| ★★★★★★ | Absolute chaos        |

## 7. Communication

- Private crew chat, direct messages, radio-styled voice notes, and friend pings.
- Quick and urgent meetup invitations.
- Quick actions: I'm outside, On my way, Running late, Come downstairs, Where are you?, and Let's go.
- Radio wheel for the current vibe, plus music and playlist sharing.

## 8. Memories

- In-app camera, private crew gallery, and mission photo albums.
- Memory map, On This Day, and mission history timeline.
- Monthly recap, yearly Crew Wrapped, and individual and group highlights.

## 9. Expenses

- Record shared costs, split bills, see who owes whom, and set mission budgets.
- Cash HUD, settlement records, and expense notifications. Payments are settled outside Crew Link.

## 10. Notifications

The private release should deliver the following events on iOS and Android, including when the app is closed.

| Event                     | Notification                  |
| ------------------------- | ----------------------------- |
| New invitation            | NEW MISSION AVAILABLE         |
| Friend nearby             | CREW MEMBER IN RANGE          |
| Favor suggestion          | [Friend] will appreciate this |
| Upcoming hangout          | MISSION STARTING SOON         |
| Friend arrives            | CREW MEMBER ARRIVED           |
| Meetup detected           | CREW LINKED                   |
| Hangout completed         | MISSION PASSED                |
| Friendship milestone      | RELATIONSHIP INCREASED        |
| Achievement               | AWARD UNLOCKED                |
| Friend requests attention | INCOMING TRANSMISSION         |

## 11. Visual identity

Treat the game HUD references as a core design input. Prioritize condensed typography, a tilted minimap, sharp objective banners, recognizable relationship states, consistent menu spacing, and synchronized audiovisual cues. See the [reference guide](docs/design-reference.md) for how to apply those details using original or appropriately licensed material.
