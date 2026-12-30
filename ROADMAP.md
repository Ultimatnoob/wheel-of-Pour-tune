# Wheel of Pour-tune roadmap

**Next up:** Phone checks for the fun pass

## Game format (decided)
- Everyone plays in heats of two. Both competitors in a heat mix to the same spirit + theme spin. Everyone else judges.
- Heat pairings are shuffled by the host's phone at Start.
- Odd player count: the last heat is a three-way, so nobody sits out.
- After all heats, the two heat winners with the highest score % play a final with a fresh spin (a % is an average, so heats with different judge counts compare fairly).
- With only one heat (2–3 players), or only one heat winner overall, there is no final: the host crowns the champion straight away. Finalists tied on % are separated by Taste average, then the earlier heat; a tied heat sends all its tied winners into the running. A tie in the final makes co-champions.
- 2 or 3 players in the room (judge-only players included): allowed. Everyone votes on the other drinks (never their own), and ties are allowed. 4+ players: competitors can't vote.
- Scoring: each judge scores every drink in the heat (except their own) 1–5 on three fixed categories: Taste (counts double), Fits the brief (how well it answers the spirit + theme spin) and Presentation (glass, garnish, colour). A drink's score is its weighted average across its judges as a % of the maximum (20 points), e.g. Taste 4, Fits the brief 3, Presentation 5 = (8+3+5)/20 = 80%.
- Heat winner: highest %. Tiebreak: higher Taste average; if still tied, it's a tie.
- Scores stay hidden until the host reveals. Judges can change their scores until then. The host sees how many judges have submitted and can reveal at any time. The reveal shows each drink's % and its per-category averages.
- Judging starts when the host taps Start judging after time's up (so competitors can bring their drinks over).
- Start needs at least 2 people mixing (players who chose Judge only sit out the mixing and judge every heat).
- Round time: host picks it in the lobby, default 5 minutes. Once both wheels have landed, the host taps a Start timer button (so competitors can get in place first), and the countdown runs on every phone.

