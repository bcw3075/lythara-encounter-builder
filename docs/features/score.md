---
feature: score
files: [scripts/score.mjs]
functions: [fight.mjs:carry, fight.mjs:stamp, fight.mjs:stamped, fight.mjs:onGamePause, fight.mjs:pausesOf, fight.mjs:turnMark, fight.mjs:markWrong]
dependsOn: [history, turn-loop, api-route]
since: 0.70.0
---
The score card: how a fight ran, counted from its own record, at the top of the History and on the saved page.

## Decisions
- **Things left for her to do are counted beside `byHand` (0.72.0, `hand-overs.md`):** `owed` on each turn and `total.owed` (made, seen by the module, ticked by her, skipped, left open, no longer possible, on the wrong creature, and a list of the open and wrong ones). `byHand` stays a number, as the table tester reads it; its sentence is left out once there are lines. Done and Skip presses aren't counted as presses of the card. Each open or wrong one is a turn to look at.
- **A score on every fight (0.70.0; Rhea, 2026-12-23: the runner is "the backbone of the whole game", and it had faults every time she tried it "even though it keeps passing your past checks").** Turns Angel ran, turns handed back and why, plans turned down, new plans mid-turn, seconds and where they went, presses, cost. Counts for rare things, never rates; a usual and a slowest time from five turns on, the shortest and longest below that.
- **Handed back and taken over are never mixed.** A turn Angel couldn't finish counts as handed back even when the GM then pressed Play it myself: the card had nothing else to offer. A turn the GM took over by choice isn't a fault.
- **"Something was wrong here" on each turn.** One press opens five kinds (a rule or a condition, an odd choice, hiding, a player's power, something else), one more marks the turn; Take it back undoes it. Marks are for what no count can see, and the thread that reads the fight afterwards starts from them. They sit on the fight (`wrong` on the turns flag), so a player at the console can read them; they hold a kind and nothing typed.
- **What went wrong comes first, each with its turn (0.70.0, first review).** Under the first line the card lists what to look at (turns handed back with the reason and after how long, turns the GM marked, turns whose record looks odd), eight at most, each with a Show button that opens that turn. With none it says nothing stood out in the record, never that the fight ran right: a count can't know that.
- **"Worth a look"** covers turns whose own record looks odd: a result never recorded, a walk out and back with nothing done, a Hide that changed nothing, the same mistake turned down twice. Never counted as a fault.
- **What can't be proved from the record is not known,** and Details says why: a fight from before 0.70.0, a reload of the runner's page during the turn, a turn change found late, a turn stepped back to. Never a zero. The fight's last turn ends at its own last stamp.
- **Nothing here reaches the thinker, and nothing changes what a monster does.** The instructions and the packet are untouched.
- **Times on saved pages are the reader's own (F12, 0.70.0).** The page holds a token for each time, told in the reader's clock when the page is shown; a page's name has a fight number and no clock time; the night's date is the table's own zone, learned from a GM's own browser each time one signs in (never the runner's page, nor a hidden page a program drives, whose clock may sit in another zone), six hours back so one night stays one night. Pages saved before 0.70.0 are left as they are: they show the clock of the computer that saved them.

## How it works
- `scoreOf(turns, fight, opts)` is pure and worked out each time it is asked for (`scoreNow` in ui/history.mjs; `score` on the api's fight part). A turn is all non-reaction requests of one creature in one round; one taken after a Delay is its own. The saved page keeps the whole output on its own `score` flag as JSON text (its lists are keyed by sentences, and Foundry splits a key at its dots), with the module's version. A fault in the counting never costs the save. "Played without Angel" counts only monsters whose turn began in the record, in every round that has turn starts.
- **Stamps** ride in writes the runner's page makes anyway: `requests.<id>.tl` (`tlEntry`, one short entry for each change of state or step, with the waits that leave no state: Auto's pause `~a`, a reaction question `~p`, a choice `~c`), `marks` on the turns flag (each turn change, `.g` when it was found late), `pz` (the game's pauses), `kind` on each `apiUse`. One clock, the runner page's `Date.now()`; a press's or a plan's time from another page is counted, never subtracted.
- Each second of a turn goes to one heap by the stamp that opens its piece (`secondsOf`); when the waits don't fit their piece the split is not known and the length still is.
- `outcomeOf` reads a stopped turn's note: `MOVED_ON` (the GM went on) or `HANDED_BACK`. A unit test reads every stop in fight.mjs and fails on a note in neither.

## Checks
- (sco-u) {unit} `tools/test/score.mjs`: every number against small fights written by hand; sc-34 to sc-39 (the first review's cases), sc-40 to sc-42 (three slips the scripted fights showed), sc-43 to sc-45 (a turn given up, seen live), sc-46 (Auto's one needed press, seen live), lp-43 (the stamps make no write of their own), lp-44 (a fault in a stamp never costs the turn).
- (sco-1) {live} A chat-route fight, one monster on Auto and one by presses: turns, outcomes, refusals with their reason, presses and seconds on the card equal a count kept apart from the module (seconds within 1).
- (sco-2) {live} Seeded: a hand-back, a refused plan, a reaction answered 20 s after it was asked, a 30 s pause of the game, Play it myself: each shows where it belongs.
- (sco-3) {live,player} Marking a turn wrong and taking it back by real clicks in the History; Test Player can't open the History or the saved entry.
- (sco-5) {live} Show on the card opens the turn it names and brings it into view; the save works and the saved flag reads back as JSON.
- (sco-4) {live} The saved page has the card first; its times read in the clock of the browser that opens it (two zones); the entry's date is the table's.

## Traps
- **The record is written from two browsers.** A stamp is only made on the runner's page and after `keepManual`: a dropped write leaves none.
- **A fight made while the game was already paused** has no pause hook to start its count (a live fight, 2026-12-23, put 28 s of a pause under "carrying out the actions"): `pausesOf` starts it at the fight's first write.

## Open items
- **Giving up is no change of state** (it writes `gaveUp`, the state stays), so `tlEntry` stamps it by itself (`x`); End turn comes from another page and stamps nothing. A turn the GM took before any stamp still has its length, and is never called one from before 0.70.0.
- Seconds need the runner's page: a turn the GM drives entirely from another page has its presses counted and its stamps from the runner's answers to them.
