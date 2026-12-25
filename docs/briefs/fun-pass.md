# Fun pass

Goal: an adult party game that a first-timer and a cocktail nerd both enjoy. Heats, the final and the
scoring maths (Taste x2, Theme, Presentation; tiebreaks) do NOT change.

Principles
- Never tell anyone to drink more. Stakes are a sip "of whatever you're drinking, water counts".
- Everything new is optional: a player who ignores it can still finish a game.
- Everyone is in one room: sound defaults to ON for the host's phone and OFF for guests.
- The host is authoritative. Guests validate every message (follow the existing parse* style).
- User text is rendered with textContent only. Late joiners and rejoiners catch up through `state`.
- Must fit 375x667 for the game screen during the countdown where possible; other screens may scroll.

New files, loaded in index.html before app.js: `bar-cards.js` (content + pure lookups), `fx.js` (sound,
confetti, wake lock). Plain globals, no modules, no dependencies.

---

## Stage 1: the mixing phase

### 1.1 Bartender's card (mixers only, private, no network)
After the wheels land, a phone that is mixing this heat sees a collapsed `<details>` "Need an idea?".
Open, it shows: drink name, the pour (in parts), the method, then "Show-off move: ...". It stays through the
countdown. `bartenderCard(spiritText, themeText)` is pure and returns
`{ name, pour, method, showoff }`.

