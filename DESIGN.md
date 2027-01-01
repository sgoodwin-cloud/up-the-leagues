# Up the Leagues: design doc

**Status:** Milestones 1 and 2 built. Milestone 3 is built and in use on the computer and phone. Next is the two-week pause
**Name:** working title, may change before launch
**Last updated:** 1 January 2027

This is the single source of truth for the design. Update it when a decision changes. Never paste app code into it.

## 1. What it is

A quiz game where learning runs a football club. The player starts a club at the bottom of the pyramid. Each quiz is a match, and good results earn promotion to harder divisions.

It should:

- make school topics worth coming back to, by giving every quiz a place in a bigger story
- turn wrong answers into something to win back later
- always make clear how hard a match is
- show progress in each subject as well as overall

About 75% of matches are school subjects and 25% are football knowledge. Both count fully.

**Player:** one player at Key Stage 3, mainly using Chrome on a computer and sometimes a phone. The app is for short sessions, ideally after homework.

## 2. Matches

- A match is 10 multiple-choice questions on one subject, with up to four options each.
- Options are shuffled every time a question appears.
- There is no timer and no bonus for speed.
- After each answer, the app shows whether it was right, the correct answer and a one or two-line explanation. The player continues when ready.
- A hint is available where the question has one.
- Leaving mid-match saves the place. A finished match can't be replayed.
- New questions come first, then the ones seen longest ago. Questions in the rematch queue are kept out of the normal picks, unless a level has too few others to fill a match.

### Results

| Match score | Result | League points |
|---|---|---|
| 7 or more | Win | 3 |
| 5 or 6 | Draw | 1 |
| 4 or fewer | Defeat | 0 |

The match score is turned into a football scoreline for display:

| Match score | 10+ | 9 | 8 | 7 | 6 | 5 | 4 | 3 | 0 to 2 |
|---|---|---|---|---|---|---|---|---|---|
| Scoreline | 5-0 | 4-1 | 3-1 | 2-1 | 2-2 | 1-1 | 1-2 | 1-3 | 0-3 |

### Captain (Milestone 4)

Once per match, after reading a question but before answering, the player can make it the captain. A right answer scores 2 instead of 1. A wrong one takes 1 off the match score, which never goes below 0. It rewards knowing what you know and slowing down to check.

## 3. Seasons and divisions

A season is 12 matches, played as three blocks of four. The player sees the fixture list and plays the matches in order.

| Block | School matches | Football match |
|---|---|---|
| 1 | Easy, Medium, Hard | Easy |
| 2 | Easy, Easy, Hard | Medium |
| 3 | Easy, Easy, Medium | Hard |

That makes 6 easy, 3 medium and 3 hard, with 9 school and 3 football. The order within each block is shuffled.

### Subjects per season

| Subject | Matches |
|---|---|
| Maths | 2 |
| Science | 2 |
| English | 1 |
| History | 1 |
| Geography | 1 |
| French | 1 |
| German | 1 |
| Football | 3 |

- The two maths matches go in different blocks, and so do the two science matches.
- Difficulties rotate from season to season, so no subject is always the hard one. Maths and science each get one easy match and one harder one, and the harder one swaps between medium and hard. The other five subjects go medium, hard, easy, easy, easy over five seasons.
- The football categories are Premier League, European club football, International football and Football history. Three play each season. The one that sits out leads off the next season.
- The fixture list is worked out from the season number, so the same season always has the same fixtures on any device.

### Friendlies

There is one optional friendly per season. It is an easy match in the football category that sits out that season, so it doesn't use up any of that season's questions. It earns no league points, but it counts for ratings and rematches like any other match. If the player isn't promoted, that category's easy match next season can repeat the friendly's questions.

### Difficulty

Questions have a level from 1 to 10. There are eight divisions, and each covers three levels. Their names follow real football, where the lowest numbers are near the top. From lowest to highest: County League, Regional League, Regional Premier, National League, League Two, League One, Championship, Premier Division. The top one isn't called the Premier League because that is already a quiz category.

