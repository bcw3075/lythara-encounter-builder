# Which picks of a written nature are played

Written by `node tools/sim/natures/measure.mjs --own --write`: 171 natures, 20000 fights with every switch on. 85 played, 6 unread, 9 read but never fired, 13 that nobody picks, of 113.

- **Picked by**: how many natures pick the value. **Fired**: how often it decided something (`marks.mjs`), and for how many of those that pick it. A creature lays a turn more than once when it weighs a mistake or an order, so this counts thoughts, not turns.
- **unread**: no part of the brain asks for it. **dead**: the brain asks, but it never came to it.

| Field | Value | Picked by | Where it is played | Fired | For | State |
|---|---|---:|---|---:|---:|---|
| mind | mindless | 3 | `brains.mjs: weighs` | 1263 | 3 | played |
| mind | animal | 29 | `brains.mjs: weighs` | 9578 | 29 | played |
| mind | simple | 12 | `brains.mjs: weighs` | 4412 | 12 | played |
| mind | cunning | 94 | `brains.mjs: weighs` | 36150 | 94 | played |
| mind | tactician | 33 | `brains.mjs: weighs` | 12830 | 33 | played |
| discipline | none | 5 | `brains.mjs: weighs; bands.mjs: heed` | 1992 | 5 | played |
| discipline | pack | 29 | `brains.mjs: weighs; bands.mjs: heed` | 9396 | 29 | played |
| discipline | loose | 98 | `brains.mjs: weighs; bands.mjs: heed` | 37704 | 98 | played |
| discipline | trained | 39 | `brains.mjs: weighs; bands.mjs: heed` | 15141 | 39 | played |
| discipline | drilled | 0 | `brains.mjs: weighs; bands.mjs: heed` | 0 | 0 | nobody picks it |
| temper | steady | 22 | `mistakes.mjs: givenTo; bands.mjs: calledBack` | 82 | 11 | played |
| temper | wild | 40 | `mistakes.mjs: givenTo; bands.mjs: calledBack` | 887 | 31 | played |
| temper | proud | 10 | `mistakes.mjs: givenTo; bands.mjs: calledBack` | 112 | 9 | played |
| temper | timid | 4 | `mistakes.mjs: givenTo; bands.mjs: calledBack` | 8 | 3 | played |
| temper | entry silent | 95 | `mistakes.mjs: givenTo; bands.mjs: calledBack` | 604 | 40 | played |
| about | bring down | 85 | `intent.mjs: likeliest` | 27395 | 85 | played |
| about | seize | 10 | `intent.mjs: likeliest` | 3464 | 10 | played |
| about | shoot or cast | 58 | `intent.mjs: croaks` | 20873 | 58 | played |
| about | guard its place | 18 | `intent.mjs: atPost` | 7327 | 18 | played |
| about | feed or hold | 2 | `intent.mjs: feed` | 600 | 2 | played |
| about | feed | 3 | `intent.mjs: feed` | 13 | 2 | played |
| about | guard its meal | 2 | `intent.mjs: overMeal` | 21 | 2 | played |
| about | lie in wait | 5 | `intent.mjs: likeliest, DOES` | 227 | 5 | played |
| about | hold the line | 1 | `intent.mjs: inLine` | 147 | 1 | played |
| about | answer a challenge | 2 | `intent.mjs: croaks` | 174 | 2 | played |
| goesFor | near | 150 | `intent.mjs: goesFor` | 35461 | 150 | played |
| goesFor | small | 10 | `intent.mjs: goesFor` | 0 | 0 | dead: the simulator's heroes are all of one size |
| goesFor | alone | 16 | `intent.mjs: goesFor` | 2797 | 16 | played |
| goesFor | hurt | 13 | `intent.mjs: goesFor` | 995 | 13 | played |
| goesFor | shared | 12 | `intent.mjs: goesFor` | 1240 | 12 | played |
| goesFor | same | 2 | `intent.mjs: goesFor` | 320 | 2 | played |
| goesFor | hurter | 11 | `intent.mjs: goesFor` | 609 | 11 | played |
| goesFor | prize | 14 | `intent.mjs: goesFor` | 3284 | 14 | played |
| shoots | never | 0 | `brain.table.mjs: numbersOf` | 0 | 0 | nobody picks it |
| shoots | only when it can reach nobody | 31 | `brains.mjs: fighter; intent.mjs: croaks, atPost` | 3365 | 24 | played |
| shoots | until its friends are close | 1 | `intent.mjs: DOES, croaks` | 29 | 1 | played |
| shoots | until a foe is beside it | 43 | `intent.mjs: DOES, croaks` | 10788 | 43 | played |
| shoots | whenever that hurts more | 14 | `brains.mjs: fighter; intent.mjs: croaks` | 4850 | 14 | played |
| ways | charges in | 17 | `intent.mjs: chargeIn` | 4838 | 17 | played |
| ways | opens with a grab | 8 | `intent.mjs: DOES` | 2237 | 8 | played |
| ways | uses on the held | 10 | `intent.mjs: shake, DOES` | 180 | 7 | played: for most of those that pick it the power is none the simulator plays |
| ways | close weapon | 18 | `intent.mjs: closeWeapon, atPost` | 756 | 16 | played |
| ways | trips them | 10 | `brains.mjs: strikes; intent.mjs: hook` | 728 | 8 | played |
| ways | raises its shield | 5 | `intent.mjs: shielded` | 1056 | 5 | played |
| ways | uses a power | 71 | `intent.mjs: croak; brains.mjs: named` | 3622 | 23 | played: for most of those that pick it the power is none the simulator plays; the rest use it |
| wants | a meal | 17 | `intent.mjs: overMeal` | 50 | 5 | played |
| wants | feeding | 5 | `intent.mjs: feed` | 23 | 4 | played |
| wants | its place kept | 20 | `intent.mjs: atPost` | 3756 | 18 | played |
| wants | loot or trophies | 9 | nowhere | 0 | 0 | unread: no rule in the simulator for taking a thing off somebody |
| wants | sport | 16 | `brain.table.mjs: numbersOf; intent.mjs: doubts` | 92 | 14 | played |
| wants | captives | 2 | nowhere | 0 | 0 | unread: no rule for a monster that carries somebody off |
| wants | its orders | 25 | nowhere | 0 | 0 | unread: nobody in the fight gives the errand; a leader's orders are played under leader |
| wants | to be left alone | 19 | `intent.mjs: drawsOff` | 19 | 6 | played |
| wants | to win | 28 | nowhere | 0 | 0 | unread: how everybody fights: nothing to show |
| wants | entry silent | 30 | nowhere | 0 | 0 | unread: nothing said, nothing to show |
| fallen | leaves | 7 | `brains.mjs: weighs (fallen, spares)` | 53 | 7 | played |
| fallen | feeds | 5 | `intent.mjs: feed` | 23 | 4 | played |
| fallen | keeps hitting | 1 | `intent.mjs: DOES; mistakes.mjs: gloat` | 0 | 0 | dead: a swarm picks it, and a swarm's bite takes everybody in its own squares: there is no blow to aim |
| fallen | robs | 2 | nowhere | 0 | 0 | unread: no rule in the simulator for taking a thing off somebody |
| fallen | entry silent | 156 | `brains.mjs: weighs (fallen, spares)` | 1108 | 125 | played |
| held | holds on | 10 | `intent.mjs: goesFor, clings` | 193 | 7 | played |
| held | lets go | 64 | `intent.mjs: goesFor` | 0 | 0 | dead: none of those that pick it can hold anybody by the simulator's rules |
| held | entry silent | 97 | `intent.mjs: goesFor` | 0 | 0 | dead: none of those with a grab says nothing about the held |
| givesUp | never | 5 | `intent.mjs: doubts, quits` | 225 | 5 | played |
| givesUp | only when alone and badly hurt | 0 | `intent.mjs: doubts, quits` | 0 | 0 | nobody picks it |
| givesUp | when badly hurt and most of its side is gone | 0 | `intent.mjs: doubts, quits` | 0 | 0 | nobody picks it |
| givesUp | when badly hurt | 27 | `intent.mjs: doubts, quits` | 306 | 27 | played |
| givesUp | when half its side is gone | 6 | `intent.mjs: doubts, quits` | 271 | 6 | played |
| givesUp | when the fight turns | 11 | `intent.mjs: doubts, quits` | 456 | 11 | played |
| givesUp | at the first hard blow | 5 | `intent.mjs: doubts, quits` | 383 | 5 | played |
| givesUp | entry silent | 117 | `intent.mjs: doubts, quits` | 2533 | 117 | played |
| alsoGivesUp | its leader falls | 2 | `intent.mjs: doubts` | 4 | 2 | played |
| alsoGivesUp | nothing it tries works | 2 | `intent.mjs: doubts` | 5 | 1 | played |
| alsoGivesUp | its prize slips free | 0 | `intent.mjs: doubts` | 0 | 0 | nobody picks it |
| alsoGivesUp | it has its meal | 2 | `intent.mjs: doubts` | 1 | 1 | played |
| alsoGivesUp | half its side is gone | 0 | `intent.mjs: doubts` | 0 | 0 | nobody picks it |
| alsoGivesUp | it is the last one up | 1 | `intent.mjs: doubts` | 3 | 1 | played |
| cornered | never yields | 2 | `intent.mjs: yields, quits` | 0 | 0 | dead: neither was ever cornered with somebody to ask |
| cornered | fights on | 28 | `intent.mjs: yields, quits` | 507 | 28 | played |
| cornered | makes a last stand | 3 | `intent.mjs: yields, quits` | 132 | 3 | played |
| cornered | yields | 14 | `intent.mjs: yields, quits` | 226 | 14 | played |
| cornered | yields, but not before its leader | 1 | `intent.mjs: yields, quits` | 5 | 1 | played |
| cornered | yields, but not before its own | 2 | `intent.mjs: yields, quits` | 43 | 2 | played |
| cornered | entry silent | 118 | `intent.mjs: yields, quits` | 912 | 107 | played |
| leader | knows no leader | 1 | `bands.mjs: heed` | 0 | 0 | dead: played by its never being in a band |
| leader | obeys while it suits | 25 | `bands.mjs: heed` | 4192 | 25 | played |
| leader | obeys for a while | 0 | `bands.mjs: heed` | 0 | 0 | nobody picks it |
| leader | obeys out of fear | 7 | `bands.mjs: heed` | 1052 | 7 | played |
| leader | obeys a stronger one grudgingly | 2 | `bands.mjs: heed` | 229 | 2 | played |
| leader | obeys | 30 | `bands.mjs: heed` | 6268 | 30 | played |
| leader | entry silent | 74 | `bands.mjs: heed` | 12942 | 73 | played |
| leaderFalls | the next takes over | 0 | `bands.mjs: pickOf` | 0 | 0 | nobody picks it |
| leaderFalls | each for itself | 2 | `bands.mjs: pickOf` | 112 | 2 | played |
| leaderFalls | entry silent | 0 | `bands.mjs: pickOf` | 0 | 0 | nobody picks it |
| lost | follows | 87 | `intent.mjs: act` | 5368 | 85 | played |
| lost | waits | 72 | `intent.mjs: act` | 4919 | 68 | played |
| lost | goes back | 12 | `intent.mjs: act` | 111 | 12 | played |
| post | the spot itself | 0 | `intent.mjs: atPost` | 0 | 0 | nobody picks it |
| post | the ground around it | 4 | `intent.mjs: atPost` | 1303 | 4 | played |
| post | the whole place | 14 | `intent.mjs: atPost` | 6016 | 14 | played |
| ownSide | spares them | 1 | `brains.mjs: areaFrom` | 0 | 0 | dead: its powers catch one foe at a time: no friend is ever in the way |
| ownSide | doesn't care | 4 | `brains.mjs: areaFrom` | 274 | 3 | played |
| mistakes | tunnel vision | 4 | `mistakes.mjs: errs` | 24 | 3 | played |
| mistakes | pride | 4 | `mistakes.mjs: errs` | 0 | 0 | dead: its cause, a power shrugged off and ready again, hardly ever comes up |
| mistakes | cruelty | 1 | `mistakes.mjs: errs` | 0 | 0 | dead: picked only as one it never makes |
| mistakes | overreach | 11 | `mistakes.mjs: errs` | 2 | 2 | played: its cause, a foe at death's door out among the others, hardly ever comes up |
| mistakes | chasing | 4 | `mistakes.mjs: errs` | 2 | 1 | played |
| mistakes | bunching up | 3 | `mistakes.mjs: errs` | 9 | 3 | played |
| mistakes | the wrong save | 2 | `mistakes.mjs: errs` | 106 | 1 | played |
| afterFleeing | gone for good | 0 | `packet.mjs: leaves` | 0 | 0 | nobody picks it |
| afterFleeing | comes back when it can | 0 | `packet.mjs: leaves` | 0 | 0 | nobody picks it |
| afterFleeing | fetches others | 0 | `packet.mjs: leaves` | 0 | 0 | nobody picks it |
| afterFleeing | lurks and follows | 1 | `packet.mjs: leaves` | 20 | 1 | played |
