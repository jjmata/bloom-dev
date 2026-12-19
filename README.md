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

On [bloom-dev](https://jjmata.github.io/bloom-dev/), select **Tab mirror** on the stage or in the mixing desk and choose your Spotify tab with the lyrics open. The browser needs a fresh selection each time sharing begins. Changing songs in the same tab keeps the mirror connected. The stage shows the video locally while the music stays in Spotify. Stop sharing to return to your previous lyric line. Protected content may appear blank.

Before entering VR, select **Mic → Enable mic**. While Bloom has focus, squeeze and release the **right middle-finger grip** once to mute both the mic track and PA output. Squeeze again to go live. The stand reads green **LIVE** or red **MUTE** and goes dark when powered off. The grip never requests microphone access. The right index trigger still changes lighting.

Manual mute survives focus and tracking interruptions. Bloom temporarily silences a live mic during these interruptions. When the headset fully hides Bloom, the mic shuts off immediately. Tab sharing pauses for up to 15 seconds and resumes if you return in time. Exiting VR ends both. To see the number of grip toggles, open **?** after VR.

### Timed lyrics on Quest

If the shared Spotify window goes black when you minimize it, open [Timed lyrics](https://jjmata.github.io/bloom-dev/?test=timed). This test draws the words in Bloom without screen sharing. The sample is ready to try, even without music.

1. Choose **Load lyrics** and paste or import your own or licensed lyrics. A timed `.lrc` file works best. For plain text, choose the number of seconds per line. Editing lyrics or changing the pace resets the clock. Lyrics stay in memory until you reload or leave the page.
2. Select **Go to mic**. Enable your microphone if desired, play the song separately on the headset and enter VR. The first line is already visible in white, with the next in pink.
3. Squeeze the **left grip** on the first word of the white line. This starts the clock at that line’s timestamp, skipping any instrumental lead-in. Squeeze again to pause or resume. The bar measures time until the next line. After the last line, squeeze to restart.
4. Tap **A** to advance the lyrics by 0.25 seconds or **B** to move them back by 0.25 seconds. Flick the **right stick** up or down to jump to the previous or next line. The **right grip** still toggles mic mute.

Bloom runs its own clock. Pausing or skipping the music requires adjusting the lyrics separately. On desktop in **On stage**, press **T** to start or pause, **,** or **.** to adjust timing, and **[** or **]** to change lines.

For example, starting on the first word below brings up the next line 3.25 seconds later.

```text
[00:12.00]We missed the last train home
[00:15.25]So we sang until the first
```

### If the mirror turns black

Choose the Spotify **tab** in the picker if offered. In VR, Bloom reads the shared video track directly where supported. It falls back to individual frames or a muted video preview. If the picture goes black, squeeze the **left grip** once. A pink mark in the top left means the alternate canvas rendering path is on. Squeeze again to return. Both use the same authorized video track.

Compare 10 seconds in focused VR with 10 seconds under the headset switcher. Exit VR and open **?** to see the local mirror report. It counts incoming direct frames, snapshots, texture uploads and how long the source was muted. On bloom-dev the report also counts near-black input samples taken about once a second. Samples are discarded immediately. The counts stay on the page. Black samples can include intentionally dark content. If Quest stops supplying the picture, Bloom can only wait for it to resume.

## Soundcheck on bloom-dev

Open [the test stage](https://jjmata.github.io/bloom-dev/) and select the flask at the top. Each link reloads the page with a single change. Switching tests stops the mic and clears unsaved lyrics. The menu is available on bloom-dev and localhost. The standalone file still opens the regular stage.

| Test | What to try |
| --- | --- |
| [Original](https://jjmata.github.io/bloom-dev/?test=original) | Try the standard PA and lyrics. Tab mirror is available here too. |
| [Timed lyrics](https://jjmata.github.io/bloom-dev/?test=timed) | Keep music playing separately and run timed cues directly on the stage monitor. |
| [Singer monitor](https://jjmata.github.io/bloom-dev/?test=singer) | Sing without switching windows. You hear your own voice naturally plus a short room reflection. At zero room echo the vocal output is silent. Device latency can still affect the reflection. |
| [Window frame](https://jjmata.github.io/bloom-dev/?test=frame) | Position a separate Quest window over a 3D frame. The two windows remain independent. Bloom cannot move or read Spotify. |
| [Tab mirror](https://jjmata.github.io/bloom-dev/?test=share) | Start at the mic with a dedicated monitor. Choose a tab or window before entering VR. |

**Fitting the frame.** Start at the mic facing forward. In adjustment mode, use the left stick to position the frame and the right stick to resize it. Hold the left trigger to change rotation and depth with the left stick and tilt with the right. Squeeze the left grip to lock the fit locally and resume walking, or squeeze again to edit. Position your Quest window by hand. The frame stays fixed in your room during virtual movement. If you recenter the headset or start elsewhere, adjust the fit again. On desktop, use **Adjust → Reset → Lock** to restore the initial fit.

**Reading the report.** Focus losses count transitions to visible but blurred XR. Tracking gaps count interruptions to pose data while visible. Bloom mic pauses count times the app suspended a live mic. Device mutes count mute events reported by the media track. Zero counts cannot rule out processing or hardware dropouts. The counters reset each session and stay on the page.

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
| Microphone | V opens settings or turns off an active mic | Right middle-finger grip toggles mute |

For a headset, open the page over HTTPS in a WebXR browser. Prepare your lyrics and enable the mic before selecting **Enter VR**. If the button is missing, open **?** for the browser's VR status.

## Revisions

The first four playable commits preserve the original stage, Quest support, live microphone and mixing desk builds in order. Each includes the matching source and a standalone game at the same path.

## Development

The root [index.html](index.html) is the playable single-file build. Its scripts, styles and four WebP textures are embedded. Edit [src/](src/) and rebuild with Node.js 18 or newer. No packages are required.

```sh
node scripts/build.mjs
node scripts/build.mjs --check
node scripts/test-analytics.mjs
node scripts/test-mic.mjs
node scripts/test-monitor.mjs
node scripts/test-mirror.mjs
node scripts/test-screen.mjs
node scripts/test-timeline.mjs
node scripts/test-timed.mjs
```

Commit the source and rebuilt HTML together. To try an older version, select a commit in the [game file history](https://github.com/jjmata/bloom/commits/main/index.html) and download its raw `index.html`.

## License

Bloom is available under the [MIT License](LICENSE). Third-party players, music and any lyrics you supply remain subject to their respective terms and rights.