## Done
- [x] Project scaffold (static site, no server)
- [x] Create / join room with 6-character code
- [x] Shared lobby and player list
- [x] Host starts game (placeholder screen)
- [x] Spirit wheel with host-editable spirit list (code complete and reviewed; browser test pending, see below)
- [x] Theme wheel with host-editable theme list (code complete and reviewed; browser test pending, see below)
- [x] Invite link: lobby shows a copyable/shareable `?room=CODE` link; opening it pre-fills the code (code complete and reviewed; browser test pending, see below)
- [x] Competitor and judge roles: shuffled heats at Start (three-way last heat when odd), role line on every phone, reconnect keeps your role (code complete and reviewed; browser test pending, see below)
- [x] Round timer: host picks the round time in the lobby (2–10 min, default 5, remembered); after the theme wheel lands the host taps Start timer and a synced countdown shows on every phone (code complete and reviewed; browser test pending, see below)
- [x] Both wheels at once: spirit and theme wheels side by side on one game screen; the host's Spin spins the spirit wheel, then the theme wheel spins automatically; summary card and Start timer after the theme lands; the "Next: theme wheel" step is gone (code complete and reviewed; browser test pending, see below)
- [x] Voting: after time's up the host taps Start judging; each judge scores every drink in the heat except their own (Taste ×2, Theme, Presentation, 1–5) and can resubmit until the reveal; host sees "N of M judges in" and reveals any time; results show each drink's % and category averages and the heat winner or tie (code complete and reviewed; browser test pending, see below)
- [x] Heats and final: host taps Next heat after each reveal (fresh spin, timer, judging); after the last heat the top two heat winners by % play a final; champion screen on every phone (co-champions on a tie) with the heat winners; New game returns everyone to the lobby (code complete and reviewed; browser test pending, see below)
- [x] Beginner-friendly default wheels: Spirits = Vodka, Rum, Tequila, Whiskey; Themes = Citrusy (lemon, lime, orange); Tropical (pineapple, coconut, juice-forward); Dessert (coffee, chocolate, nut liqueurs); Cozy winter (cinnamon, apple, ginger, warm spice); "options works best" hint range is now 4–8 (code complete and reviewed; browser test pending, see below)
- [x] Drop players who leave: the host removes a player when their tab closes or reloads (right away) or their connection fails (no goodbye), so the player list, Start and the "N of M judges in" count stay right; players see "Disconnected from the host." if the host vanishes; a page restored from the back/forward cache (iOS Safari) reloads so the player can rejoin (code complete and reviewed; tested in desktop Chrome tabs; phone test pending, see below)
- [x] Full bar lists: the agreed Full bar Spirits and Themes lists are stored as data (`fullBar` on each list config in app.js), ready for the Wheels selector; no visible change yet (reviewed; nothing to test in a browser until the Wheels selector uses them)
- [x] Wheels selector: the host's lobby has a Wheels choice (Home bar / Full bar / Custom) that sets both lists at once on every phone; players see "Wheels: …" read-only; editing an entry on a preset switches to Custom keeping the edit; hosts whose saved lists match neither preset start on Custom; Reset to defaults is gone; the choice is remembered on the host (code complete and reviewed; browser test pending, see below)
- [x] Custom keeps your own lists: the host's Custom lists are saved separately from the presets, so Home bar or Full bar, then Custom, brings them back on every phone (also after a reload); editing on a preset starts a new Custom from that preset, replacing the old one; an emptied list never overwrites the saved Custom list (code complete and reviewed; browser test pending, see below)
- [x] Judge only: every phone in the lobby (host included) has a Judge Only button; the first tap shows a random mocking line with its confirm label and a "Fine, I'll mix" back-out (reverts after ~5 s); confirming puts the player in no heat so they judge every heat; "Mix after all" switches back with no mocking; judge-only players show a "judging" tag on every phone; the choice locks at Start and is kept across New game; Start needs at least 2 people mixing (code complete and reviewed; browser test pending, see below)
- [x] Invite link shows Join only: when `?room=` holds a valid code the home screen hides Create room and the "or" divider, makes "Join room CODE" the main button, and shows a small "Start my own room instead" button that restores the normal home screen; createRoom() refuses while the invite view is active. Fixes guests tapping Create room and ending up hosting their own room (`node --check app.js` passes; reviewer ran: no bugs, view toggle folded into one helper; browser test pending, see below)
- [x] Room survives the host leaving the app: the host re-registers the same code when the broker link drops (e.g. sharing the invite from a Pixel), joiners keep retrying for about a minute, and a broker drop mid-game no longer loses a phone's identity or sends players home (`node --check app.js` passes; reviewer passed; phone test pending, see below)
- [x] Fun pass (branch story/fun-pass, not merged): bartender's card with a recipe start and a show-off move; name your drink (with dice); judges back a bartender; curveballs at half time (host can switch off); call time early; wheels hidden and big clock during mixing; no repeated spirit + theme pair; tasting notes; drum-roll reveal with confetti; water break line; awards and shareable Tonight's menu; sounds (host on, guests off by default); screen kept awake; how to play; new look and lobby layout; scrollbar fix on the game screen. Status: code complete, reviewed, browser-tested in desktop Chrome iframes only, phone tests pending.
- [x] Unique player names and a name generator (branch story/fun-pass, not merged): a second Sam becomes Sam 2 and is told so; each tab has a private token so a reload keeps its name, role, scores, pick and Judge Only choice; the name field starts with a punny or drunken name (e.g. Smashed Panda), dice for another, remembered for 12 hours; invited guests can join in one tap. Reviewed; browser-tested in desktop Chrome iframes, phones pending.
- [x] Intermediate bar preset: the Wheels choice gains Intermediate bar between Home bar and Full bar. Spirits = Vodka, Gin, Rum (white or dark), Tequila, Whiskey (bourbon or rye), Brandy/Cognac; Themes = Sour, Tropical, Dessert, Cozy winter, Highball, Herb garden; Highball and Herb garden have their own bartender's card tips (`node --check` passes; reviewer ran: no functional bugs, theme name shortened from "Fizzy highball" to fit the wheel label; browser test pending, see below)
- [x] Drink the Part preset: the Wheels choice gains Drink the Part between Full bar and Custom. Characters = Bond villain, Bitter ex, Old pirate, Tired Santa, Pale ghost, Disco diva; Rules = Three max, Savoury, No citrus, One colour, Story garnish, Bubbles, Big aroma, Zero proof. The wheels are labelled Characters and Rules on every phone while it is chosen; editing an entry switches to Custom and the normal labels return. Each character has its own card start and each rule its own tip; Zero proof has an alcohol-free card (`node --check` passes; card script passed on all 48 pairs; reviewer ran with a stubbed DOM: no bugs in the preset; browser test pending, see below). Known limits: a Custom list mixing "No citrus" or "Three max" with ordinary spirits can get a card that breaks the rule
- [x] Fits the brief label: the score category formerly shown as "Theme" now reads "Fits the brief" on voting, results, the On the Nose award and How to play; the wheel is still called Theme (code complete; browser test pending, see below)

## Next
- Phone checks for the fun pass