This document and the saved data number them from 1, the lowest, to 8. The app only ever shows the names.

| Division (1 is the lowest) | Easy | Medium | Hard |
|---|---|---|---|
| 1 | Level 1 | Level 2 | Level 3 |
| 2 | Level 2 | Level 3 | Level 4 |
| ... | ... | ... | ... |
| 8 | Level 8 | Level 9 | Level 10 |

The player never picks a difficulty. Every fixture shows a plain Easy, Medium or Hard label with its own colour, on the fixture list and throughout the match. The opponent fits the label: easy is a side near the bottom of the table, medium is mid-table and hard is a title rival. All clubs are invented.

**Starting calibration:** Level 1 is basic first-term Year 7 work. Level 3 is two-step questions on the same topics.

### Weaker subjects

Once a subject has at least 10 answers, if the player gets fewer than half right over the last 20, that subject's questions drop one level, never below Level 1. They return to normal at 70% or more over the last 20, counting only answers since the drop and needing at least 10 of them. The match label stays the same, because it describes difficulty for this player.

### Promotion

- The top three go up at the end of the season. 22 points or more always gets there. Fewer can be enough, but winning only the six easy matches (18 points) never is.
- The bottom three go down, except from the County League. 13 points or more always stays up.
- Anyone else stays in the division for a new season with fresh questions.
- In the Premier Division, finishing top wins the title.
- A season started before relegation was added ends without it. Promotions won before there was a table stand, and so do seasons that fell short of 22 points once the next one has started.

In a simulation of 400 seasons, with players getting about 45%, 55%, 70% and 80% of easy questions right (and fewer of the harder ones), they went up 0%, 0%, 69% and 99% of the time, and finished in the bottom three 94%, 46%, 0% and 0% of the time. Review 22 and 13 after a few real seasons.

### League table

- The table has 13 clubs: the player's and the season's 12 opponents. Every club plays every other once, so everyone finishes on 12 matches.
- Each time the player finishes a league match, a round of other results comes in and the table moves. Friendlies and training don't move it.
- The player's results count for the opponents too, so beating a title rival costs them points. The match scoreline gives the goals.
- Level on points, goal difference decides, then goals scored, then the player's club goes first.
- Hard opponents tend to finish near the top and easy ones near the bottom, with the odd upset.
- The other results are invented to keep the promises about 22 and 13 points. At most two other clubs can reach 22, and at least three always finish below 13, even if they beat the player.
- They are worked out from the season's number, division and fixtures, and never saved. Every device shows the same table, and finished seasons can be looked back on. Changing how they are made would rewrite old tables, and a test guards against that.

If a level has fewer than 10 usable questions, the match uses the nearest lower level that has enough.

## 4. Rematches: learning from mistakes

This is the most important learning feature, so it is in the first version.

1. A question answered wrong joins the rematch queue.
2. It is due again at least 2 days later. This counts dates, not hours: a question missed on Monday evening is due any time on Wednesday.
3. Right that time: due once more, at least 14 days later. Right again: **mastered**.
4. Wrong at any stage: the player sees the explanation again and it goes back to step 2.

A right answer before the due date doesn't count towards mastering. A mastered question answered wrong later goes back to step 2.

For questions with a `variant`, mostly maths, the final check uses the variant: the same kind of problem with different numbers. This tests understanding as well as memory.

### Where rematches appear

- **In matches:** up to 3 of the 10 questions, clearly labelled as rematches. School rematches can appear in any school match, and football rematches in any football match. Waiting for the same subject could take a whole season.
- **In training:** an optional session of up to 10 due rematches, at most once a day. Leaving early keeps the rest for later that day. Without it, the queue would grow faster than matches can clear it. Training earns club funds but no league points.

The longest-overdue rematches come first. In a match they score like any other question. Winning one also earns a small club funds bonus, but never extra league points, so there's no reason to get things wrong on purpose.

## 5. Squad and club

