# Kanthast mobile app: audit, research and plan

Written 1 December 2026, before building. Sections 1 to 7 describe the starting point; **section 8 is the current state**. Decision taken: **School first**.

## 1. What exists today

| Item | State |
|---|---|
| Android | Capacitor 8 shell in `Professional/Frontend/android`, app ID `com.kanthast.app`, version 1.0 (code 1), min SDK 24, target SDK 36 |
| iOS / iPadOS | No project. `capacitor.config.ts` has an `ios` block, but there is no `ios/` folder and no `@capacitor/ios` package |
| School app | None. The School web app has no Capacitor setup at all |
| `Kanthast.apk` (repo root) | Old Professional build |

### Blockers found

Checked by loading the bundles in desktop Chrome with phone emulation, served from `https://localhost` as the app serves them. Not yet checked on a device.

1. **The app never gets past the splash screen.** The app build uses `base: './'`, so the router gets the basename `/.` and renders nothing. Both the shipped APK and a fresh build log: `<Router basename="/."> is not able to match the URL "/"`.
2. **No server address.** With no `VITE_API_BASE_URL`, the app calls `./api/v1`, which points at the app's own files. No env file sets it, and the shipped bundle contains no production URL.
3. **The server would refuse the app.** Neither backend lists the app origins (`https://localhost`, `capacitor://localhost`) in its allowed origins unless `CORS_ORIGINS` adds them on Vercel.

### Quality and performance problems

| Area | Problem | Fix |
|---|---|---|
| Tablets | Activity is locked to portrait. Android 16 ignores such locks on large screens for apps targeting it, so the layout must work in both directions anyway | Remove the lock, design landscape layouts |
| Start-up | Splash is configured for 2.2 s | Hide it as soon as the first screen is painted |
| Status bar | Colours and overlay are set with calls that Android 15+ edge-to-edge limits | Draw edge to edge and use safe-area insets; verify on a device |
| Keyboard | `captureInput: true` is known to interfere with some keyboards | Turn it off |
| Backup | `allowBackup="true"` lets app data, including the sign-in session, be backed up | Turn off, keep the token in native secure storage |
| Back button | Goes back in history only; open sheets and dialogs do not close first | Close the top layer first, then navigate, then minimise |
| Graphics | The web design blurs behind many cards (`backdrop-filter`), which is costly in an Android WebView | Use solid surfaces in the app |
| Network | Web fonts load from Google | Bundle the fonts |

Already good and worth keeping: screenshot and screen-recording block (`FLAG_SECURE`), plan purchases hidden in the app, code splitting, offline banner.

## 2. Research: 60fps.design

