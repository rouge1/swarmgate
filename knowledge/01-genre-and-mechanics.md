# Genre Research: Crowd / Multiplier-Gate Shooters and Runners

Purpose: understand the mechanics of the "Mob Control"-style genre (crowd growth through gates, cannon or runner control, base or finale) for an original three.js web game. This is research into genre mechanics only. Nothing here recreates any title.

## Method and status labels

- **[verified]** = page was fetched with WebFetch this session.
- **[search-only]** = URL was returned by WebSearch this session, but the page was not fetched. Claims from search-only URLs come from search-result summaries and need confirmation.
- **[general knowledge]** = my own background knowledge or arithmetic, not sourced from this session.
- Web tools worked this session. Several pages redirected (https to http) or were paywalled; noted where relevant. Four fetched pages were off-topic (gameanalytics ?p=11203 and ?p=16078, and the GameAnalytics homepage) and were excluded.

---

## 1. Mob Control (Voodoo)

### 1.1 Core loop
- A cannon fires a stream of units along a lane; units grow by passing through multiplier gates, then the army fights enemy mobs and destroys the enemy base. [verified: Mistplay guide; PocketGamer; App Store listing]
- Each run ends with the mob reaching the enemy base. [verified: Mistplay]
- Original hypercasual prototype was built by Voodoo's Paris studio in about one week, inspired by Fire Balls 3D. [verified: PocketGamer, Voodoo-sponsored article; company claim]
- Scale claims: over 100 million downloads [verified: Mistplay]; Voodoo says it generates "nearly $100 million in annual revenue" [verified: Voodoo.io, company claim]. A "$200M+" figure appears only as a headline link and is unverified.

### 1.2 Controls
- Firing a cannon of units in real time; you cannot redo shots. [verified: Mistplay]
- Moving the cannon to line up with gates. [verified: Gamezebo]
- Advice: "Shoot a few units, move, then shoot a few more." [verified: Gamezebo]
- **Drag to aim** was found only in a search summary (Mistplay, search-only snippet; the fetched Mistplay page does not describe aiming). **Hold to fire** is not confirmed by any source. Treat both as the brief's description, not as researched facts.

### 1.3 Gates
- **Multiplier gates** x2, x3, x4 are cited. [verified: Gamezebo]
- **Additive gates** +1, +2, +4 are cited. [verified: Mistplay]
- Worked example from the source: "Entering a +2 gate followed by an x3 gate... can turn a small mob of 10 into 60 in a single move." [verified: Mistplay]
- Tip: x2 then x3 yields more than a single x4 (2 × 3 = 6 > 4). [verified claim: Gamezebo; arithmetic is general knowledge]
- Tip: alternating +1 and +2 is suggested over a single +4. [verified: Mistplay]
- Tip: "do quick math" to compare gate combinations; use the route that maximizes the final number. [verified: Mistplay, Gamezebo]
- Moving gates exist; matching the cannon's speed to a moving gate maximizes multiplication (unless a higher-value gate is easier to hit). [verified: Gamezebo]
- Speed-boost tiles/pads move the mob faster at the risk of missing multiplier gates. [verified: Mistplay]
- **Subtractive gates**: not confirmed. Mistplay says enemy barriers and counterattacks shrink the mob, which is damage, not a gate. [verified as damage; subtract gate unconfirmed]

### 1.4 Units and champions
- **Normie mobs**: basic units that multiply through gates. [verified: Mistplay]
- **Knight mobs**: tougher units with high health and stronger hits. [verified: Mistplay]
- **Giants**: fired from the cannon; multiply as they advance; expensive to upgrade; leftover giants can carry into the next level. [verified: Gamezebo; Mistplay for enemy-side giants]
- **Champions**: deployed to break through enemy mobs toward the base; e.g., Explodon (Jump and Crush area damage) and Rocket Barrage (unlocks with progress). [verified: App Store listing; Mistplay]
- **Cannons**: unlockable and levelable; fire-rate and reward upgrades are prioritized. [verified: App Store listing; Gamezebo]

### 1.5 Enemies, waves, bases
- Enemy mobs, giants, bosses and smaller fast obstacles. Bosses have unique abilities. [verified: Mistplay]
- Enemies attack "from multiple directions." [verified: Gamezebo]
- Enemy bases must be hit a set number of times to win a level. [verified: Gamezebo]
- Wave counts, spawn timings and HP values were not found. [unconfirmed]
- Boss Levels offer extra bonuses. [verified: App Store listing]

### 1.6 Level structure
- Progression runs through levels; each adds new elements (speed boosts, multipliers, moving gates). [verified: App Store listing; Gamezebo]
- Level counts and per-level length were not found. [unconfirmed]
- Progression tiers are named "from Fabled to God." [verified: Mistplay]

