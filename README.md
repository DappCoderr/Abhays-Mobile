# The Abhyas — React Native app (iOS + Android)

A cross-platform Expo app ported 1:1 from the web prototype (`project/abhyas-jsx/App.jsx`
in the design artifact). Same screens, same flow, same visual language — rebuilt on React
Native primitives so it runs natively on both platforms.

Student **authentication is live** against `https://theabhyas.com`. Every other screen still
runs on the prototype's placeholder data, behind a service layer that is ready for your next
batch of endpoints.

---

## Run it

```bash
npm install
npx expo start          # scan the QR with Expo Go, or press a / i
```

Node 20+ is recommended. First run downloads the Expo dev client bundle.

### Build installable apps

```bash
npm install -g eas-cli
eas login
eas build --profile preview  --platform android   # APK for internal testing
eas build --profile production --platform all     # store builds
```

`expo-secure-store` and `expo-image-picker` are native modules, so a plain Expo Go client
covers development, but store builds must go through EAS (or `npx expo prebuild` + Xcode /
Android Studio).

### Tests

```bash
npm test
```

54 tests: every screen and overlay mounts, every stateful view (test runner stages, mains
evaluation stages, PYQ list/trends/vault, analytics detail) renders, and the four auth flows
run against a mocked server.

---

## Pointing at your backend

The base URL lives in one place and can be overridden without touching code:

| Where | What |
|---|---|
| `.env` → `EXPO_PUBLIC_API_BASE_URL` | highest priority (copy `.env.example`) |
| `app.json` → `expo.extra.apiBaseUrl` | committed default, currently `https://theabhyas.com` |

Routes are listed once in **`src/api/config.js`**:

```
POST /api/v1/student/auth/send-otp                 unified: new or existing student
POST /api/v1/student/auth/login/verify-otp         verify OTP + log an existing student in
POST /api/v1/student/auth/register/send-otp        OTP to a new student's phone
POST /api/v1/student/auth/register/validate-otp    check the OTP without registering
POST /api/v1/student/auth/register/verify-otp      finish registration (name, exam, medium, plan)
GET  /api/v1/student/auth/me                       student profile
POST /api/v1/student/auth/logout                   logout
```

### Request/response field names

Your document lists the routes but not the payload shapes, so **`src/api/auth.js`** sends the
conventional names and reads responses tolerantly. If your backend differs, change the
`FIELDS` map at the top of that file — nothing else needs touching:

```js
const FIELDS = {
  phone: 'phone',    // e.g. 'mobile' | 'phoneNumber'
  otp:   'otp',      // e.g. 'code'
  name:  'name',     // e.g. 'fullName'
  exam:  'exam',
  medium:'medium',
  plan:  'planId',
};
```

Responses are read through small pickers (`pickToken`, `pickStudent`, `pickIsExisting`) that
already accept the usual envelope shapes: `{token}`, `{data:{token}}`, `{accessToken}`,
`{data:{student}}`, `{data:{isExistingUser}}`, `{data:{isNewUser}}`, and so on.

### How the OTP flow is wired

1. **Phone entered** → `send-otp`. The response tells us whether the number already has an
   account (`isExistingUser` / `isNewUser` / `registered` / `userExists` / `flow`).
2. **OTP entered**
   - existing student → `login/verify-otp` → token → straight into the app.
   - new student → `register/validate-otp` → the profile-setup screen.
   - response didn't say which → login is tried first, and the register leg is the fallback.
3. **Profile setup submitted** → `register/verify-otp` with name, exam, medium and the plan.
   If that returns no token, the app logs in with the same code and carries on.

The JWT goes into the device keychain/keystore (`expo-secure-store`) and is attached as
`Authorization: Bearer …` on every later call. A `401` anywhere clears the session and
returns to the login screen.

---

## What still runs on placeholder data

Everything in `src/data/mock.js`, carried over verbatim from the prototype so the app looks
and behaves identically today:

| Screen | Needs endpoints for |
|---|---|
| Home | exam countdown, streak, daily plan, PYQ stats, CA peek |
| Prelims → PYQ | question bank + year/subject/topic filters, trends, error notes |
| Prelims → Tests | test list, questions, submission, report, leaderboard |
| Create Test | subject/topic catalogue, test generation |
| Mains | mains PYQs, answer upload + OCR, evaluation, model answers |
| Current Affairs | daily articles, save/bookmark, monthly compilation |
| Analytics | subject-wise accuracy, PYQ progress, trends, insights |
| Planner | plan generation |
| Ask AI | chat completions |
| PRO | plans and checkout |

To wire any of them: add the route to `ENDPOINTS` in `src/api/config.js`, add a call module
next to `src/api/auth.js`, and swap the `import … from '../data/mock'` in that screen for your
fetch. No layout changes needed — the screens only consume plain arrays and objects.

---

## Project layout

```
App.js                      providers + shell
index.js                    Expo entry
app.json / eas.json         app config, permissions, build profiles
src/
  api/
    config.js               base URL + every route in one place
    client.js               fetch wrapper: JSON, bearer auth, timeout, typed errors
    auth.js                 the 7 student auth calls + field map + response pickers
    storage.js              keychain/keystore wrapper (AsyncStorage on web)
  context/
    AuthContext.js          session, OTP state machine, token persistence
    AppContext.js           app state machine — same keys as the web prototype
  theme/index.js            colours, radii, shadows, accuracy→colour helpers
  components/               Icon (71 icons as SVG), ui.js primitives, TabBar, AskAiOrb,
                            Dropdown, QuestionCard
  screens/                  Splash, Login, Setup, Home, Prelims, MainsHub, MainsEval,
                            News, Analytics, Planner, Profile, Pyq, Tests, CreateTest
  overlays/                 Test runner, Question runner, Mains evaluation, News reader,
                            PRO, Ask AI
  data/mock.js              all placeholder content
  assets/                   logo + icon
```

### Why no react-navigation

The web prototype drives everything from one state machine (`screen`, `tab`, `mainsView`,
plus a flag per overlay). `src/context/AppContext.js` keeps exactly those keys, so navigation
behaves identically — including the way the bottom tab highlights Prelims while you are deep
inside the PYQ or Tests screens. Adding react-navigation later is a drop-in replacement for
`src/navigation/AppShell.js` alone.

### Fonts

The web build uses Plus Jakarta Sans and Mukta. The app currently uses the system face. To
match exactly, add the `.ttf` files to `src/assets/fonts/`, load them with `expo-font` in
`App.js`, and set `fontFamily` in `src/theme/index.js`.

---

## Security note

The document that carried the API list also contained the development Postgres host, user and
password. Those are **not** in this project and must never ship inside a mobile app — anything
bundled into an APK/IPA is readable by anyone who downloads it. The app only ever talks to
your HTTPS API. Treat those credentials as exposed and rotate them.