**Squad (Milestone 2):** each subject and football category is a player with a rating from 1 to 99, starting at 50. A right answer adds 1, 2 or 3 for easy, medium or hard. A wrong answer takes off 1. A right answer in training adds 1. Ratings count from the start of Season 1. They are for display; the rule in "Weaker subjects" decides question levels.

**Club building (Milestone 4):** the player names the club at the start. Club funds then buy kits, badge designs and stadium upgrades. These are cosmetic only and never make a match easier. Nothing ever costs real money.

| Event | Club funds |
|---|---|
| Win | 100 |
| Draw | 50 |
| Defeat | 20 |
| Extra for winning a hard match | 50 |
| Rematch won | 10 |
| Promotion | 500 |

**Home ground:** the club's ground is pictured at the top of the home screen, and there is one picture for each division, from a wooden stand in the County League to a packed stadium in the Premier Division. It changes when the first season in a new division starts, so relegation means moving back to the smaller one. The pictures are `grounds/division-1.webp` to `division-8.webp`, 1344 by 756. Computers trim the top and bottom, so nothing important goes near those edges.

**Trophies (Milestone 5):** a trophy cabinet for promotions, cups and mastered questions; a cup; and derbies, which are bigger matches at the end of a school topic.

**Cup (Milestone 5):** cup rounds are spread through the season, between league matches. Each cup match mixes subjects and difficulty levels in the same quiz, and every round has more hard questions than the one before, up to the final.

### Deliberately left out

- Daily streaks that reset
- Leaderboards of real people and playing against family members
- Choosing the difficulty
- Speed bonuses

## 6. Technical approach

- An installable web app on GitHub Pages, in plain HTML, CSS and JavaScript with no build step.
- **Chrome on a computer is the main target.** Phone is fully supported from the same link, and it can be added to the home screen.
- Wide and narrow layouts. Answers work by click, tap or the 1 to 4 keys, and Enter continues.
- It works offline after the first load.

### Keep three things separate

1. **Engine:** matches, seasons, rematches and saving
2. **Theme:** football words, art and colours
3. **Question packs:** data files only

This allows a second version with a different theme later, without rewriting the engine.

### Question format

Packs are JSON files, one per subject and level, such as `packs/maths-level-1.json`. Each file is a list of questions. `packs/index.json` lists every pack, with its subject, group (school or football), level and question count.

There are 3,530 questions so far, covering all ten levels. At Levels 4 to 8, maths and science have 50 each and the other nine subjects and categories have 40. At the other levels, maths and science have 30 and the rest have 20, except that Premier League has 30 at Levels 1 to 3.

```json
{
  "id": "maths-l1-001",
  "subject": "maths",
  "topic": "order-of-operations",
  "level": 1,
  "question": "What is 3 + 4 x 2?",
  "options": ["11", "14", "9", "24"],
  "answer": "11",
  "explanation": "Multiplication comes before addition, so 4 x 2 = 8, then 3 + 8 = 11.",
  "hint": "Remember BIDMAS.",
  "variant": {
    "question": "What is 5 + 2 x 6?",
    "options": ["17", "42", "13", "60"],
    "answer": "17",
    "explanation": "2 x 6 = 12, then 5 + 12 = 17."
  },
  "checkBy": null
}
```

- IDs never change, go or get reused, because the player's history depends on them. The release check stops a pull request that removes one.
- `hint`, `variant` and `checkBy` are optional.
- `checkBy` is a date after which the question stops appearing until it has been reviewed. Use it for anything that can go out of date, especially football records and current players.
- A pack checker must catch duplicate IDs, answers missing from the options, repeated options and missing explanations.

### Saved data

Progress is saved on the device first, in IndexedDB. Every answer is a separate record with an ID made on the device, the question ID, the time, the option chosen, whether it was right, whether the variant was used, whether it was in a match or training, and which match. Ratings, points and the rematch queue are worked out from these records and the finished matches. Each season is saved with its number, division, fixture list and whether relegation applies. The league table is worked out too, never saved.