### 1.7 Progression and meta
- Winning battles unlocks card packs of varying rarity; cards unlock and level Cannons, Mobs and Champions in an armory, and each can be evolved. [verified: App Store listing]
- Competitive layer: Championship Stars climb a "Champions League"; a monthly Season Pass adds quests, tiers, and new heroes, Cannons and skins. [verified: App Store listing]
- Base layer: a Base Invasion mode raids rival bases for coins and bricks; Revenge and Counter-Attack respond to attacks; winning battles earns shields that block raids. This is asynchronous PvP-style meta, not real-time multiplayer. [verified: App Store listing]
- Booster mechanics: boosters swell the crowd; watching ads can give bigger boosts. [verified: Mistplay]

### 1.8 Monetization
- Free to play, ad-supported. Ads removable via "No Ads" or VIP Club. [verified: App Store listing]
- IAP prices on the captured listing: Season Pass $6.99; Skip Ticket packs $2.99 and $6.99; Premium Gifts $4.99; Endless Loot $2.99 and $4.99; Save the Loots $0.99; Medium Card Pack Bundle $1.99. Prices may have changed. [verified: App Store listing]
- Users complain about frequent ads, especially in ad-watching loops for battles and bonuses. [verified: App Store listing reviews summary]
- Voodoo's hybrid-casual model: roughly 15% IAP / 85% ads split, and a shift from interstitial ads to player-controlled rewarded video. Company-sponsored claim. [verified, sponsored: PocketGamer]

---

## 2. Comparable games

| Game | Developer | Core mechanic | What is distinctive | Gate / multiplier math | Status |
|---|---|---|---|---|---|
| **Count Masters: Crowd Runner 3D** | Freeplay LLC | 3D runner: pick the best gate, merge stickmen into a crowd, crash obstacles, final crowd battle against rivals and a King-stickman to take the castle | Lane-based runner plus crowd-vs-crowd finale | Flat-amount and multiplier gates. "Do quick math to compare a flat addition against a multiplier." Red gates shrink the army and should be avoided. Choose the gate with the most new units unless it leads into a trap. Controls: move left/right (mouse or arrow keys). | verified (App Store, CrazyGames, Gamezebo) |
| **Join Clash 3D** (CrazyGames) | Freeplay LLC, Feb 2026 release, Unity 6 | Crowd runner: collect people, dodge rotating and moving obstacles (axes, saws, spheres), finish at a castle and fight a rival crowd and bosses | Obstacle-heavy course; boss fights | No gates or multipliers mentioned. | verified (CrazyGames page) |
| **Join Clash** (App Store) | Freeplay LLC | Same family as above: crowd-running, keys, wall-on-wall clashes, castle capture, bosses | Boss sequence (bomber, archer, mage) | No gates or multipliers mentioned. Ad frequency and VIP subscription ($5.99 per week) noted. | verified (App Store) |
| **Crowd City** | Voodoo | Grow the biggest crowd by absorbing neutral civilians and eliminating AI rivals; rounds of about two minutes | Competition against AI opponents; crowd growth by absorption rather than gates | No gates. Growth via absorption and splitting. Rewarded ads double rewards. "No Ads" $2.99. | verified (App Store); round length from reviews, search-only |
| **Tall Man Run** | Solo dev Carlton Forrester (VectorUp Games), published with Supersonic (early 2022) | Runner with swipe control; gates are one of three core engaging elements | Strongest case study on gates as a retention element; ~56M installs, 250k DAU, #1 US overall within three months | Gates change the character (height/transformation) as the runner passes through; "decision-making aspect of the gates" was the top ad angle. No numeric math given. | verified (Supersonic case study) |
| **Crowd Rush** (Poki) | Refold | Archer army grows toward a final gate; smash enemies | Gates add soldiers; boxes boost; obstacles shrink the army; each door is a gamble | Additive gates and boosts; drag/A-D/arrow controls. | verified (Poki) |
| **Mob Rush** (CrazyGames) | inlogic.sk (HTML5) | Lead an army along obstacles to destroy the enemy base; coins to upgrade units | "Multiplier Gates" as "the key to building an unstoppable army" | Multiplier gates; no numbers given. Each stage ends in victory or defeat. | verified (CrazyGames) |
| **Crowd Evolution** | Longhorn Games per Mobidictum headline; listings credit Rollic Games [search-only] | Gate-based runner per industry coverage; passed 10M downloads (Aug 2022) | Cited with Count Masters and Tall Man Run as top US titles (PocketGamer) | Strategy guide: pick the gate with the biggest boost, in time or warriors. [search-only] A critic review calls it repetitive and ad-driven. [search-only] | partial |
| **Clone Troops** | Rotatelab | Launch infantry onto multiplier gates | Gates with multiplier math | Multiplier gates. | search-only |
| **Clone Armies** | HUMAN DATA SG (App Store) | Battle game where fallen soldiers' clones rise to fight | Not a gate game as far as found | No gates found. | search-only; excluded from gate comparison |
| **Mob Shooter** | not found | — | Search returned Mob Control instead | — | not found |
| **Crowd Runner Framework** (Unity asset) | not confirmed | Developer tool, not a game | Gate types for add, subtract, multiply, divide, and finish multipliers from x1.2 to x5 | Reference for the full gate-type set. | search-only |

