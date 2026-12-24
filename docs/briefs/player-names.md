# Player names: same-name fix and name generator

## 1. Same-name fix
Votes, backs and rejoins are keyed by player name, so two Sams overwrite each other. Keep the name keys, but make
names unique per room, and recognise a returning phone by a token instead of guessing from the name.

- Token: random id made once per tab, kept in sessionStorage (`wheel-of-pour-tune.token`; in-memory fallback). Sent
  in `join`. Host validates it (string, 8-64 chars; anything else = no token). Never relayed to other phones or logged.
- Host keeps, for the life of the room, token -> { requested, assigned }.
- `assignName(requested, token)` on join, comparing names case-insensitively, host's own name included:
  1. Known token, and (game started, or requested equals its requested or assigned name): keep the assigned name,
     unless another connected phone holds it by now (then rule 3). An older connection with the same token is
     replaced: close it and drop that guest, no matter whether it still looks open.
  2. Name not held by a connected phone: use it as typed. Mid-game this keeps today's rejoin by name for a phone
     that lost its token.
  3. Held by a different connected phone: append " 2", " 3"... to the first free one (free = not connected, not in
     game.heats, not a key in game.votes or in any heat of game.backs), trimming the base so the result fits 20 characters.
- The old "stale connection" guess in rebindHeatEntry (stealing an entry whose connection still looks open) goes away
  for phones with a different token: it would let a second Sam take the first one's role.
- Host answers a join with `{ type:'welcome', name }` before the lobby and state messages. The guest validates it
  and uses it as myName. If it differs from what was typed, show in the lobby and on the game screen:
  "Someone here is already Sam, so you're Sam 2."
- Put the pure decision in a function that node can test without PeerJS.

## 2. Name generator
- `randomPlayerName()` in bar-cards.js, at most 20 characters, always. Half the time a pun, half the time
  drunk word + animal ("Smashed Panda").
  Puns: Tequila Mockingbird, Gin Reaper, Rum Forrest Rum, Whiskey Business, Pour Decisions, Obi-Wine Kenobi,
  Martini McFly, Bourbon Legend, Rye Gosling, Absinthe Minded, Sir Sips-a-Lot, Mai Tai Fighter, Gin Diesel,
  Bellini Eilish, Negroni Macaroni, Julep Caesar, Spritz Happens, Cognac the Barbarian, Cider Man, Vermouth to Feed.
  Drunk words: Smashed, Tipsy, Sloshed, Pickled, Sozzled, Buzzed, Hammered, Wobbly, Woozy, Merry, Fizzy, Plastered,
  Squiffy, Tiddly, Hungover, Blotto.
  Animals: Panda, Otter, Flamingo, Badger, Llama, Penguin, Walrus, Raccoon, Hedgehog, Koala, Moose, Ferret, Sloth,
  Pelican, Hamster, Alpaca.
- The home "Your name" field is pre-filled on load, for hosts and invited guests. Add a dice button beside it
  (same pattern as the drink-name dice, label "Another name"). Never the same name twice in a row.
- Tapping into a generated name selects it all, so typing replaces it. A name the person typed is not auto-selected.
- After creating or joining, save { name, at } in localStorage and pre-fill that for 12 hours, so a phone that
  reloads or reopens the page rejoins under its own name. For a guest save the name the host assigned.
- Invite view status: "Joining room CODE: keep this name or type your own." Don't auto-focus the field there any
  more: it would open the keyboard over the Join button. Enter in the field still joins.