Devices share progress once each is signed in (see Sync). Without signing in, clearing Chrome's site data, using a guest window or deleting the home-screen app loses progress, so there's also an export and import button.

- Other apps on the same GitHub Pages address share the browser's storage, so this app's database and offline files start with `up-the-leagues`, and it only cleans up its own.
- Safari can delete a site's data after seven days without use, so the app asks the browser to keep it and reminds the player to export once results have gone a week without a backup, unless everything is saved online.
- Importing a backup only ever adds. Answers are merged by ID, a finished match beats an unfinished one, the earliest start wins for a season, and otherwise the latest edit wins. Backups made before seasons existed still load.

### Releases

- Raise the version in both `sw.js` and `js/version.js` on every release, and add any new app file to the list in `sw.js`.
- `npm test`, `npm run check` and `npm run test:browser` cover the engine, the packs, the release and the app in Chrome at computer and phone sizes. GitHub runs them all on every pull request, and fails it if app files changed but the version didn't.

### Sync

- Playing never waits for it. Every answer is saved on the device, marked as waiting, then sent online in the background. If there's no connection it tries again, and before a match the app spends up to three seconds fetching the latest.
- Signing in is optional and happens once per device. An iPhone's home-screen app and Safari keep separate storage, so each needs its own sign-in.
- The online copy is in the shared Supabase project, in its own schema, `up_the_leagues`. The setup is in `supabase/up-the-leagues.sql`. Changes to it are made there and in the project together.
- **The player has a separate login.** The project holds other personal data, so row-level security keeps every login to its own records. Only logins listed in `up_the_leagues.players` can use the game's schema, and nobody can delete from it. Check the other apps' rules again whenever one is added to the project.
- The device calls one database function, `sync`, which takes its changes and returns what it's missing. It gives each record a number in the order received, and devices ask for everything after the last number they saw.
- When two copies clash, the online copy settles it and the device falls into line:

| Clash | What counts |
|---|---|
| The same fixture played on two devices | The first one finished, for points. All the answers count for rematches and ratings |
| The same question answered twice in one match | The answer that got online first. The match score is corrected to fit |
| One copy of a match finished, the other not | The finished one. After that it never changes |
| The same season started twice | The earliest start |
| The club renamed on both | The latest name |

- Signing in on a device that has a different club asks which to use. Using the online club sets the other aside on the device, where it can be saved as a file. Combining keeps the answers from both.
- The sign-in is kept in the app's own database, not in the browser storage it shares with other apps, and never goes in a backup.
- Tests run the real database setup inside a pretend Supabase project, so they never touch the real one.

### Privacy

The repo and site are public, so the questions and answers are too. The player's name, school and results must never go in the repo. Anyone with the link can play, but only on their own device with their own progress.

The online copy holds the club's name, answers, matches and seasons, and the login's email, which is a parent's. It never asks for the player's name, age or school, and the naming screen asks for a made-up club name. The project's address and publishable key are in the repo, which is how Supabase is meant to work: they identify the project but open nothing without a login.

## 7. Making new questions

1. Claude reads recent results from `up_the_leagues.results` in Supabase, or from an export file.
2. It drafts a pack aimed at weak topics, what school is covering and levels running low.
3. Every fact is checked, with football records checked against a current source.
4. The pack checker runs.
5. A parent reviews the pack before it goes live.

Wrong options should be mistakes people really make. Explanations should say why the answer is right, in language a Year 7 student would use.

**How many are needed:** a season uses up to 120 questions. Single-match subjects need at least 10 at each level in the division, and maths and science need 20. Aim for half as many again, so a repeated season still feels fresh.

## 8. Milestones

Each milestone should be usable before the next one starts.

### Milestone 1: Kick-off

One good match, in Chrome and on a phone.

There was no fixture list until Milestone 2, so matches were a repeating run of 30 friendlies. Those matches stay in the player's history but don't count towards seasons or ratings. Training shows a score but pays no club funds until Milestone 4.

