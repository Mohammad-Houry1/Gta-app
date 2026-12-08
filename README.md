# Crew Link

do the essential now it should be app not website don t use typescript use react only u can have everything hardcoded for now no need to add anything just purely design okay?

(Agreed: it's built as a mobile-first React app that installs to the home screen on iPhone and Android, not a native store app and not a website-style layout. Design only, everything hardcoded, no backend yet. Don't use Rockstar's actual fonts, icons, sounds, wallpapers or textures. Match the layout, spacing, gradients, banners and animation feel of the attached screenshots as closely as possible with original icons and art, a free condensed bold font for headings (like the GTA Art Deco Condensed Bold look), Poppins for body text, and original menu click, notification and mission passed sounds in the same spirit.)

GTA VI — Private Crew App
A private real-life multiplayer experience for 2–6 friends, available on iOS and Android. The objective is to recreate the GTA VI interface and mechanics as closely as possible, rather than creating a generic neon-themed app.
No public release, monetization or unnecessary social media features.

1. Crew & friendship system
Crew Link — animated connection between friends based on proximity.
Relationship Meter — individual friendship progression.
Crew Reputation — shared group progression.
Character Status — available, busy, sleeping, working or driving.
Player Stats — individual statistics and achievements.
Crew Name & Emblem — customizable group identity.
Check In — quickly check on a friend.
Meet Up — invite a friend to your current location.

2. Missions & hangouts
Create missions with a title, description, date and location.
Assign optional objectives to individual friends.
Main missions and side missions.
Daily optional objectives.
Random encounters when friends are nearby.
Mission countdown.
Accept, delay or decline a mission.
Mission accepted animation.
Mission passed animation.
Mission failed or cancelled animation.
Replay previous missions.
Secret missions.
Recurring missions.
Mission voting.
Live participant status.
Example:
LATE NIGHT MANOUSHE RUN
Meet the crew at the usual spot.
Tonight · 11:30 PM
2/4 PLAYERS READY
ACCEPT / DELAY / DECLINE

3. Relationship objectives & favors
[Friend] will appreciate this notifications.
Personalized objectives based on friends' preferences.
Favorite food, drinks and activities.
Favors owed.
Surprise objectives.
Birthday missions.
Friendship milestones.
Relationship boosts.
Inside-joke notifications.
Optional reminders to check on friends you haven't seen recently.
Example:
PICK UP HIS USUAL ORDER
Karim will appreciate this
Bring him his favorite coffee before meeting the crew.

4. Map, GPS & proximity
GTA-style 3D tilted minimap.
Pink GPS navigation routes.
Live player blips.
Live distance between friends.
Live arrival estimates.
Shared waypoints.
Proximity-triggered notifications.
Crew linked animation.
Saved safehouses.
Favorite hangout locations.
Activity blips.
Meet halfway suggestions.
Ghost mode.
Temporary location sharing.
Automatic meetup detection, with participant confirmation.
Proximity states: Over 2 km / 150 m – 2 km / Within 150 m (provisional, will be configurable).
When far apart: the connection between friend icons looks broken or glitchy — flickering static lines, hollow/dimmed portraits, muted radar grid, distance badge (4.2 km away • Signal Weak).
When close together: a smooth GTA-style pulse snaps the link together — neon-pink and cyan energy lines lock in, portraits light up in full color, banner pops up (CREW LINKED • IN RANGE).

5. Progress & statistics
Total hours spent together. Missions completed. Side missions completed. Longest hangout. Longest hangout streak. Distance traveled together. Most visited locations. Favors completed. Fastest arrival. Most reliable friend. Always late award. Most spontaneous friend. Individual XP. Crew XP. Unlockable achievements. Individual and group leaderboards.
Crew ranks: 1 Strangers, 2 Associates, 3 Partners, 4 Day Ones, 5 Ride or Die, 6 Vice City Legends.

6. Wanted level system
A fun representation of how spontaneous or chaotic a mission is.
★☆☆☆☆☆ Quick coffee
★★☆☆☆☆ Casual hangout
★★★☆☆☆ Night out
★★★★☆☆ Spontaneous adventure
★★★★★☆ Crazy road trip
★★★★★★ Absolute chaos

7. Communication
Private crew chat. Direct messages. Voice notes styled like radio transmissions. Ping a friend. Quick meetup invitation.
Quick actions: I'm outside. On my way. Running late. Come downstairs. Where are you? Let's go.
Radio wheel for selecting the current vibe. Music and playlist sharing. Urgent meetup invitations.

8. Memories & Snapmatic
GTA-style camera interface. Private crew gallery. Mission photo albums. Memory map. On This Day memories. Monthly crew recap. Yearly Crew Wrapped. Mission history timeline. Individual and group highlights.

9. Money & expenses
Record shared expenses. Split bills between participants. Track who owes whom. Mission budgets. GTA-style cash HUD. Payment settlement tracking. Money transaction notifications. No actual banking or payment processing required.

10. Notifications
New invitation — NEW MISSION AVAILABLE
Friend nearby — CREW MEMBER IN RANGE
Favor suggestion — [Friend] will appreciate this
Upcoming hangout — MISSION STARTING SOON
Friend arrives — CREW MEMBER ARRIVED
Meetup detected — CREW LINKED
Hangout completed — MISSION PASSED
Friendship milestone — RELATIONSHIP INCREASED
Achievement — AWARD UNLOCKED
Friend requests attention — INCOMING TRANSMISSION

11. GTA VI design
This is a core requirement, not an optional styling preference. References: pause menu, objective banners, minimap, settings (see attached screenshots). Match fonts feel, icon style, HUD textures, wallpapers and palm tree backgrounds, menu gradients, notification panels, map markers, menu navigation/notification/mission completion sounds, loading animations, menu transitions, relationship icons and animations, progress menu layout, exact spacing, borders, shadows and opacity, haptic feedback synchronized with animations.

Essential features — V1 (design with hardcoded data):
Private authentication and crew invitations
Friend profiles and availability status
Live location sharing and ghost mode
GTA-style minimap and GPS
Proximity detection and Crew Link animation
Mission creation and invitations
Mission acceptance, delay and cancellation
Push notifications
Friend appreciation objectives
Relationship meters
Check In and Meet Up
Quick communication actions
Mission Passed and Mission Failed screens
XP and crew progression
Mission history and basic statistics
GTA VI-style UI, sounds and animations
Notification and privacy settings

Character switching is completely removed. Everything else remains in the overall feature roadmap, with the essentials prioritized for the first version.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/08495c7c-2ba0-4089-91a3-3f6ca5387110).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