Source: [60fps.design](https://60fps.design/), a library of recorded interactions from real **iOS** apps. Limits, so we do not over-claim:

- Only titles and page descriptions could be read; **the videos were not watched**.
- No page read states a duration, easing curve or spring value. All numbers below are our own proposals.
- It has no Android, Material or tablet material. Use Material 3 and Apple's Human Interface Guidelines for those.
- No filter exists there for leaderboard, profile, quiz or flashcards, and no skeleton shot was found.

### Patterns to borrow

| Kanthast moment | Reference shots (titles) | What we build |
|---|---|---|
| First launch | Runmo "Splash Animation" and "Intro Value Prop Carousel"; Plasma "Value Props Swipe" | Logo that settles into the header, 3 swipeable cards, class picker |
| Dashboard to lesson | Peaks "Card Scale Morph"; Trackables "Card Morph to Screen"; Shop "Back Navigation Pop" | Lesson thumbnail grows into the player; reverses on back |
| Bottom bar | Airbnb "Tactile Tab Button"; CRED "Bottom Bar" | Press squash, sliding indicator, haptic tick |
| Filters, notes, subject picker | Plasma "Bottom Sheet Open"; Recollect "Sheet to Page" | Draggable sheets that can expand to a page |
| Pull to refresh | Reddit "Mascot Run"; Wise "Pull to Refresh" | Neo or Zippy pulls the content; replaces nothing on tablets with keyboards |
| Streak | Duolingo "150 Day Streak" (egg, number springs in, week tracker, share sheet); Brilliant "Streak Pulse" | Full-screen moment on milestones only: number, week row, share |
| Lesson or quiz finished | Duolingo "Perfect Lesson"; Sudoku "Complete Confetti" | Score count-up, short confetti, next-step button |
| Progress | Duolingo "Battery Fill Up"; BurnBar "Glass Fill Up" | Rings and bars that fill once on entry |
| Flashcards | Swypn "Left Right Card Swipe"; Spark "Correct Card Slide" | Swipe to rate, card follows the finger, undo |
| Points and badges | Duolingo "XP Gained Pop"; CapWords "Streak Confetti" | "+10" rises to the points chip |
| Search | Arc Search "button to input bar"; Pull-down search (Bear) | Search expands from its button with the keyboard |
| Loading | Smallcase and Uber loaders | Skeletons shaped like the content (our own, not from the site) |

## 3. Experience design (proposed)

**Navigation by window width**, not device name, so split-screen and foldables work:

| Width | Navigation | Layout |
|---|---|---|
| Under 600 dp (phones) | Bottom bar: Home, Library, Doubts, Practice, Me | One column |
| 600–1023 dp (small tablets, iPad portrait) | Icon rail (the collapsed sidebar) | Two columns |
| 1024 dp and up (iPad landscape, large tablets) | Sidebar as on the web | List and detail side by side in Library and Doubts; lesson beside notes |

**Motion tokens**: press 90 ms; small changes 180 ms; screen and sheet moves 320 ms with a spring (stiffness 380, damping 34); celebrations up to 1.2 s and always skippable. Animate only position, scale and opacity. Honour the system's reduce-motion setting and the app's own switch.

**Touch**: targets at least 48 dp; haptics on tab change, answer right or wrong, and milestones; every swipe has a button alternative.

**Children**: no dark patterns, no streak guilt, leaderboard stays opt-in with parent approval.

## 4. Performance budget (targets to measure on a mid-range Android phone)

| Measure | Target |
|---|---|
| Cold start to usable screen | under 2 s |
| Tab switch | under 100 ms |
| Scrolling and transitions | no visible dropped frames at 60 Hz |
| First-screen JavaScript | under 200 kB compressed |
| Install size | under 25 MB |

Method: release build, Android Studio profiler and Chrome remote tracing. Lessons keep streaming with HLS; the video library loads only on the player screen.

## 5. Recommended approach

Wrap the **web app in Capacitor** and improve it for touch, rather than rewrite natively. One code base keeps web, Android and iOS in step; the earlier Expo app was removed from this repo. Revisit only if measured performance misses the budget.

### Phases

1. Fix the three blockers; a signed-in release build runs on a real phone.
2. Native shell: edge to edge, splash, back handling, secure session storage, haptics, offline state, bundled fonts.
3. Responsive layouts for phone, rail and sidebar widths.
4. Motion and gestures from section 2, starting with lesson, quiz and streak.
5. Measure against section 4, fix, then store listings (data safety form, children's audience declaration, privacy page).

## 6. What is missing on this machine

| Needed | State |
|---|---|
| JDK 21 (Capacitor 7 and later) | Only JDK 17 found |
| Android SDK | Installed (platforms 34, 36, 37) |
| Android emulator and system image | Not installed; a real phone over USB also works |
| Xcode (any iOS or iPad build) | Not installed, only the command line tools; install from the App Store |
| Signing key, Play Console, Apple Developer account | Not checked |

## 7. Decision needed

Which product gets the app: **School** (the redesigned product, new app ID) or **Professional** (the existing app ID, which any earlier installs would update to)?

## 8. Status of the School app (1 December 2026)

App ID `com.kanthast.school`, in `School/Frontend` (`android/`, `ios/`, `capacitor.config.ts`).

### Build and run

```bash
cd School/Frontend
export JAVA_HOME="$HOME/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home"
export ANDROID_HOME="$HOME/Library/Android/sdk"
npm run app:android          # debug APK in android/app/build/outputs/apk/debug/
```

`npm run build:app` talks to `https://kanthast.in/school/api/v1`. For a server on this computer, build with
`CAPACITOR=true VITE_API_BASE_URL=http://localhost:4011/api/v1 npx vite build`, then `CAP_DEV=1 npx cap sync android`
and `adb reverse tcp:4011 tcp:4011`; that server also needs `http://localhost` in `CORS_ORIGINS`.
Run `npm run build:app` again before any release, so no development setting remains.

Virtual devices: `kanthast_phone` (Pixel 7) and `kanthast_tablet` (Pixel Tablet). Start them with `-gpu host`;
software rendering draws ghost tiles that are not in the app.

### Done and checked on the emulator

Phone and tablet layouts (bottom tabs under 700 px; icon rail or sidebar above), both tablet orientations, sign-in,
Back button (closes keyboard, sheet or menu first, leaves the app from Home), keyboard hiding the tabs, bottom sheets,
pull to refresh, system bars following the theme, navy splash, bundled fonts, no buying inside the app,
backups off, screenshot blocking in release builds only.

| Measure (emulator on the Mac's GPU, debug build) | Result |
|---|---|
| Cold start, `am start -W` | 1.2 to 2.9 s |
| Frames while flinging the dashboard (`gfxinfo`) | 508 frames, 2.4% janky, median 17 ms |
| Memory (PSS) | about 113 MB |
| APK size | 15 MB release (unsigned), 18 MB debug |

These are not phone measurements. Measure again on a mid-range Android phone.

### Not done

| Item | Why it matters |
|---|---|
| Deploy the School server | The live server must accept the app origins and serve `/performance` |
| Video storage CORS (Cloudflare R2) | If the bucket limits origins, add `https://localhost` and `capacitor://localhost`, or lessons will not play. **Playback in the app is untested** |
| Release signing key and Play Console | Needed to publish |
| iOS and iPadOS build | Needs Xcode; the project is generated but has never been built |
| Test on real hardware | Haptics, smoothness, video, keyboards |
| Sign-in token in secure storage | Still in web storage; backups are off |
| Shared-element lesson transition, lesson-complete celebration, flashcard swipe polish | From section 2, not built |
| Professional app | Still broken as described in section 1 |