## Browser run 2026-12-20 (desktop Chrome tabs, not phones)
- Lobby (desktop Chrome, several tabs as host + players, not phones): create room, join by invite link and by code; player lists update on all tabs.
- Invite link (desktop Chrome, several tabs, not phones): steps 1, 6, 7 (Enter pressed twice joins once), 8, 9, 10, 11 passed. Not run: 2–5 (copy/share buttons, clipboard, share sheet).
- Roles (desktop Chrome, several tabs, not phones): steps 2, 4, 5 (one pair + one three-way heat with 5 players; pairing variety not checked), 7 (reload and rejoin keeps role, listed once), 10 passed. Step 1 failed (player leaving never disabled Start) → fixed by "Drop players who leave", then passed locally.
- Both wheels (desktop Chrome, several tabs, not phones): steps 2, 3, 6, 7 passed; step 5 passed for a rejoin during the spin.
- Round timer (desktop Chrome, several tabs, not phones): steps 6, 8, 9 passed (red "Time's up!"; vibration not checked); after New game the round time stayed at 2 min on players.
- Voting (desktop Chrome, several tabs, not phones): steps 1, 2, 3, 4, 5, 7 passed; the score maths matched hand calculation (e.g. 4/3/5 = 80%, 77.5% shows as 78%). Step 6's tie headline passed in a final.
- Heats and final (desktop Chrome, several tabs, not phones): steps 1, 2, 3, 5 (co-champions), 6 (unscored heat → "No winner", then crowned straight from the only heat winner), 7, 8, 9 passed. Step 4 partly: the three-way heat 2 role lines were right; a 5-player final was not reached.
- Drop players who leave (desktop Chrome, local server, several tabs, not phones): closing a player tab removed them from the host instantly and Start disabled at 1 player; killing a player's connection without a goodbye showed "Disconnected from the host." on the player and removed them on the host; reload-and-rejoin mid-game kept the role with one host entry; the full 2-player game through Crown passed.

## Browser run 2026-12-24 (one desktop Chrome tab, 375x667 iframes, not phones)
- 4 players, Home bar, two heats + final + New game: names, backs, curveball, call time early (two taps), staged reveal, good nose / owes a sip, awards, menu, mixer reload mid-round restored role, name and clock; New game cleared state. Timer lengths were shortened by script in this run.
- 5 players, Full bar, a real 2-minute round in heat 1: judge reload mid-round, curveball absent at 1:02 and shown on all five at 0:58; three-way heat 2; final; three different pairs; tap to skip the reveal; no console errors.
- 4 players, host and one guest judge-only, Curveballs Off, one tied heat: no curveball was sent, both judge-only phones could back a bartender, a tie counts every backer as right, co-champions screen correct, no console errors.
- 5 players, four of them named Sam (host included): became Sam, Sam 2, sam 3, Sam 4; three Sams judged one heat and all three scores and backs counted; a mixer and a judge reloaded mid-round, typed Sam again and kept their name, role and pick; the dice gave six different names in a row; invite view shows a pre-filled name; home screen fits 320px; no console errors.
- Not run: real phones, sound by ear, share sheet/clipboard for the menu, wake lock, iPhone Safari, reduced motion, phones narrower than 360px.

## Browser run 2026-12-25 (two desktop Chrome tabs, broker drop SIMULATED by closing the socket, not phones)
- Host reopened under the same code in under 2 s; a guest who tapped Join while the host was cut off joined automatically once the host returned, listed once.
- A joined player stayed in the lobby after losing the broker.
- Mid-game host drop kept the game screen, heats and spin working.
- Editing a wrong code during retries re-enables Join.
- Not run: a real broker drop (Pixel app switch, airplane mode), iPhone Safari.