- [x] Repo, GitHub Pages and installable app shell
- [x] Name the club
- [x] Load the starter packs, then top up maths and Premier League to 60 questions each and the other six school subjects to 30
- [x] Full match, with explanations, result and scoreline
- [x] Rematch queue, in matches and in training
- [x] Mouse, touch and keyboard controls
- [x] Saving on the device, with export and import
- [x] Pack checker and update prompt

**Done when:** the player can open the link in Chrome, finish a match, close the browser and find a wrong answer waiting as a rematch at least two days later.

### Milestone 2: First season

- [x] All seven school subjects and four football categories, Levels 1 to 3
- [x] 12-match fixture list with difficulty labels
- [x] Points, promotion and the move to the next division
- [x] Squad ratings and the weaker-subject rule
- [x] Level 4 packs, ready for Division 2
- [x] League table, with the top three going up and the bottom three going down
- [x] Division names like the real pyramid

**Done when:** a full season can be played from first match to promotion or another go.

### Milestone 3: Same club, any device

- [x] Row-level security, tested against the other data in the project
- [x] Sync, with sign-in, and clashes settled the same way on every device
- [x] Results that Claude can read when writing new packs
- [x] The player's login set up, and signed in on the computer and phone

**Done when:** a match finished in Chrome shows up on the phone, and the login can't read any other data in the project.

**Pause here for two weeks.** Is the player choosing to play? Which parts get talked about? Are 22 and 13 points about right? Change the plan before starting Milestone 4.

### Milestone 4: Build the club

- [ ] Club funds, kits, badges and stadium upgrades
- [ ] Captain

### Milestone 5: Silverware

- [ ] Trophy cabinet and topic derbies
- [ ] Cup, with rounds spread through the season, mixed subjects and difficulties in each match, and more hard questions in later rounds

### Later, maybe

- A separate version with its own theme and packs for an adult player
- Typed answers for languages and maths

## 9. Open questions

- Which school topics come up each half-term? The first maths packs use general Year 7 topics instead.
- Final name, and should the player choose it?

## 10. Decisions log

When a decision would help other apps, add an indented line under it: `- Lesson: <the rule in general terms, no app-specific names>`. Most decisions don't need one. Claude checks the App Development Best Practice playbook before starting any new feature or milestone.

### Inherited lessons

- Start simple and grow gradually; real use shows what matters next.
- Share one Supabase project between small apps, with a schema each.
- Never delete the user's data outright; make it reversible.
- Make the device the source of truth and sync later.
- Keep two timestamps when syncing: device edit time decides which edit wins, server received time is the cursor for pulling changes.
- Keep every colour in one set of CSS variables, with about five colour groups.
- Never let the page itself scroll on iPhone; use a full-height shell with one inner scrolling area.
- Add `[hidden] { display: none !important; }` from the start.
- Change the service worker's cache version on every release, and offer "Update" only on an app that was already installed.
- Make "Check for update" compare against a cache-busted copy, because GitHub Pages can serve the old file for up to 10 minutes.
- Wait for saves to finish before reloading in browser tests.

### Decisions

