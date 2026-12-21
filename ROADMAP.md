# Wheel of Pour-tune roadmap

**Next up:** Competitor and judge roles

## Game format (decided)
- Everyone plays in heats of two. Both competitors in a heat mix to the same spirit + theme spin. Everyone else judges.
- Heat pairings are shuffled by the host's phone at Start.
- Odd player count: the last heat is a three-way, so nobody sits out.
- After all heats, the two heat winners with the highest vote share (not raw votes, since judge counts can differ) play a final with a fresh spin.
- 2 players: allowed. The two vote on each other's drinks, and ties are allowed. 3+ players: competitors can't vote.
- Round time: host picks it in the lobby, default 5 minutes. Once both wheels have landed, the host taps a Start timer button (so competitors can get in place first), and the countdown runs on every phone.

## Done
- [x] Project scaffold (static site, no server)
- [x] Create / join room with 6-character code
- [x] Shared lobby and player list
- [x] Host starts game (placeholder screen)
- [x] Spirit wheel with host-editable spirit list (code complete and reviewed; browser test pending, see below)
- [x] Theme wheel with host-editable theme list (code complete and reviewed; browser test pending, see below)
- [x] Invite link: lobby shows a copyable/shareable `?room=CODE` link; opening it pre-fills the code (code complete and reviewed; browser test pending, see below)

## Next
- [ ] Competitor and judge roles: host builds shuffled heat pairings at Start (three-way last heat when odd); each phone shows "You're mixing" or "You're judging" for the current heat
- [ ] Round timer: host-selectable round time in the lobby (default 5 minutes); after both wheels have landed the host taps Start timer, and the countdown shows on all phones
- [ ] Voting: judges pick a winner on their phone; competitors can't vote (except in a 2-player game, where both vote); host reveals the result
- [ ] Heats and final: track heat winners and vote share; top two by vote share play a final with a fresh spin; announce the champion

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