### Notes
- **Count Masters** and **Mob Control** are the closest mechanical pair: multiplier and flat gates, a crowd that merges, and a finale battle.
- **Tall Man Run** is the best sourced account of why gates work for retention and ads (see section 3.5).
- **Crowd City** is a contrast point: growth by absorption against AI, not by gate math.

---

## 3. Genre design patterns

### 3.1 Gate math
- **Multiplicative gates (x2, x3, x4)**: now dominant; ironSource analysis says the trend moved to multiplier gates. [verified: PocketGamer]
- **Additive/flat gates (+N)**: used alongside multipliers, and the mixing is the core decision. [verified: Mistplay; Count Masters guide]
- **Subtractive/negative gates**: red gates shrink the army in Count Masters [verified: CrazyGames]; crowd-runner tool assets include subtract gates [search-only]. No source gives tuning guidance for negative gates.
- **Worked comparison (general knowledge, derived arithmetic):**
  - Army of 10: x2 = 20, x3 = 30, x2 then x3 = 60, single x4 = 40. Stacking two multipliers beats one bigger one. Mistplay gives the same 10 → 60 example for +2 then x3. [verified example]
  - Army of 5: +10 = 15, x2 = 10. Additive wins for small armies.
  - Crossover: x2 equals +10 at an army of 10. A gate's value depends on the current army size.
- **Stacking rule**: no fetched source covered whether multipliers stack additively or multiplicatively across gates. The Mob Control examples imply sequential multiplication. [inference]

### 3.2 Difficulty curves
- "The challenge you pose to players should always be linear while rewards should be exponential." Start easy and raise difficulty steadily. [verified: Supersonic]
- Difficulty should test retention, not skill; where players churn, add elements that ease difficulty. [verified: Supersonic]
- Too few mechanics get repetitive; too many early overwhelm. [verified: Supersonic]
- Specific HP, wave-size or cost curves were not found for any title. [unconfirmed]

### 3.3 Juice and feedback
- Number pop-ups, screen shake, crowd swelling and gate-hit sound are standard in this genre. [general knowledge]
- Fetched sources do not cover juice or feedback in detail. No sourced reference for this was found.

### 3.4 Session and level length
- Classic gate runner levels run about 30 seconds each; players often run several levels back to back. [verified: PocketGamer]
- Crowd City rounds are about two minutes. [verified-ish: reviews on App Store, which was fetched]
- Mob Control run length and level counts were not found. [unconfirmed]

### 3.5 Retention, ads and meta (company claims)
- Tall Man Run case study: a city-building end-of-level meta layer lifted D7 ARPU +11% (iOS) and +7% (Android); daily missions +3% / +5.5%; a jetpack pickup +2% / +4%; rewarded-video engagement rose 70% (iOS) and 100% (Android). Ads were added late and boosted ARPU; no figure given. [verified, Supersonic; company claim]
- Voodoo's hybrid test: minimum viable engagement "55% D1 and 22% D7 retention"; prototypes need "sustainable ROAS of at least 150%"; roughly 1,000 prototypes tested per year, about 4 launched. [verified, Voodoo.io; company claims]
- Voodoo's hypercasual-to-hybrid approach adds meta layers (card collection, base-building) to a proven core. [verified, PocketGamer]

---

## 4. Ideas for differentiation (recommendations, not sourced)

These are my own design suggestions:

1. **Visible gate math.** Show the army-size crossover point (for example, where x2 equals +10) on screen. This turns the core loop into a legible decision and avoids confusion about stacking.
2. **Negative gates with a purpose.** Red gates that remove units create risk-reward choices. Keep color, sound and shape clearly distinct.
3. **Interesting lanes.** Moving gates with rhythm, or gates that change the cannon's firing arc, rather than only changing a number.
4. **A different finale.** Mob Control and Count Masters both end in a base or king fight. Alternatives: a tug-of-war along a ribbon, or a capture objective.
5. **Units with rules.** Giants that multiply on advance and champions that break lines are distinct in Mob Control. Consider units that interact with gate types.
6. **Meta without ad loops.** Voodoo's and Tall Man Run's meta layers are tied to rewarded ads. An original option: a shareable run seed or a leaderboard for army size at the finale.
7. **Web-native advantages.** Instant load, no install, shareable links. Crowd Rush and Mob Rush already run in browsers, so the web is a real but not empty space.
8. **Juice budget.** Spend it on the gate-hit moment, since that is the most repeated event.