| Date | Decision | Why |
|---|---|---|
| 23 Dec 2026 | Football club career theme | Fits the player's interests and gives natural progression |
| 23 Dec 2026 | 75% school, 25% football, both counting fully | School is the priority, but knowing more about an interest is worthwhile too |
| 23 Dec 2026 | Fixed mix of 50% easy, 25% medium, 25% hard | Avoids always choosing easy matches |
| 23 Dec 2026 | Wrong answers explained, then repeated later | The main way the app helps the player improve |
| 23 Dec 2026 | Rematches can appear outside their own subject's match, plus a training mode | Otherwise some would wait a whole season and the queue would keep growing |
| 23 Dec 2026 | Chrome first, phone supported | A computer is the main device |
| 23 Dec 2026 | Sync between devices comes before the two-week pause | The trial should cover both Chrome and the phone |
| 23 Dec 2026 | No homework check in the app | Handled at home |
| 23 Dec 2026 | GitHub repo from day one, no artifact version first | It needs a shareable link, offline use and separate question packs |
| 23 Dec 2026 | Maths first, using general Year 7 topics | It has the most starter questions, and all of them have variants |
| 23 Dec 2026 | Milestone 1 plays a set run of six friendlies | There is no fixture list until Milestone 2, and the player never picks the difficulty |
| 23 Dec 2026 | Rematch gaps count dates, not hours | Homework finishes at different times each day |
| 23 Dec 2026 | Storage names start with `up-the-leagues` | Apps on the same GitHub Pages address share one storage area |
| 24 Dec 2026 | 300 questions before testing starts, and all eight subjects in the friendlies | Enough for 30 matches without repeating a right answer |
| 24 Dec 2026 | One friendly a season, in the football category that sits out | Extra matches shouldn't use up the season's questions |
| 24 Dec 2026 | The weaker-subject rule waits for 10 answers | A couple of early mistakes shouldn't make a subject easier |
| 24 Dec 2026 | Build Milestone 2 before the Milestone 1 device checks finish | Any problem they find can be fixed alongside it |
| 24 Dec 2026 | Add a league table, with the top three going up | The player asked to see how the club compares. A fixed 22 points would look wrong next to a table |
| 24 Dec 2026 | 22 points always goes up and 13 always stays up | Other clubs' invented results should never cost the player a season |
| 24 Dec 2026 | Add relegation, except from the lowest division | The jeopardy should make the harder divisions more exciting |
| 24 Dec 2026 | Name the divisions after the real pyramid | In real football, Division 1 is above Division 2 |
| 24 Dec 2026 | Spread the cup through the season | It breaks up the league matches |
| 25 Dec 2026 | Add 330 questions at Levels 1 to 3 before starting sync | The player is enjoying the game, and starting over would otherwise repeat questions he has just seen |
| 26 Dec 2026 | Add 610 questions: more at Level 4, and the first at Levels 5 and 6 | The player has reached division 4, where every match was falling back to Level 4. Levels 7 to 10 can wait until we see how he copes |
| 30 Dec 2026 | Start Milestone 3, using the shared Supabase project | It's free, and the only other data there is limited to its owner. The player's computer can reach it |
| 30 Dec 2026 | Only listed logins can use the game's part of the project | A login for another app shouldn't open this one, or the other way round |
| 30 Dec 2026 | Settle clashes in the database, not on each device | Two devices can then never disagree about the outcome |
| 30 Dec 2026 | Add 480 questions, the first at Levels 7 and 8 | League Two needs Level 7 for its hard matches, and League One needs Levels 7 and 8. Levels 9 and 10 can wait until they are needed |
| 1 Jan 2027 | Show a home ground that grows with each division | Nothing on screen showed how far the club had climbed. Stuart makes the pictures with an AI image tool, in one shared style |
| 1 Jan 2027 | Add 480 questions, the first at Levels 9 and 10 | Every division now has its own easy, medium and hard questions, all the way to the Premier Division |
| 1 Jan 2027 | Add 660 more questions at Levels 4 to 6 | In a simulation, a second season in the same division repeated about one question in six. Twenty more of each keeps questions fresh for about five seasons |
| 1 Jan 2027 | Add 440 more questions at Levels 7 and 8 | Same reason as Levels 4 to 6: League Two and League One use these levels, so more seasons pass before questions repeat |

- Lesson: Prefix every database, cache and saved setting with the app's name, and only clear your own, because apps on the same web address share storage.
- Lesson: When a rule changes, mark new records with it and let anything already under way finish under the old one.
- Lesson: Work out scores and progress from saved records instead of storing running totals, so that merging a backup can't leave them wrong.
- Lesson: When devices sync, let the server settle clashes and send back the winner, so every device ends up with the same answer.
- Lesson: Keep an app's sign-in in its own named database, because apps on one web address share the browser's usual storage and can sign each other out.
- Lesson: In a project shared between apps, list which logins may use each app, instead of letting in anyone who is signed in.
