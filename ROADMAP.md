# Wheel of Pour-tune roadmap

**Next up:** Voting

## Game format (decided)
- Everyone plays in heats of two. Both competitors in a heat mix to the same spirit + theme spin. Everyone else judges.
- Heat pairings are shuffled by the host's phone at Start.
- Odd player count: the last heat is a three-way, so nobody sits out.
- After all heats, the two heat winners with the highest score % play a final with a fresh spin (a % is an average, so heats with different judge counts compare fairly).
- 2 or 3 players: allowed. Everyone votes on the other drinks (never their own), and ties are allowed. 4+ players: competitors can't vote.
- Scoring: each judge scores every drink in the heat (except their own) 1–5 on three fixed categories: Taste (counts double), Theme (how well it answers the spirit + theme spin) and Presentation (glass, garnish, colour). A drink's score is its weighted average across its judges as a % of the maximum (20 points), e.g. Taste 4, Theme 3, Presentation 5 = (8+3+5)/20 = 80%.
- Heat winner: highest %. Tiebreak: higher Taste average; if still tied, it's a tie.
- Scores stay hidden until the host reveals. Judges can change their scores until then. The host sees how many judges have submitted and can reveal at any time. The reveal shows each drink's % and its per-category averages.
- Start needs at least 2 players.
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
- [x] Beginner-friendly default wheels: Spirits = Vodka, Rum, Tequila, Whiskey; Themes = Citrusy (lemon, lime, orange); Tropical (pineapple, coconut, juice-forward); Dessert (coffee, chocolate, nut liqueurs); Cozy winter (cinnamon, apple, ginger, warm spice); "options works best" hint range is now 4–8 (code complete and reviewed; browser test pending, see below)

## Next
- [ ] Voting: after the timer, each judge gets a card per drink in the current heat (not their own) with Taste / Theme / Presentation rated 1–5 and Submit; competitors can't score (except in 2- or 3-player games, where everyone scores the other drinks); host sees "N of M judges in" and reveals the scores (% plus category averages) and the heat winner
- [ ] Heats and final: play each heat in turn (fresh spin, timer, scoring); track heat winners and their score %; the top two by % play a final with a fresh spin; announce the champion
- [ ] List presets: one per-game "Wheels" selector in the host's lobby with three options, Home bar / Full bar / Custom, setting both the Spirits and Themes lists at once; players see the chosen preset read-only
  - Home bar (default for new hosts): today's beginner defaults (Spirits = Vodka, Rum, Tequila, Whiskey; Themes = Citrusy (lemon, lime, orange); Tropical (pineapple, coconut, juice-forward); Dessert (coffee, chocolate, nut liqueurs); Cozy winter (cinnamon, apple, ginger, warm spice)).
  - Full bar: an 8-item bartender list for each wheel, to be redone before this story starts. Starting point is the old defaults: Spirits = Whiskey (bourbon or rye), Gin, Vodka, Agave (tequila or mezcal), Sugarcane (white rum, dark rum, or cachaça), Brandy/Cognac, Amaro (Montenegro, Averna, Nonino, Cynar), Wild card; Themes = Tiki, Brunch, Dessert, Holiday, Sour, Spirit-forward, Low-ABV, Color challenge.
  - Custom: the host's own lists, saved separately from the presets so switching to a preset and back to Custom restores them. Editing any entry of either list while on Home bar or Full bar switches the selector to Custom (starting from the lists as they were).
  - Returning hosts with lists saved before this change start on Custom with those lists, so nothing is lost.
  - Remove the "Reset to defaults" button: picking a preset is the reset.
  - The selector choice is remembered on the host's phone.

## Not yet verified
- [ ] Lobby tested on two phones via GitHub Pages (never run in a browser yet)
- [ ] Spirit wheel: host + 2 phones via GitHub Pages (never run in a browser yet)
  1. Host creates a room. Lobby shows the editable Spirits list with the 8 defaults, "8 spirits", no hint, Start enabled.
  2. Phones A and B join. Each sees the list read-only; the host's player list shows both.
  3. Host renames an entry, adds one, removes one. A and B update live while the host types.
  4. Host removes entries down to 5: muted "6–8 options works best" hint appears, Start stays enabled. At 6–8 the hint disappears; at 9–12 it returns.
  5. Host blanks entries until under 2: red "Add at least 2 spirits to start", Start disabled. Adds past 12: "12 spirits max: remove some to start", Start disabled. Whitespace-only rows are not counted. Phones keep updating live while out of range.
  6. "Reset to defaults" restores the 8 defaults on the host and both phones.
  7. Edit the list, reload the host page, create a new room: the edited list is pre-filled.
  8. Host taps Start: all three phones show the same wheel, short slice labels (e.g. "Whiskey", "Sugarcane", "Brandy/Cognac"), and only the host has Spin.
  9. Host taps Spin: all phones animate about 4s, land on the same slice at about the same time, and show the full name (e.g. "Sugarcane (white rum, dark rum, or cachaça)") in large text. Spin is disabled while spinning; spin again works.
  10. After a spin lands, a third phone joins: it goes straight to the wheel at the landed position with the result shown. Spin again and have a phone reload and rejoin mid-spin: it animates the remainder, then shows the result.
  11. On a ~375×667 portrait phone, heading, wheel, Spin and result fit without scrolling. Try a 60-character entry name.
- [ ] Theme wheel: host + 2 phones via GitHub Pages (never run in a browser yet)
  1. Host creates a room. Lobby shows two collapsed panels, "Spirits · 8 spirits" and "Themes · 8 themes", then the player list stays visible and Start is easy to reach. No message under Start.
  2. Host opens Themes: the 8 defaults (Tiki … Color challenge). Rename, add and remove entries; blanks are ignored; outside 6–8 the "6–8 options works best" hint shows; "Reset to defaults" restores the 8. The panel summary count updates live. Collapse and reopen both panels.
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
  11. Link to a room that doesn't exist: after joining, "No room with that code." and the home screen stays.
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
- [ ] Beginner-friendly default wheels: host + 1 phone via GitHub Pages (never run in a browser yet). Supersedes the default counts and the 6–8 hint in the spirit wheel and theme wheel checks above (spirit steps 1, 4, 6, 8, 9; theme steps 1, 2).
  1. In a fresh browser (or after clearing site data), host creates a room: panels read "Spirits · 4 spirits" and "Themes · 4 themes"; neither list shows a hint; Start enables once a phone joins.
  2. Host opens Spirits: Vodka, Rum, Tequila, Whiskey. Opens Themes: Citrusy (lemon, lime, orange); Tropical (pineapple, coconut, juice-forward); Dessert (coffee, chocolate, nut liqueurs); Cozy winter (cinnamon, apple, ginger, warm spice). Phone A sees the same lists read-only.
  3. Host cuts Spirits to 3: muted "4–8 options works best" hint shows, Start stays enabled. Back to 4: hint clears. "Reset to defaults" restores the 4 spirits and 4 themes on both phones.
  4. A host with lists saved before this change (edit a list, then reload): the saved lists still load, not the new defaults.
  5. Start and Spin: the 4-slice spirit wheel and 4-slice theme wheel draw cleanly (labels readable, no gaps or overlapping colours) and land in sync on both phones; theme slice labels read "Citrusy", "Tropical", "Dessert", "Cozy winter"; the summary card shows both results, with the theme's full name and hint in brackets (e.g. "Citrusy (lemon, lime, orange)").