## Not yet verified
Desktop-tab results are in the section above; still needed on real phones: everything at ~375×667, copy/share/clipboard, iPhone Safari, vibration, backgrounding a phone, and the spirit/theme list editing checks (not run).
- [ ] Lobby tested on two phones via GitHub Pages (never run in a browser yet)
- [ ] Spirit wheel: host + 2 phones via GitHub Pages (never run in a browser yet)
  1. Host creates a room. Lobby shows the editable Spirits list with the 8 defaults, "8 spirits", no hint, Start enabled.
  2. Phones A and B join. Each sees the list read-only; the host's player list shows both.
  3. Host renames an entry, adds one, removes one. A and B update live while the host types.
  4. Host removes entries down to 5: muted "6–8 options works best" hint appears, Start stays enabled. At 6–8 the hint disappears; at 9–12 it returns.
  5. Host blanks entries until under 2: red "Add at least 2 spirits to start", Start disabled. Adds past 12: "12 spirits max: remove some to start", Start disabled. Whitespace-only rows are not counted. Phones keep updating live while out of range.
  6. Picking Home bar restores the 4 defaults on the host and both phones.
  7. Edit the list, reload the host page, create a new room: the edited list is pre-filled.
  8. Host taps Start: all three phones show the same wheel, short slice labels (e.g. "Whiskey", "Sugarcane", "Brandy/Cognac"), and only the host has Spin.
  9. Host taps Spin: all phones animate about 4s, land on the same slice at about the same time, and show the full name (e.g. "Sugarcane (white rum, dark rum, or cachaça)") in large text. Spin is disabled while spinning; spin again works.
  10. After a spin lands, a third phone joins: it goes straight to the wheel at the landed position with the result shown. Spin again and have a phone reload and rejoin mid-spin: it animates the remainder, then shows the result.
  11. On a ~375×667 portrait phone, heading, wheel, Spin and result fit without scrolling. Try a 60-character entry name.