Key = text without a trailing parenthetical, lower case. Aliases: agave -> tequila, sugarcane -> rum,
brandy/cognac -> brandy. Lookup order: exact pair; else the spirit's starting point + the theme's steer
(easy steer appended to method, the theme's show-off as showoff); if one half is unknown use the generic
starting point / generic steer.

Pairs (pour | method | show-off):
- vodka+citrusy: Lemon Drop | 2 parts vodka, 1 part lemon juice, 1 part orange liqueur or simple syrup | Shake hard with ice, strain into a sugar-rimmed glass | A tiny pinch of salt makes the lemon louder
- vodka+tropical: Bay Breeze | 2 parts vodka, 3 parts pineapple juice, 1 part cranberry juice | Build over ice, cranberry last | Shake the pineapple first: it foams up like egg white
- vodka+dessert: White Russian | 2 parts vodka, 1 part coffee liqueur, 1 part cream | Stir the first two over ice, float the cream over the back of a spoon | Orange zest and a pinch of salt over the cream
- vodka+cozy winter: Apple Mule | 2 parts vodka, 2 parts apple juice, 3 parts ginger beer, squeeze of lime | Build over ice, ginger beer last | Cinnamon-sugar rim and a fanned apple slice
- rum+citrusy: Daiquiri | 2 parts white rum, 1 part lime juice, 3/4 part simple syrup | Shake hard with ice, strain | Swap some lime for grapefruit and add a little maraschino liqueur, Hemingway style
- rum+tropical: Pina Colada (with the tilde) | 2 parts rum, 3 parts pineapple juice, 1 1/2 parts cream of coconut | Shake or blend with plenty of ice | Float dark rum on top and grate nutmeg over it
- rum+dessert: Rum Alexander | 1 1/2 parts dark rum, 1 part creme de cacao (accented), 1 part cream | Shake with ice, strain | Add a little cold espresso and grate chocolate on top
- rum+cozy winter: Stormy Ginger | 2 parts dark rum, 4 parts ginger beer, 1/2 part lime juice | Ginger beer and lime over ice, float the rum | A few dashes of bitters or a touch of allspice liqueur
- tequila+citrusy: Margarita | 2 parts tequila, 1 part lime juice, 1 part orange liqueur | Shake with ice, strain, half salt rim | Swap a quarter of the tequila for mezcal
- tequila+tropical: Pineapple Margarita | 2 parts tequila, 2 parts pineapple juice, 1 part lime juice, 1/2 part simple syrup | Shake hard with ice, strain over fresh ice | Shake with one slice of jalapeno (tilde), chilli-salt rim
- tequila+dessert: Cafe Reposado (accent) | 2 parts tequila, 1 part coffee liqueur, 1 part cold strong coffee | Shake hard with ice until foamy, strain | Express orange peel over the foam and dust with cinnamon
- tequila+cozy winter: Orchard Margarita | 2 parts tequila, 2 parts apple juice, 1 part lemon juice, 1/2 part honey or maple syrup | Shake with ice, strain over fresh ice | Cinnamon-salt rim, thin apple fan
- whiskey+citrusy: Whiskey Sour | 2 parts whiskey, 1 part lemon juice, 3/4 part simple syrup | Shake with ice, strain over fresh ice | Float a little red wine on top: that's a New York Sour
- whiskey+tropical: Pineapple Whiskey Sour | 2 parts whiskey, 1 1/2 parts pineapple juice, 1/2 part lemon juice, 1/2 part simple syrup | Shake hard with ice, strain over fresh ice | Dot bitters on the foam and drag a toothpick through them
- whiskey+dessert: Revolver | 2 parts bourbon, 1/2 part coffee liqueur, 2 dashes orange bitters or a strip of orange peel | Stir with ice, strain | Chill the glass first and express orange peel over the top
- whiskey+cozy winter: Maple Old Fashioned | 2 parts whiskey, 1/4 part maple syrup, 2 dashes bitters | Stir over ice for 30 seconds | Split the whiskey with apple brandy

Spirit starting points:
- whiskey: Whiskey Sour (as above); vodka: Moscow Mule | 2 parts vodka, 4 parts ginger beer, 1/2 part lime juice | Build over ice; tequila: Margarita; rum: Daiquiri
- gin: Tom Collins | 2 parts gin, 1 part lemon juice, 3/4 part simple syrup, soda to top | Shake all but the soda, pour over ice, top up
- brandy: Sidecar | 2 parts brandy, 1 part orange liqueur, 3/4 part lemon juice | Shake with ice, strain
- amaro: Amaro Spritz | 2 parts amaro, 3 parts sparkling wine, 1 part soda | Build over ice in a big glass
- wild card / generic: The Golden Ratio | 2 parts anything strong, 1 part something sour, 1 part something sweet | Shake with ice, taste, adjust, strain

Theme steers (easy | show-off):
- citrusy: Fresh juice beats bottled. | Use two citruses and express the peel over the top
- tropical: Add pineapple or coconut and lots of ice. | Shake pineapple hard for a natural foam
- dessert: Add coffee, chocolate or cream, and go easy on the citrus. | A pinch of salt makes chocolate and coffee taste richer
- cozy winter: Add cinnamon, apple or ginger. | Warm the spices in the syrup first
- tiki: Two juices, one spice, crushed ice. | Falernum or orgeat, and a mint sprig slapped awake
- brunch: Top it with bubbles or cold coffee. | Savoury rim, fresh juice, tall glass
- holiday: Cranberry, cream or baking spice all work. | Grate fresh nutmeg at the table
- sour: Keep it to spirit, citrus and sugar. | Dry shake first (no ice) with a spoon of chickpea water for foam
- spirit-forward: Skip the juice. Stir, don't shake. | Swap the juice for vermouth and stir a full 30 seconds
- low-abv: Flip the ratio: 1 part strong to 4 parts mixer. | Build it on vermouth, sherry or amaro instead of a spirit
- color challenge: Pick one colour and commit: drink, garnish and glass. | Layer it: pour the heaviest liquid first, the rest over a spoon
- generic: Taste it before you serve it: too sharp, add sweet; too sweet, add sour. | Chill the glass and express citrus peel over the top

For spirit-forward, sour starting points contradict the theme, so use this starting point for ANY spirit:
Old Fashioned | 2 parts of your spirit, 1/4 part simple syrup, 2 dashes bitters | Stir over ice for 30 seconds.

### 1.2 Name your drink
Mixers get a "Name your creation" input (max 30 chars) + a dice button that fills a random funny name
(`randomDrinkName()`: adjective + noun lists of ~20 each in bar-cards.js, e.g. "Reckless Flamingo"; clean
humour). Visible from landing until the reveal (game screen, then vote screen for mixers).
- Guest sends `{ type:'drinkName', heat, name }` (debounced ~400 ms, and at once on blur/dice). Host checks the
  sender is mixing in that heat, phase is wheels or voting, trims/caps. Stored as
  `game.drinkNames[heat][drink]`. Kept secret in the wheels phase.
- Host sends `drinkNames` (array, one string or null per drink in the current heat) inside `voting` and in
  `{ type:'drinkNames', heat, names }` when one changes during voting. `state` carries `drinkNames` in
  voting/revealed and always `myDrinkName` for the rejoiner.
- Vote and result card titles: `“Reckless Flamingo” by Sam`, or `Sam's drink` if unnamed. Updating a name must
  not rebuild the vote cards or lose draft scores, nor overwrite the input while its owner is typing.

### 1.3 Back a bartender (people judging and NOT mixing this heat)
From landing until judging starts: "Who's taking this one?" and one button per mixer. Changeable. Text under it:
"Back the wrong one and you owe a sip of whatever you're drinking. Water counts."
- `{ type:'back', heat, drink }`; host validates (sender not in the heat, phase wheels, wheels landed), stores
  `game.backs[heat][judgeName] = drink`. `state` carries `myBack`. Reset with a respin.
- Stage 2 uses this at the reveal.

### 1.4 Curveball
Lobby setting for the host, "Curveballs" On/Off (default On, remembered in localStorage, read-only line for
guests, carried in `settings` and frozen at Start like roundSec).
At Start timer the host picks an unused index into `CURVEBALLS` (no repeats in a game until all are used) and
sends it in the `timer` message (`curveball`: index or null; also in `state.timer`). Every phone shows it itself
when remaining <= half of game.roundSec: a highlighted card "Curveball!" + text, a vibration and a sound. It stays
visible until judging. A phone that joins after halfway shows it without fanfare.
CURVEBALLS:
1 The garnish must be taller than the glass. 2 Trade one ingredient with your rival. 3 Serve it in something that
isn't a cocktail glass. 4 Rim the glass. With what? Your problem. 5 Add one thing from the fridge door. Just a dash.
6 Add a secret ingredient. The judges get to guess it. 7 Serve it with a one-line toast. 8 Present it in your
snootiest bartender voice. 9 No talking until time's up. Mime only. 10 Something green has to be involved.
11 Your drink's name must be a film title. 12 It needs a tragic backstory. Tell it when you serve.

### 1.5 Timer
- Host: "Call time early" (secondary, small) while the countdown runs. First tap arms it ("Sure? Tap again"),
  reverts after 4 s. Confirm sends a new `timer` with a new timerId and durationMs 0; its `curveball` is the index
  only if it was already showing, else null.
- Last 10 seconds: digits turn red and pulse, a tick sound each second. Zero: buzzer.
- Hide Spin (not just disable) once the timer has started.
- Keep the screen awake while a game is running: `navigator.wakeLock` in fx.js, re-requested on
  visibilitychange, released on New game, silent if unsupported.

### 1.6 Layout bug
The rotated wheel SVG's corners overflow and give the game screen horizontal and vertical scrollbars at 375px.
Clip it without cutting off the pointer.

### fx.js
WebAudio synth only: `fx.spinTick()`, `land()`, `tick()`, `buzzer()`, `curveball()`, `drumroll(ms)`, `score()`,
`fanfare()`. All no-ops when muted or unsupported. AudioContext is created/resumed in a user gesture. A small
sound toggle button (accessible label) fixed in the top right corner on every screen; saved per phone; until the
user has chosen, host = on, guest = off. Also `fx.confetti()` (canvas, ~2.5 s, removes itself, pointer-events none,
skipped under prefers-reduced-motion) and `fx.keepAwake(on)`.

---

## Stage 2: judging, reveal and champion

### 2.1 Tasting notes
Under the three score rows, each vote card has "Tasting notes (optional, up to 2)": toggle chips from
`TASTING_NOTES`. Scores entries gain `notes: [index]` (0-2 unique valid indices; missing = []). Rejoin restores
them. `scoreHeat` output gains `notes: [{ i, n }]` per drink, most picked first; `parseReveal` validates it.
Result cards show them as chips ("Dangerously drinkable x2").
Notes: Dangerously drinkable / Would order again / Tastes like a holiday / Brave. Very brave. / Beautifully balanced /
Needs more ice / Packs a punch / Sweet tooth approved / Sharp enough to shave with / Garnish of the year /
Smells incredible / I have questions

### 2.2 Drum-roll reveal
When the host reveals live, every phone: ~1.5 s drum roll ("The scores are in..."), then drinks from lowest to
highest, each counting up from 0 to its % over ~1.2 s and then showing its details, then the winner line, the
highlight, confetti and fanfare. The winner is not visible anywhere (headline, outline, order of cards) before
the end. Tap the results to skip to the end. The host's Next button and the guests' "Waiting" line appear only
at the end. Reduced motion, or joining after the reveal: straight to the final state, no confetti.
A phase change, New game or a new reveal cancels pending timers.

### 2.3 Backers
`reveal` (and state.reveal) gains `backs: [{ name, drink }]`. After the winner: "Good nose: Alex" and
"Owes a sip: Robin". Tie: backing any winner is right. No winner or no backs: nothing shown.

### 2.4 Water break
Under the results when another heat or the final follows: "House rule: everyone has a glass of water before the
next round."

### 2.5 Champion screen
- Champion's drink name under their name (one champion only), confetti + fanfare on a live crowning.
- Awards, host-computed in `crownChampion()`, sent as `awards: [{ title, names, detail }]`, validated by guests:
  Golden Tongue (highest Taste average of any drink), Best Dressed (Presentation), On the Nose (Theme),
  Sharpest Nose (most correct backs, at least 1; detail "2 right calls"). Ties share; if more than 3 share
  one award, skip it. Averages use the unrounded values.
- "Tonight's menu": every scored drink in heat order: name (or "Sam's drink"), by whom, spirit + theme, %.
  Host records it at each reveal; sent as `menu`, validated. "Share the menu" button on every phone: navigator.share
  with plain text, else copy to the clipboard with "Copied!" feedback.

---

## Stage 3: first impression
- Home: tagline "Spin a spirit. Spin a theme. Make it delicious." and a collapsed "How to play" with 5 short
  numbered steps, then: "Ask about allergies before you pour. Zero-proof drinks compete on equal terms. Nobody
  drives home."
- Look: keep the plum/amber/coral/navy palette. Serif display face from system fonts for h1/h2/champion, soft
  amber glow behind the top of the page, visible :focus-visible outlines, 44px minimum tap targets. Text contrast
  of at least 4.5:1 (today's #8d8097 hint colour on #2a1f33 is borderline: lighten it).
- Lobby: move Start above the fold for the host as far as is reasonable: "Judge Only" becomes a small secondary
  button, and host settings are grouped under one heading "Tonight's setup".