---

## 5. Gaps and unresolved items

- Mob Control: drag-to-aim and hold-to-fire were not confirmed by a fetched page. Wave counts, HP values and level counts were not found.
- Subtractive gates in Mob Control were not confirmed.
- Crowd Evolution gameplay is only partly confirmed; the Longhorn/Rollic attribution is unresolved.
- Clone Armies and Mob Shooter: Mob Shooter not found; Clone Armies has no gate mechanic in its listing.
- Juice/feedback guidance: no sourced reference found.
- Gameanalytics pages (?p=11203, ?p=16078 and the homepage) were off-topic and excluded.
- Lancaric Substack (gates evolution) is paywalled; only its outline was read.

---

## Sources

Verified (fetched this session):
- Mob Control, App Store listing: https://apps.apple.com/us/app/id1562817072 [verified]
- Mistplay, "How to play Mob Control": https://www.mistplay.com/blog/how-to-play-mob-control [verified]
- Gamezebo, Mob Control strategy guide (2021): https://www.gamezebo.com/2021/07/03/mob-control-strategy-guide-take-control-with-these-hints-tips-and-cheats/ [verified]
- PocketGamer.biz, "Mob Control: hybridising a hypercasual hit" (http, after redirect): http://www.pocketgamer.biz/mob-control-hybridising-a-hypercasual-hit/ [verified]
- PocketGamer.biz, "The method in the madness: how to make a successful gate runner game" (ironSource analyst; http after redirect): http://www.pocketgamer.biz/the-method-in-the-madness-how-to-make-a-successful-gate-runner-game/ [verified]
- PocketGamer.biz, Voodoo hypercasual-to-hybrid (Voodoo-sponsored; http after redirect): http://www.pocketgamer.biz/corentin-selz-voodoo-from-hypercasual-to-hybrid-casual/ [verified, sponsored]
- Voodoo, "Voodoo's Secret Sauce" (company-authored): https://voodoo.io/news/voodoo-s-secret-sauce-from-0-to-250m-hybridcasual-revenue-in-3-years [verified, company claim]
- Supersonic, "How to design a hit gate runner": https://supersonic.com/learn/blog/how-to-design-a-hit-gate-runner-the-basics-and-best-practices/ [verified]
- Supersonic, Tall Man Run case study: https://supersonic.com/?p=93771 [verified]
- Gamezebo, Count Masters Crowd Run 3D strategy guide: https://www.gamezebo.com/walkthroughs/count-masters-crowd-run-3d-strategy-guide-nail-the-math-with-these-hints-tips-and-cheats-2/ [verified]
- Count Masters: Crowd Runner 3D, App Store listing: https://apps.apple.com/us/app/count-masters-crowd-runner-3d/id1568245971 [verified]
- Count Masters: Stickman Games, CrazyGames: https://www.crazygames.com/game/count-masters-stickman-games [verified]
- Join Clash 3D, CrazyGames: https://www.crazygames.com/game/join-clash-3d [verified]
- Join Clash, App Store: https://apps.apple.com/app/1499812410 [verified]
- Crowd City, App Store: https://apps.apple.com/us/app/crowd-city/id1444062497?uo=4 [verified]
- Crowd Rush, Poki: https://poki.com/en/g/crowd-rush [verified]
- Mob Rush, CrazyGames: https://www.crazygames.com/game/mob-rush [verified]
- Mobidictum, Crowd Evolution 10M downloads (headline only fetched): https://mobidictum.com/longhorn-games-crowd-evolution-crosses-10-million-downloads/ [verified, partial]
- Lancaric Substack (paywalled outline only): https://lancaric.substack.com/p/the-evolution-of-gates-runner-mechanics [verified, limited]

Search-only (returned by WebSearch, not fetched):
- Gamezebo, Crowd Evolution strategy guide: https://www.gamezebo.com/walkthroughs/crowd-evolution-strategy-guide-upgrade-and-grow-your-army/ [search-only]
- HonestGamers, Crowd Evolution Android review: https://www.honestgamers.com/15458/android/crowd-evolution/review.html [search-only]
- Crowd Runner Framework, Fab listing: https://www.fab.com/listings/30f9d702-5aa4-48de-9ce3-0f4ee4cee89c [search-only]
- Clone Troops (Rotatelab) and Clone Armies App Store listings: https://apps.apple.com/my/app/clone-armies/id1291919749 [search-only]
- Mob Control listing (Mob Shooter search result): https://apps.apple.com/us/app/id1562817072 (same URL as above) [verified]
- Mob Control, Mob Rush and Crowd City search summaries noted above were superseded by the fetched pages.

General knowledge (not sourced this session): juice and feedback practices in section 3.3; the gate-math arithmetic in section 3.1 (derived by me); all recommendations in section 4.