- [ ] Theme wheel: host + 2 phones via GitHub Pages (never run in a browser yet)
  1. Host creates a room. Lobby shows two collapsed panels, "Spirits · 8 spirits" and "Themes · 8 themes", then the player list stays visible and Start is easy to reach. No message under Start.
  2. Host opens Themes: the 8 defaults (Tiki … Color challenge). Rename, add and remove entries; blanks are ignored; outside 6–8 the "6–8 options works best" hint shows; Picking Home bar restores the 4 defaults on the host and both phones. The panel summary count updates live. Collapse and reopen both panels.
  3. Host cuts Themes to 1 entry and collapses it: its summary turns red, Start is disabled and the line under Start reads "Themes: Add at least 2 themes to start". Break Spirits too: both lists are named. Fix both: Start enables and the message clears.
  4. Phones A and B join: both panels show read-only and update live (contents and counts) while the host edits either list.
  5. Host taps Start: every phone shows the "Spirit wheel"; only the host has Spin, and the host's "Next: theme wheel" is disabled.
  6. Host spins: all phones land on the same slice and show "Your spirit" + full name. Next enables after landing and is disabled while spinning. Re-spin the spirit: the new result shows on all phones.
  7. Host taps "Next: theme wheel": every phone shows a fresh, unspun "Theme wheel"; the host has no Next button.
  8. Host spins the theme: on landing every phone shows a summary card in large text, "Spirit: <full name>" and "Theme: <full name>". Re-spin the theme: the card hides while spinning, then shows the new theme. On a ~375×667 portrait phone the wheel, Spin and summary card fit without scrolling.
  9. Mid-game joins (a third phone, or a phone reloading and rejoining): on the spirit wheel before and after a spin; on the theme wheel before its spin (then follows the host's spin); during a theme spin (animates the remainder); after the theme landed (shows the landed wheel and the summary card with both results).
  10. Edit both lists, reload the host page, create a new room: both edited lists are pre-filled. A spirit list saved before this change still loads.
  11. A player whose connection to the host drops mid-game sees "Disconnected from the host." on the game screen.
- [ ] Invite link: host + 2 phones via GitHub Pages (never run in a browser yet)
  1. Open the page with no `?room=`: home screen unchanged (empty status, no focus change).
  2. Host creates a room: lobby shows "Share the code or send this link:", the full URL ending `?room=CODE` (wraps, no horizontal scroll at ~375px), and Copy link + Share side by side.
  3. Tap Copy link: button shows "Copied!" ~1.5s then "Copy link"; paste into a chat and check the URL.
  4. Clipboard blocked (e.g. plain http): Copy link selects the link text and shows "Press and hold the link to copy."; the button reads "Copy link", no alert. Check on iPhone Safari that the selection and copy menu work.
  5. On a phone, tap Share: share sheet shows the link; cancelling shows no error. On desktop without share support the Share button is hidden.
  6. Phone A opens the link: code pre-filled, status "Joining room CODE: enter your name.", name field focused, Create room still visible, no auto-join.
  7. Phone A types a name and presses Enter/Go: joins once (host list shows A once even if Enter is pressed repeatedly); A's lobby shows the same link and buttons.
  8. Phone B opens the link, types a name, taps Join room: joins; address bar still shows `?room=CODE`.
  9. `?room=ABC`, `?room=ABCDEFG`, `?room=ABCDO0`, `?room=`: no pre-fill, no status, no focus; Enter in the name field with an empty code box does nothing.
  10. `?room=abc234` is accepted and shows `ABC234`.
  11. Link to a room that doesn't exist: after joining, it retries for about a minute ("Can't reach the room yet..."), then shows "No room with that code. Check the code, and that the host has the game open." and the home screen stays.
- [ ] Competitor and judge roles: host + 2–4 phones via GitHub Pages (never run in a browser yet)
  1. Host alone: Start disabled, "Need at least 2 players to start". One phone joins: Start enables and the message clears. That phone leaves: Start disables again.
  2. 2 players, Start: both show "Heat 1 of 1 · You're mixing vs <other>" in gold.
  3. 3 players, Start: all three show "Heat 1 of 1 · You're mixing vs X and Y".
  4. 4 players, Start: two phones show "Heat 1 of 2 · You're mixing vs <partner>"; the other two show "Heat 1 of 2 · You're judging: A vs B" in blue, naming the mixing pair.
  5. 5 players, Start: heats are one pair and one three-way (check the heat 1 line on every phone). Start several new rooms: pairings vary.
  6. Late joiner after Start with a new name: lands on the current wheel as "You're judging: ..." and is in no heat.
  7. Reload a mixing phone and a judging phone mid-game and rejoin with the same name, straight away (before the old connection times out): each keeps its role, the host's player list shows each once, and the other phones' role lines and wheels don't reset.
  8. After Start, phones join and leave: the host's line under Start does not change.
  9. On a ~375×667 portrait phone, with a three-way line and 20-character names, the role line wraps cleanly and the wheel, Spin and summary card still fit without scrolling.
  10. Regression: spins stay in sync, Next moves everyone to the theme wheel with the role line intact, summary card shows, invite link and code join still work.
- [ ] Round timer: host + 2 phones via GitHub Pages (never run in a browser yet)
  1. Host creates a room: a "Round time" select shows 5 min by default and Start is still easy to reach without scrolling.
  2. Pick 3 min, reload and create a new room: 3 min is remembered. Set `localStorage['wheel-of-pour-tune.roundMinutes']='99'` and reload: it falls back to 5.
  3. Phones A and B join: each shows "Round time: 3 min" read-only. Host changes it to 8 min: both update live. A phone C joining afterwards sees 8 min straight away.
  4. Start, spin the spirit, Next, spin the theme: no phone shows Start timer while spinning; guests never see it.
  5. After the theme lands only the host sees Start timer. Re-spin the theme first: Start timer hides during the spin and returns on landing.
  6. Tap Start timer: every phone shows a large countdown from 8:00 with the summary card visible; Start timer hides and the host's Spin is disabled.
  7. Watch for a minute, and background then foreground a phone: the countdowns agree within about a second.
  8. A new phone joins mid-countdown, and a guest reloads and rejoins mid-countdown: each shows the right remaining time on the final stage (and keeps its role line).
  9. At zero every phone shows "Time's up!" (red) and vibrates where supported (not on iPhone).
  10. On a ~375×667 portrait phone the host's game screen (title, role line, wheel, Spin, Start timer or countdown, summary card) fits without scrolling. This is the most likely problem: if it scrolls, note what is below the fold.
  11. Regression: role lines, spins, Next, invite link copy/share, and late join mid-spin still work.
- [ ] Both wheels at once: host + 2 phones via GitHub Pages (never run in a browser yet). Supersedes the "Next: theme wheel" steps in the theme wheel, roles and round timer checks above (theme wheel steps 5–7, roles step 10, round timer step 4).
  1. Host creates a room, phone A joins, Start: both phones show "Spin the wheels", the Spirits and Themes wheels side by side, both unspun, no Next button; only the host has Spin.
  2. Host taps Spin: on both phones the spirit wheel spins ~4s, then the theme wheel spins ~4s; both land on the same slices. The summary card (Spirit + Theme, full names) appears only after the theme lands.
  3. Spin stays disabled from the tap until the theme lands. Start timer appears on the host only after the theme lands.
  4. Spin again after landing: the summary hides, both wheels re-spin in the same order, new results show on both phones.
  5. Phone B joins before any spin: both wheels unspun. Then joins during the spirit spin, and again (reload) during the theme spin: the spirit wheel is mid-spin or landed and the theme wheel waits or spins, ending in sync with the host; the summary then appears.
  6. Phone B joins (or reloads and rejoins) after landing: both wheels show their results and the summary card shows straight away.
  7. Tap Start timer: countdown on every phone, Spin disabled, Start timer hidden. Reload a phone mid-countdown: it rejoins with both wheels landed, the summary and the right remaining time.
  8. On a ~375×667 portrait phone, with the spirit "Sugarcane (white rum, dark rum, or cachaça)", the host's screen (title, role line, both wheels, Spin, Start timer or countdown, summary card) fits without scrolling. Slice labels on the smaller wheels are still readable.
- [ ] Voting: host + 1 phone, then host + 3 phones, via GitHub Pages (never run in a browser yet)
  1. 2 players: Start, spin, Start timer, wait for "Time's up!". Only the host sees Start judging. Tap it: both phones show "Judging" with one card for the other player's drink.
  2. Submit stays disabled until all three rows (Taste ×2, Fits the brief, Presentation) are picked. Tap Submit: "Sending…", then "Scores sent. You can change them until the host reveals." and the button reads "Update scores". The host shows "2 of 2 judges in" once both submit.
  3. Change a score and tap Update scores; then the host taps Reveal scores: both phones show each drink's % (e.g. Taste 4, Fits the brief 3, Presentation 5 = 80%), the averages to one decimal, the judge count and "Heat winner: <name>" highlighted. "Scores sent" is gone and scores can't be changed.
  4. 4 players: the two competitors see "The judges are scoring your drinks."; each judge has two cards; the host's count reads "N of 2 judges in" and updates as each judge submits and if a judge leaves.
  5. Host reveals with only 1 of 2 judges in: results use the submitted scores; a drink nobody scored shows "No scores" and can't win.
  6. Equal scores from every judge on both drinks: headline reads "Tie: A and B".
  7. A judge reloads mid-voting and rejoins with the same name: lands on Judging with their submitted scores pre-filled and "Scores sent" shown (empty cards if they hadn't submitted).
  8. A new phone joins after the reveal: lands on the results with the headline.
  9. At ~375px wide the 1–5 buttons fit on one row and are easy to tap; the screen scrolls if needed.
- [ ] Heats and final: host + 1 phone, host + 3 phones, host + 4 phones via GitHub Pages (never run in a browser yet)
  1. 2 players: play the heat through the reveal. The host's button below the results reads "Crown the champion"; the other phone shows "Waiting for the host…". Crown: both phones show the gold Champion screen with the name, the % and "Heat 1: <name> <%>".
  2. 4 players: heat 1 reveal → host taps Next heat → every phone shows fresh unspun wheels and "Heat 2 of 2"; the previous heat's judges and competitors swap roles correctly. Heat 2 reveal → "Start the final".
  3. Start the final: finalists see "Final · You're mixing vs X", everyone else "Final · You're judging: A vs B"; fresh spin, timer and judging work; the results headline reads "Final winner: …". Crown: the champion screen lists Heat 1, Heat 2 and Final.
  4. 5 players: heat 2 is a three-way showing "Heat 2 of 2"; the final has two drinks and the three non-finalists judge.
  5. Equal scores on both final drinks: "Tie: A and B", then "Co-champions: A and B".
  6. Leave one heat unscored (reveal with no submissions): it contributes no winner; if only one heat winner remains the host goes straight to Crown the champion.
  7. A finalist reloads mid-final and rejoins with the same name: still "Final · You're mixing…" and not offered their own drink to score.
  8. A new phone joins after the champion is crowned: lands on the champion screen.
  9. Host taps New game: every phone returns to the lobby (players read-only) with the lists and round time kept; a second game starts at heat 1 with no leftover votes, results or timer.
- [ ] Beginner-friendly default wheels: host + 1 phone via GitHub Pages (never run in a browser yet). Supersedes the default counts and the 6–8 hint in the spirit wheel and theme wheel checks above (spirit steps 1, 4, 6, 8, 9; theme steps 1, 2).
  1. In a fresh browser (or after clearing site data), host creates a room: panels read "Spirits · 4 spirits" and "Themes · 4 themes"; neither list shows a hint; Start enables once a phone joins.
  2. Host opens Spirits: Vodka, Rum, Tequila, Whiskey. Opens Themes: Citrusy (lemon, lime, orange); Tropical (pineapple, coconut, juice-forward); Dessert (coffee, chocolate, nut liqueurs); Cozy winter (cinnamon, apple, ginger, warm spice). Phone A sees the same lists read-only.
  3. Host cuts Spirits to 3: muted "4–8 options works best" hint shows, Start stays enabled. Back to 4: hint clears. Picking Home bar restores the 4 spirits and 4 themes on the host and both phones.
  4. A host with lists saved before this change (edit a list, then reload): the saved lists still load, not the new defaults.
  5. Start and Spin: the 4-slice spirit wheel and 4-slice theme wheel draw cleanly (labels readable, no gaps or overlapping colours) and land in sync on both phones; theme slice labels read "Citrusy", "Tropical", "Dessert", "Cozy winter"; the summary card shows both results, with the theme's full name and hint in brackets (e.g. "Citrusy (lemon, lime, orange)").
- [ ] Drop players who leave: host + 2 phones via GitHub Pages
  1. In the lobby, a player closes the tab: they disappear from the host's list within a few seconds; with 1 player left Start disables.
  2. During voting a judge closes the tab: the host's "N of M judges in" drops.
  3. A player locks their phone for 10–20 s, then unlocks: they are not dropped (or, if dropped, rejoining with the same name keeps their role).
  4. On iPhone Safari, a player goes to another site and taps Back: the page reloads with the code filled in and they can rejoin.
  5. The host closes their tab: players show "Disconnected from the host." within about a minute.
- [ ] Wheels selector: host + 1 phone via GitHub Pages (never run in a browser yet)
  1. Clear site data on the host, create a room: the Wheels choice shows Home bar and both lists show the Home bar defaults; no "Reset to defaults" button under either list. Phone A joins: it shows "Wheels: Home bar" read-only, no select.
  2. Host picks Full bar: both lists on the host and phone A switch to the Full bar entries (8 spirits, 8 themes) and A reads "Wheels: Full bar".
  3. Host edits one entry (then also add and remove one): the choice flips to Custom, the edit stays, and A reads "Wheels: Custom" with the edited lists.
  4. Host picks Home bar: both lists return to the defaults on both phones. Edit again, then pick Custom: the lists don't change.
  5. Pick Full bar, reload the host, create a new room: still Full bar with the Full bar lists. Pick Custom after an edit, reload: still Custom with the edited lists.
  6. Host with old saved lists matching neither preset (set the spirits key in devtools to a custom array and remove `wheel-of-pour-tune.wheels`, reload): a new room starts on Custom with those lists.
  7. Play a game through Crown and tap New game: phone A still shows the right "Wheels: …" line. A phone B that joins after a change shows the right line straight away.
  8. On a ~375×667 portrait phone the Wheels row, both panels, Round time and Start fit sensibly.
- [ ] Custom keeps your own lists: host + 1 phone via GitHub Pages (never run in a browser yet)
  1. On Custom, edit a spirit and a theme. Pick Full bar: both lists change on the host and phone. Pick Custom: the edits come back on both.
  2. Pick Home bar and reload the host page, create a room: Home bar. Pick Custom: the edits come back.
  3. On Home bar, edit one entry: the choice flips to Custom. Pick Full bar, then Custom: you get Home bar with that one edit, not the older Custom lists.
  4. On Custom, delete every entry of Spirits (Start shows the error). Pick Home bar, then Custom: Spirits comes back as the last non-empty Custom list.
  5. Returning host from before this change: in devtools set `wheel-of-pour-tune.spirits` and `wheel-of-pour-tune.themes` to non-preset lists and remove `wheel-of-pour-tune.wheels` and both `.custom` keys; reload and create a room: starts on Custom with those lists. Pick Home bar, then Custom: they come back.
- [ ] Judge only: host + 2–3 phones via GitHub Pages (never run in a browser yet)
  1. Phone A taps Judge Only: the button shows a confirm label (e.g. "Yes, I'm a critic"), the paired mocking line appears under it, and "Fine, I'll mix" shows. No browser dialog. Try a fast double tap: it must not arm and confirm in one go.
  2. Tap Fine, I'll mix: back to Judge Only at once. Arm again and wait ~5 s: reverts on its own. Arm a few times: the lines vary.
  3. Arm and confirm: A shows "judging" in the player list on every phone and its button reads "Mix after all". Tap it: back to competing at once, no mocking, tag gone everywhere.
  4. The host does the same: its tag reads "host · judging".
  5. Host + A with A judge-only: Start is disabled and the line reads "Need at least 2 people mixing". A taps Mix after all: Start enables.
  6. Host judge-only with A and B mixing: Judge Only disappears on Start; the host sees "You're judging: A vs B", gets both judging cards, sees "N of M judges in", and can reveal and Crown; the champion screen shows on every phone.
  7. Host, A, B mixing and C judge-only (4 in the room): competitors get no score cards; only C judges. Then host + A mixing and B judge-only (3 in the room): the host and A score each other's drink and B scores both.
  8. Arm Judge Only on a phone and have the host tap Start within 5 s: the control disappears and that phone is mixing.
  9. A judge-only phone reloads mid-game and rejoins with the same name: lands as a judge. After Crown, New game: the tags and buttons match what they were (a phone that rejoined mid-game shows Judge Only again).
  10. Two phones with the same name, one judge-only: each phone's button matches its own tag.
  11. On a ~375×667 portrait phone the armed state (confirm button, mocking line, back-out) fits without pushing Start off screen badly.
- [ ] Invite link shows Join only: two phones via GitHub Pages (never run in a browser yet)
  1. Phone A creates a room and copies the link. Phone B opens the link: only "Join room CODE" shows (no Create room or divider), and the code is prefilled.
  2. Phone B enters a name and taps Join (and separately, presses Enter): B appears in A's player list, the same room code shows on both phones, and B sees no settings editors or Start button.
  3. On the invite screen, tap "Start my own room instead": Create room and the divider return, Join goes back to grey "Join room", and Create room works.
- [ ] Fun pass: host + 2-3 phones via GitHub Pages (needs a deployed HTTPS page; the fun pass has never been run on phones)
  1. Real phones: host + 2-3 phones on the deployed page, play a full game through Crown at ~375×667. Check the game screen fits without scrolling during the countdown.
  2. Sound: with the host's phone on and guests off by default, check the tick, buzzer, curveball, drum roll, score and fanfare sounds by ear, and that the toggle is saved per phone.
  3. Tonight's menu: tap Share the menu on a phone and check the share sheet. Where share isn't supported, check "Copied!" after the clipboard copy.
  4. Wake lock: during a game the screen stays awake; after backgrounding and returning to the page it is kept awake again; New game releases it.
  5. iPhone Safari: repeat steps 1–4 on an iPhone (sound, wake lock and layout).
  6. Reduced motion (phone setting on): the reveal goes straight to the final state with no confetti.
  7. Phones narrower than 360px: check the game screen layout (wheels, Spin, countdown, summary card) and that nothing is cut off.
  8. iPhone Safari: tap a generated name in the name field; the whole name is selected.
  9. Close and reopen the page mid-game: the same name, role and pick come back.
- [ ] Room survives leaving the app: Pixel host + iPhone via GitHub Pages
  1. Reported bug, 2026-12-25: Pixel creates a room, shares the link through a messaging app, stays there 30+ s, returns; iPhone opens the link and joins.
  2. Same, but iPhone taps Join while the Pixel is still in the messaging app: "Can't reach the room yet..." shows, then it joins by itself when the host returns within a minute.
  3. Mid-game, host leaves for 10+ s and returns: same screen, roles and voting still work.
  4. Host airplane mode on/off in the lobby: "Reconnecting the room..." then the player count returns.
  5. iPhone player backgrounds and returns: not sent to the home screen.
  6. If Android closes the host tab entirely the room is lost: known limit.
- [ ] Intermediate bar: host + 1 phone via GitHub Pages (never run in a browser yet)
  1. The host's Wheels menu reads Home bar, Intermediate bar, Full bar, Custom. Pick Intermediate bar: both phones show 6 spirits and 6 themes, and the player reads "Wheels: Intermediate bar".
  2. Reload the host and create a room: still Intermediate bar with the same lists.
  3. Edit one entry: the choice flips to Custom and the edit stays. Pick Intermediate bar: the 6 + 6 lists return.
  4. Start and Spin: both 6-slice wheels draw cleanly, no theme label is cut off, and both phones land on the same result.
  5. When Highball or Herb garden comes up, the bartender's card shows a tip that fits the theme.
- [ ] Drink the Part: host + 1 phone via GitHub Pages (never run in a browser yet)
  1. The host's Wheels menu reads Home bar, Intermediate bar, Full bar, Drink the Part, Custom. Pick Drink the Part: both phones show "Characters · 6 characters" and "Rules · 8 rules", and the player reads "Wheels: Drink the Part".
  2. Reload the host and create a room: still Drink the Part with the same lists and labels.
  3. Type in a character entry: the choice flips to Custom, labels return to Spirits/Themes on both phones, and the cursor stays in the field. Pick Drink the Part again: lists and labels return.
  4. Start and Spin: captions read Characters and Rules, no slice label is cut off, both phones land on the same result, and the summary reads "Character: ..." and "Rule: ...".
  5. A phone that joins mid-game shows the same captions and result.
  6. The bartender's card suits the character and rule; Zero proof shows an alcohol-free recipe.
  7. New game, then Home bar: labels return to Spirits and Themes.
- [ ] Fits the brief label: any game with a judge (never run in a browser yet)
  1. The voting screen's second row reads "Fits the brief" and is not cut off.
  2. The results line reads "Taste … · Fits the brief … · Presentation …" and wraps cleanly on a narrow phone.
  3. The On the Nose award reads "… Fits the brief average".
