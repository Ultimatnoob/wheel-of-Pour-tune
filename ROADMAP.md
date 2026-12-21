# Wheel of Pour-tune roadmap

**Next up:** Theme wheel (reuse the list editor and wheel from list-editor.js / wheel.js)

## Done
- [x] Project scaffold (static site, no server)
- [x] Create / join room with 6-character code
- [x] Shared lobby and player list
- [x] Host starts game (placeholder screen)
- [x] Spirit wheel with host-editable spirit list (code complete and reviewed; browser test pending, see below)

## Next
- [ ] Theme wheel (reuse the list editor and wheel from list-editor.js / wheel.js)
- [ ] Competitor and judge roles
- [ ] Scoring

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
