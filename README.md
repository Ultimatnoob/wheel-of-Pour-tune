# Wheel of Pour-tune

A browser game for same-room play. One phone creates a room, everyone else joins with the code on their own phone, and the game runs phone-to-phone with no server of ours.

## Run locally

Open `index.html` in a browser, or serve the folder:

```
npx serve .
```

Phones need the page over HTTPS (for example, the GitHub Pages URL) to join reliably, so test on your phone after deploying.

## Deploy (GitHub Pages)

1. Push to https://github.com/Ultimatnoob/wheel-of-Pour-tune (already created).
2. Settings → Pages → deploy from the `main` branch, root folder.
3. Share the Pages URL with the group.

## How it connects

- [PeerJS](https://peerjs.com) (loaded from unpkg) wraps WebRTC. Its free public broker only introduces the phones; game data then travels directly between them.
- The host's phone is the hub: it creates the room (peer ID `wheel-of-pour-tune-<CODE>`), relays the lobby, and starts the game.

Progress and next steps: see [ROADMAP.md](ROADMAP.md).
