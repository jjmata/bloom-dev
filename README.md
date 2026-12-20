# Bloom

Walk through a crescent of flowers, step up to the mic and look out over a full arena. Bloom runs in a WebGL 2 browser, with an optional WebXR mode for headsets.

![The view from the microphone, with the lyrics monitor beside the flower runway](docs/monitor.png)

## Try it

1. Download [index.html](https://github.com/jjmata/bloom/raw/refs/heads/main/index.html) and open the saved file in your browser. The stage runs offline.
2. Press **2** to stand at the mic. Use **[** and **]** to step through the sample lines on the monitor.
3. Open **Desk → Stage monitor** to paste your own lyrics or import a text file. The white line is the current cue. The pink line comes next.
4. Put on headphones and start at low volume. Select **Mic → Enable mic**, allow access and walk closer to the stand. Adjust the PA level and echo to taste. Bloom monitors your voice locally without recording or uploading it.

**Desk → Listen** loads an official Spotify or Apple Music player from a shared song, album or playlist link. Loading a player stops the mic and audience sound. Leaving Listen closes the player. For a performance, play music separately and use your own cues or mirror the player tab. The player requires an internet connection and may offer only a preview.

## Spotify and the Quest mic

Open **Mic → Echo delay** before entering VR. Start at **0 ms** for direct voice only, then try **6 ms** (the default) for a smaller room. **22 ms** restores the original arena timing. The slider sets the first reflection and scales the later echoes and decay with it. **Arena echo** controls how loud the reflections are.

Bloom adjusts the direct voice level without buffering it for compressor look-ahead. The headset, browser and audio devices can still add latency. Changing the slider leaves the mic running and keeps the selected height and mute state.

On [bloom-dev](https://jjmata.github.io/bloom-dev/), select **Tab mirror** on the stage or in the mixing desk and choose your Spotify tab with the lyrics open. The browser needs a fresh selection each time sharing begins. Changing songs in the same tab keeps the mirror connected. The stage shows the video locally while the music stays in Spotify. Stop sharing to return to your previous lyric line. Protected content may appear blank.

On bloom-dev, choose **Enter VR + mic**. Bloom requests microphone access when the first visible VR frame renders. Allow access if prompted. The stage still works without permission. If the headset doesn't show the prompt in VR, exit and use **Mic → Enable mic** before entering again. A mic you already enabled is reused, including its mute setting.

Squeeze the **left middle-finger grip** to adjust the stand. The first squeeze lowers it one foot, the second lowers it another foot and the third returns it to full height. The phone, LED ring and microphone pickup move together. The setting lasts until you reload the stage.

While Bloom has focus, squeeze and release the **right middle-finger grip** once to mute both the mic track and PA output. Squeeze again to go live. The LED ring on the stand glows green with your voice when live, turns red when muted and goes dark when the mic is off. The grip never requests microphone access. The right index trigger still changes lighting.

Manual mute survives focus and tracking interruptions. Bloom temporarily silences a live mic during these interruptions. When the headset fully hides Bloom, the mic shuts off immediately. Tab sharing pauses for up to 15 seconds and resumes if you return in time. Exiting VR ends both. Open **?** after VR to see mute toggles and a local report of shared video frames. If Quest stops sending the picture when you hide a window, try **Mirror phone** instead.

## Soundcheck on bloom-dev

Open [the test stage](https://jjmata.github.io/bloom-dev/) and select the flask at the top. Each link reloads the page with a single change. Switching tests stops the mic and clears unsaved lyrics. The menu is available on bloom-dev and localhost. The standalone file still opens the regular stage.

| Test | What to try |
| --- | --- |
| [Original](https://jjmata.github.io/bloom-dev/?test=original) | Try the standard PA and lyrics. Tab mirror is available here too. |
| [Head nods](https://jjmata.github.io/bloom-dev/?test=nod) | Nod gently to the beat three or four times. The pit bounces and the stands sway. Pause for five beats to let the crowd settle. |
| [Crowd jumps](https://jjmata.github.io/bloom-dev/?test=jump) | Press **J** at the mic on desktop to preview a jump. In VR, Bloom estimates a hop from headset height. Only try it if you have room. |
| [Mirror phone](https://jjmata.github.io/bloom-dev/?test=phone) | Pair [Safari on your phone](https://jjmata.github.io/bloom-dev/phone/) with the stage, then open the music app. |
| [Tab mirror](https://jjmata.github.io/bloom-dev/?test=share) | Start at the mic with a dedicated monitor. Choose a tab or window before entering VR. |

Head nods use headset pitch only. Bloom estimates your tempo locally, even with the mic muted. On desktop, drag up and down in On stage or Runway to preview it. Look for the tempo in the flask button, or check **?** after VR for the last detected tempo. If the lights are paused, resume them first.

Crowd jumps run separately from head nods. Nearby groups tend to respond first, a few jump twice, and repeated cues draw fewer jumps until the crowd recovers. After VR, **?** shows the number of detected hops. A similar head movement can register too. Both tests use local motion data only.

**Reading the report.** Focus losses count transitions to visible but blurred XR. Tracking gaps count interruptions to pose data while visible. Bloom mic pauses count times the app suspended a live mic. Device mutes count mute events reported by the media track. Zero counts cannot rule out processing or hardware dropouts. The counters reset each session and stay on the page.

### Mirror an iPhone to the stage

1. Put both devices on the same Wi-Fi. In Quest Browser, open [the stage](https://jjmata.github.io/bloom-dev/) and select **Desk → Phone → Get pairing code** before entering VR.
2. On iOS 27 or later, open [the phone page](https://jjmata.github.io/bloom-dev/phone/) directly in Safari. Enter the six digits within three minutes. Select **Pair with stage**.
3. Check that both devices show the same four digits. If they differ, cancel. Turn on Focus to hide notifications. The headset can see everything on the shared screen.
4. Tap **Share screen**, choose **Share Entire Screen** and wait for the countdown. Check that the clock moves in the Desk preview. Select **Go to mic** to see your phone mounted on the stand. Leave Safari open, switch to your music app and open the lyrics. Keep the phone unlocked.
5. Play the music through the phone or its speakers. Enter VR on Quest. The virtual phone rotates with yours. The right grip still mutes the stage mic. Exit VR, select **Stop mirroring** or stop sharing on the phone to disconnect.

The [Mirror phone shortcut](https://jjmata.github.io/bloom-dev/?test=phone) opens Desk directly on **Phone**. Mirroring hides the floor monitor. Stop sharing to return to the previous line of your pasted or imported lyrics.

Some apps may hide content or pause playback during sharing. Check the moving timer on the phone page or a nonprivate screen such as Clock to distinguish an app restriction from a connection problem. If pairing fails, check that the Wi-Fi allows direct connections between devices and start with a fresh code.

The phone requests screen video only. Bloom does not request the phone mic, record the screen or access music accounts. Pairing needs an internet connection. PeerJS Cloud brokers the initial data connection, and Google STUN helps the browsers find each other. After pairing, Bloom disconnects from PeerJS Cloud and negotiates the video over the paired channel. Bloom uses direct WebRTC with no TURN relay. It can fail on isolated networks. Neither the pairing code nor the video is sent to Analytics.

## Traffic measurement

Only the [GitHub Pages version](https://jjmata.github.io/bloom/) loads Google Analytics, and only after you allow analytics cookies. You can play without choosing or decline. Open **? → Reset cookie choice** to turn off measurement and choose again. The preference is stored in your browser.

Bloom measures visits, referral sources and feature use. Each event includes a coarse `bloom_device` category inferred from the browser. Quest includes the headset's regular browser window. Desktop includes PC browsers that may drive a headset. Mobile includes tablets. Unrecognized browsers fall under Other.

| GA4 event | When it counts |
| --- | --- |
| `page_view` | The hosted page loads with consent or the visitor opts in. |
| `vr_entered` | The first visible immersive frame renders successfully. |
| `mic_enabled` | Mic capture and live monitoring start successfully. |
| `vr_with_mic` | A visible immersive frame renders with a live, enabled, unmuted mic. |

Each event fires at most once per page load. In GA4 Explore, compare **Total users** by **Bloom device** (event-scoped `bloom_device`) and **Event name**. One person on multiple browsers can count more than once. Mic use indicates an enabled microphone, not whether anyone sang.

Bloom sends no audio, mic levels, song selections or lyrics to Analytics. It strips page query parameters and limits referrers to their origin. Keep enhanced measurement off in the web stream to avoid collecting link clicks and form interactions. [How Google uses data](https://policies.google.com/technologies/partner-sites).

Downloads, local previews and forks skip the tag. If you move the public site, update the URL and cookie path in [src/analytics.js](src/analytics.js) and the GA4 web stream.

## Controls

| Action | Desktop | VR |
| --- | --- | --- |
| Walk | W A S D | Left stick |
| Look or turn | Drag or arrow keys | Head tracking or right stick sideways |
| Change position | 1 balcony, 2 mic, 3 runway, 4 overhead | Left trigger switches between mic and runway |
| Change lighting | L | Right trigger |
| Previous or next line | [ or ] | Right stick up or down |
| Cycle mic height | G | Left middle-finger grip |
| Microphone | V opens settings or turns off an active mic | Right middle-finger grip toggles mute |

For a headset, open the page over HTTPS in a WebXR browser. Prepare your lyrics and select **Enter VR + mic** on bloom-dev. The regular desktop stage starts with the mic off. If the button is missing, open **?** for the browser's VR status.

## Revisions

The first four playable commits preserve the original stage, Quest support, live microphone and mixing desk builds in order. Each includes the matching source and a standalone game at the same path.

## Development

The root [index.html](index.html) is the playable single-file build. Its scripts, styles and four WebP textures are embedded. Edit [src/](src/) and rebuild with Node.js 18 or newer. No packages are required.

```sh
node scripts/build.mjs
node scripts/build.mjs --check
node scripts/test-analytics.mjs
node scripts/test-mic.mjs
node scripts/test-pa.mjs
node scripts/test-monitor.mjs
node scripts/test-desk-phone.mjs
node scripts/test-phone-link.mjs
node scripts/test-phone-sender.mjs
node scripts/test-mirror.mjs
node scripts/test-screen.mjs
node scripts/test-rhythm.mjs
node scripts/test-jump.mjs
```

Only hosted phone pairing needs the [phone/](phone/) directory. Its [PeerJS 1.5.5 browser build](phone/peerjs-1.5.5.min.js) comes from the peerjs npm package, distributed under the [MIT license](phone/peerjs-LICENSE.txt). The main stage loads this library only when pairing is requested.

Commit the source and rebuilt HTML together. To try an older version, select a commit in the [game file history](https://github.com/jjmata/bloom/commits/main/index.html) and download its raw `index.html`.

## License

Bloom is available under the [MIT License](LICENSE). Third-party players, music and any lyrics you supply remain subject to their respective terms and rights.
