# The Abhyas Mobile App — Design System & UI Documentation (`design.md`)

> **Status:** Living document reflecting the **actual implemented UI** in `/Users/hardiksharma/Downloads/abhyas-mobile`.  
> **Rule:** Update this file whenever a screen or shared component is added, modified, or retired. Do **not** document unbuilt or planned designs as completed.

---

## 1. Design System (`src/theme/index.js`)

### 1.1 Color Palette

#### Brand & Accent
| Token | HEX | Usage |
|---|---|---|
| `colors.accent` | `#FB7124` | Primary CTAs, active tabs, selected chips, progress highlights |
| `colors.accentDark` | `#E8590C` | Pressed/gradient end, accent text on light tints, warning labels |
| `colors.accentSoft` | `#FFF6EF` | Selected soft chips, subtle highlighted rows, active inputs |
| `colors.accentTint` | `#FFF0E6` | Tag backgrounds, icon tiles, pill badges |
| `colors.accentBrown` | `#B25a1a` | Splash tagline & warm brand copy |

#### Neutrals & Surfaces
| Token | HEX | Usage |
|---|---|---|
| `colors.ink` | `#1F2430` | Primary headings, titles, active dark chips/buttons |
| `colors.body` | `#3a3f4b` | Body copy, option text, section feedback |
| `colors.grey` | `#6B7280` | Secondary subtitles |
| `colors.muted` | `#8a8f99` | Kickers, meta labels, helper copy |
| `colors.mutedLight` | `#9aa0aa` | Input placeholders, disabled hints |
| `colors.faint` | `#B0A99D` | Subtle close icons, disabled CTA ink |
| `colors.tabInactive` | `#98A2B3` | Inactive bottom tab icons and labels |
| `colors.white` | `#ffffff` | Card fills, headers, overlays, bottom sheets |
| `colors.canvas` | `#F6F4F1` | Shared screen & overlay canvas background |
| `colors.page` | `#e9e6e1` | Outer neutral page backdrop |
| `colors.surface` | `#FAF7F3` | Input prefixes (e.g., `+91`), secondary surfaces |
| `colors.cream` | `#F3EFEA` | Segmented tracks, pill backgrounds, neutral icon tiles |
| `colors.line` | `#F0ECE6` | Card borders, header/footer dividers |
| `colors.border` | `#E7E2DC` | Default input/chip borders, grabbers |
| `colors.borderSoft` | `#EDE7E0` | Back button borders, soft dividers |
| `colors.borderWarm` | `#DED8D0` | Ghost/outline button borders |
| `colors.borderDeep` | `#E3DDD5` | Unselected `Chip` border |
| `colors.track` | `#EEE9E3` | Progress bar tracks, unselected option borders |

#### Semantic & Category Colors
| Domain | Foreground | Background | Secondary |
|---|---|---|---|
| **Success / Met / Easy** | `colors.green` `#2F9E44` | `colors.greenBg` `#E7F6EC` | `colors.greenBright` `#38B764`, `colors.greenBg2` `#EAF7EE` |
| **Error / Not Met / Hard** | `colors.red` `#E03131` | `colors.redBg` `#FDECEC` | `colors.redSoft` `#F06868`, `colors.redBg2` `#FDE7E7` |
| **Info / Introduction / Sectional** | `colors.blue` `#3B5BDB` | `colors.blueBg` `#EAF0FF` | — |
| **Mains / PYQ / Highlight** | `colors.purple` `#7048E8` | `colors.purpleBg` `#F0EAFB` | — |
| **Teal / Misc** | `colors.teal` `#0C8599` | `colors.tealBg` `#E3F5F8` | — |
| **Review / Crown / Amber** | `colors.amber` `#F5A623` | `colors.amberBg` `#FFF7E6` | — |
| **Medium / Partial** | `colors.orangeDeep` `#E67700` | `colors.orangeBg` `#FFF3E0` | `colors.yellowBg` `#FEF5DE` |

#### Splash Gradient
- `colors.splashTop`: `#FFF3E6` · `colors.splashMid`: `#FFE9D3` · `colors.splashBottom`: `#FFDDBE`

---

### 1.2 Typography & Font Scale (`font`)
System sans-serif (`font.regular: undefined`) on iOS/Android; code blocks use `Platform.select({ ios: 'Menlo', android: 'monospace' })`.

| Token | Size (sp) | Typical Usage |
|---|---|---|
| `font.size.xs` | `11` | Tab labels, pill tags, stat labels, uppercase kickers |
| `font.size.sm` | `12.5` | Subtitles, metadata, helper notes |
| `font.size.base` | `13.5` | Secondary body copy, compact buttons, chip labels |
| `font.size.md` | `15` | Primary body copy, option text, ghost buttons |
| `font.size.lg` | `17` | Primary button labels, card titles |
| `font.size.xl` | `21` | Overlay/screen headers, brand wordmark |
| `font.size.h1` | `26` | Onboarding headings (`LoginScreen`, `SetupScreen`) |
| `font.size.h2` | `34` | Splash hero wordmark (`The Abhyas`) |

---

### 1.3 Spacing, Radii & Elevation

- **Spacing (`spacing`)**: `xs: 4` · `sm: 8` · `md: 12` · `lg: 16` · `xl: 20` · `xxl: 26`  
  Standard screen horizontal padding: `18` (`24` on Onboarding forms).
- **Border Radius (`radius`)**: `sm: 8` · `md: 11` · `lg: 14` · `xl: 16` · `xxl: 22` · `pill: 30` · `round: 999`
- **Shadows & Elevation (`shadow`)**:
  - `shadow.card`: `#14141e`, opacity `0.10`, radius `12`, offset `(0, 6)`, `elevation: 2`
  - `shadow.button`: `colors.accent`, opacity `0.45`, radius `12`, offset `(0, 8)`, `elevation: 5`
  - `shadow.raised`: `#000`, opacity `0.18`, radius `8`, offset `(0, 3)`, `elevation: 3`
  - `shadow.sheet`: `#000`, opacity `0.25`, radius `24`, offset `(0, -8)`, `elevation: 16`

---

### 1.4 Semantic Helper Functions (`src/theme/index.js`)
- `barFor(p)` / `colFor(p)` / `barGradientFor(p)` / `tagFor(p)`: Accuracy thresholds — `>= 80%` green (`Strong`), `>= 65%` accent/orange (`Fair`), `< 65%` red (`Needs work`).
- `diffTone(d)`: Case-insensitive difficulty badge colors (`easy` → green, `medium`/`moderate` → orange, else → red).
- `statBox(accent)`: Outlined rounded card helper with `borderColor: lighten(accent, 0.35)`.
- `statPalette`: `[colors.blue, colors.green, colors.accentDark]`.

---

### 1.5 Iconography (`src/components/Icon.js`)
Vector icons rendered via `react-native-svg` on a `24×24` viewBox (default `size = 20`, `strokeWidth = 2`, `fill = 'none'`).  
Includes navigation (`home`, `book`, `edit`, `newsShort`, `barChart`, `arrowLeft`, `chevronLeft`, `chevronRight`, `chevronUp`, `chevronDown`, `close`), feedback (`check`, `checkBold`, `checkCircle`, `circleCheck`, `xCircle`, `alertCircle`, `alertTriangle`, `info`), and feature icons (`camera`, `image`, `upload`, `download`, `send`, `play`, `crown`, `trophy`, `globe`, `translate`, `listCheck`, `sliders`, `search`, `filter`, `calendar`, `clock`, `user`, `logout`, `plus`).

---

## 2. Reusable Components

| Component | Source | Variants / Key Props | Dimensions & Behavior |
|---|---|---|---|
| `T` | `src/components/ui.js` | `style`, `children` | Default `colors.ink`, `fontSize: 15` |
| `Card` | `src/components/ui.js` | `onPress`, `accessibilityRole` | White fill, `radius.xxl`, `1px` `colors.line` border, `shadow.card`, press scale `0.975`, defaults to `accessibilityRole="button"` when pressable |
| `Btn` | `src/components/ui.js` | `label`, `icon`, `iconRight`, `loading`, `disabled`, `height = 56` | Pill (`minHeight: height`, `borderRadius: height / 2`), `colors.accent` fill, `shadow.button`, disabled uses `colors.border` / `colors.faint`, `accessibilityRole="button"` + `accessibilityState` |
| `GhostBtn` | `src/components/ui.js` | `label`, `icon`, `height = 48`, `disabled` | Pill outline (`minHeight: height`, `1.6px` `colors.borderWarm`), white fill, `accessibilityRole="button"` + `accessibilityState` |
| `Chip` | `src/components/ui.js` | `label`, `selected`, `small`, `accent = colors.accent` | Outlined pill with `hitSlop={4}`, `accessibilityState={{ selected }}`; filled with `accent` when selected |
| `SoftChip` | `src/components/ui.js` | `label`, `selected` | Rounded `radius.lg` with `hitSlop={4}`, `accessibilityState={{ selected }}`, `#FFF6EF` fill + `colors.accent` border when selected |
| `Tag` | `src/components/ui.js` | `label`, `bg`, `fg`, `numberOfLines` | Compact badge (`paddingVertical: 3`, `paddingHorizontal: 10`, `borderRadius: 12`); returns `null` if empty |
| `Segmented` | `src/components/ui.js` | `items`, `value`, `onChange`, `height = 38` | `colors.cream` track (`minHeight: height + 8`), `accessibilityRole="tablist"` / `"tab"`, raised white active pill |
| `CheckBox` | `src/components/ui.js` | `checked`, `onPress`, `size = 24` | `hitSlop={10}`, `accessibilityRole="checkbox"`, `accessibilityState={{ checked }}` |
| `Sheet` | `src/components/ui.js` | `visible`, `onClose`, `maxHeight = '85%'` | Transparent slide `Modal` with sibling backdrop (taps on sheet body do not dismiss), grabber bar, safe-area bottom padding |
| `Overlay` | `src/components/ui.js` | `visible`, `onRequestClose`, `backgroundColor` | Full-screen `Modal` (`animationType="slide"`, `statusBarTranslucent`) |
| `Header` | `src/components/ui.js` | `title`, `subtitle`, `onBack`, `right`, `tint` | Standard row header with `38×38` back button (`hitSlop={10}`, `accessibilityLabel="Go back"`) and truncated title |
| `StatBox` | `src/components/ui.js` | `value`, `label`, `boxStyle` | Centered vertical stat tile |
| `Bar` / `Ring` | `src/components/ui.js` | `pct`, `color`, `track`, `size`, `stroke` | Horizontal gradient progress bar & SVG circular progress ring |
| `ErrorNote` / `GateErrorBanner` | `src/components/ui.js` | `error`/`message`, `errorCode`, `onRetry`, `onUpgrade` | Inline red error box (`accessibilityRole="alert"`); `GateErrorBanner` adds Upgrade CTA on 403 subscription/quota gate codes |
| `TabBar` | `src/components/TabBar.js` | 5 tabs (`Home`, `Prelims`, `Mains`, `News`, `Analytics`) | `numberOfLines={1}`, `accessibilityRole="tab"`, `accessibilityState={{ selected }}`, safe-area bottom inset |
| `AskAiOrb` | `src/components/AskAiOrb.js` | `bottom = 16` | Floating `66×66` medallion with spinning ring (`Animated.loop` stopped on unmount) |
| `Dropdown` | `src/components/Dropdown.js` | `label`, `open`, `onToggle`, `items`, `onSelect` | Transparent `Modal` picker with sibling backdrop + `ScrollView` (`maxHeight: 300`) to avoid Android `elevation` clipping |
| `LanguageToggleButton` | `src/components/LanguageToggleButton.js` | Connected to `useLanguage()` | Responsive `minWidth: 80` / `minHeight: 34` (`hitSlop={8}`) `EN / हिं` pill toggle using `colors.*` tokens, `onLayout` slide distance, `accessibilityRole="button"`, and `accessibilityState={{ checked: isHindi }}` |
| `Translate` / `useTranslate` | `src/components/Translate.js` | `children` | Sync lookup (`hardcodedTranslations` + LRU cache) + batched `/ai/translate` fallback |
| `QuestionCard` | `src/components/QuestionCard.js` | `q`, `options`, `correct`, `selected`, `explain`, `onSelect`, `onSimilar` | Safe `options` array guard, fallback letters past `D`, conditional `EXPLANATION` |
| `NewsArticleBody` | `src/components/NewsArticleBody.js` | `article` | Ordered web-parity sections: *Why in News, Key Facts, Detailed Insights, Conclusion, Exam Relevance, Concepts* |
| `StructuredResponseRenderer` / `MCQCard` | `src/components/AiStructuredBlocks.js` | `rawText`, `parsedBlocks`, `isBuffering`, `isError` | Memoized (`React.memo`), horizontal-scrolling Markdown tables & code blocks (`Platform.select` monospace), interactive MCQs resetting on payload change with `accessibilityState` |
| `ErrorBoundary` | `src/components/ErrorBoundary.js` | `children`, `onReset` | Root fallback UI preventing blank crash screens (`console.error` gated behind `__DEV__`) |

### 2.1 shadcn-Style Reusables (`src/components/reusables/`)
Pure-JS React Native components matching the shadcn/ui API and visual polish (crisp 1px `colors.border` outlines, high-contrast semantic badges, elevated buttons, and `TextStyleContext` inheritance), backed directly by `src/theme/index.js` tokens and `StyleSheet` for 100% compatibility with Expo 58 / React Native 0.89 *(removed NativeWind v4 `jsxImportSource` / `withNativeWind` after `react-native-css-interop@0.2.7` virtual CSS modules conflicted with Metro `0.88.2` and broke styling across all screens)*.

| Component | Source | Variants / Exports |
|---|---|---|
| `Text` / `TextStyleContext` | `reusables/text.js` | Inherits variant text styles from parent `Button`/`Badge`/`Card` |
| `Button` | `reusables/button.js` | `variant`: `default`, `destructive`, `outline`, `secondary`, `ghost`, `link` · `size`: `default`, `sm`, `lg`, `icon` |
| `Badge` | `reusables/badge.js` | `variant`: `default`, `secondary`, `destructive`, `outline`, `brand`, `success`, `warning`, `info` |
| `Card` suite | `reusables/card.js` | `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter` |
| `Alert` suite | `reusables/alert.js` | `Alert` (`default`, `destructive`, `warning`, `success`), `AlertTitle`, `AlertDescription` |
| `Input` | `reusables/input.js` | Crisp bordered `TextInput` with disabled styling |
| `Separator` | `reusables/separator.js` | `horizontal` / `vertical` 1px `colors.border` divider |
| `Avatar` / `AvatarFallback` | `reusables/avatar.js` | Rounded `border` brand-tinted avatar container |
| `Skeleton` | `reusables/skeleton.js` | Neutral rounded loading placeholder |

*(Barrel export: `src/components/reusables/index.js`.)*

---

## 3. Screen-by-Screen Documentation (Implemented)

### Navigation Shell (`src/navigation/AppShell.js`)
- State-driven root shell: `Splash` → `booting` spinner → `Login` / `Setup` (unauthenticated) → Signed-in `TabBar` + active tab/sub-screen + `AskAiOrb` + 6 overlays.
- Android `BackHandler` dismisses open sheets/dropdowns first, steps back `PYQ` list → filters, exits sub-screens (`pyq`, `tests`, `createtest`, `mainsView: 'eval'`) to hubs, and returns secondary tabs to `Home`.
- Signed-in `topInsetBg` matches active header surface (`#FFFFFF` on sub-screens/Analytics/Planner, `#F6F4F1` otherwise).

### Onboarding Screens
1. **Splash (`src/screens/SplashScreen.js`)**
   - Warm orange gradient (`splashTop` → `splashMid` → `splashBottom`), `42×42` icon + `The Abhyas` brand row, `210×210` `#FFD9A6` halo + `150×150` white logo card with spinning `128×128` orange ring + book/check floating badges.
   - `34px` title + `Read · Write · Test · Improve`, dynamic testimonial card (`rgba(255,255,255,0.72)`), animated `130×5` progress bar (`18% → 100%` over `2.6s`), tap-anywhere skip. Loops properly stopped on unmount.
2. **Login (`src/screens/LoginScreen.js`)**
   - Gradient hero (`216 + insets.top`), overlapping rounded-top white sheet (`borderTopLeftRadius/Right: 24`), `KeyboardAvoidingView` enabled on Android (`behavior="height"`).
   - Phone step (fixed `+91` prefix + `.slice(-10)` paste-safe 10-digit input with `accessibilityLabel`) → OTP step (6 visual boxes over hidden `caretHidden` `sms-otp` input, `30s` resend timer disabled while `busy`, `hitSlop={10}` `Change` & `Resend OTP` controls, `ErrorNote`).
3. **Profile Setup (`src/screens/SetupScreen.js`)**
   - Safe-area top bar (`insets.top`) with back button (`hitSlop={8}`) + progress track, `insets.bottom` ScrollView padding, Name input (`autoCapitalize="words"`, `returnKeyType="done"`), public courses chips (with loading, `courseError`, and Retry button), Medium segmented toggle (`हिंदी` / `English`, accessible tabs; localizes course chip names), `Let's begin` CTA passing `language` and persisting course/language before completing registration.

### Main Tab Screens
4. **Home (`src/screens/HomeScreen.js`)**
   - Header (menu icon, localized course switcher trigger opening a top-left anchored `Modal` with sibling backdrop, `Separator` dividers, and scrollable course list matching `Abhyas_Screens_Board.html`, language toggle, announcements bell, PRO button — all with `hitSlop={6}` & accessibility labels), `colors.canvas` background.
   - Reusables `Alert variant="destructive"` + `Button` Retry banners for `dashQ`, `goalsQ`, `announcementsQ`, and `switchError`; Reusables `Skeleton` loading states for stat tiles and today's plan; clean non-shrinking stat numbers; `numberOfLines` truncation for narrow Android viewports; orange gradient hero (`PRACTICE OVERVIEW`), 3 outlined `statBox` tiles, `Today's target` & `Study streak` cards, `Today's plan` checklist with `Separator` dividers and empty-state row card (isolated `state.homePlanChecks`), weak-subject recommendation card with Reusables `Badge` (`PYQ PRACTICE` / `NEEDS WORK`, deep-linking to `CreateTestScreen`), tactile quick tools row (`colors.border` + press scale), News peek with empty-state `Card`, and scrollable Announcements `Sheet`.
5. **Prelims Hub (`src/screens/PrelimsScreen.js`)**
   - Two flexible equal-height tiles (`PYQs` orange tint + compact wrapping `Badge variant="brand"` `SOLVED`, `Daily Practice Test` blue tint + compact `Badge variant="info"` `MOCKS`) + full-width row card (`Create Your Own Test` green tint + `Badge variant="success"` `CUSTOM`) on `colors.canvas`.
6. **Mains Hub (`src/screens/MainsHubScreen.js`)**
   - Two flexible equal-height tiles (`Mains PYQs` purple tint + compact `GS 1–4` `Badge` with loading-safe year/GS subtitle from `/pyq/unified/filters`, `Answer Evaluation` orange tint + compact `AI` `Badge`) + `COMING SOON` (`Badge variant="success"`) card on `colors.canvas`, plus Reusables `Alert variant="destructive"` + Retry for `filtersQ.error`.
7. **Mains Answer Evaluation Landing (`src/screens/MainsEvalScreen.js`)**
   - Back breadcrumb (`hitSlop={10}`), hero showcase card (`Animated.loop` stopped on unmount), `Evaluate answer` primary CTA (resets all transient draft/error fields before opening `MainsEvalOverlay`), `View sample answer` ghost button (`SampleSheet`), and 2 quick cards (`My evaluations` with error-safe fallback subtitle, `Mains PYQ`).
8. **News & Current Affairs (`src/screens/NewsScreen.js`)**
   - Date picker modal (`newsCalOpen`) using chunked 7-column `flex: 1` rows (zero subpixel wrap), `hitSlop` on nav/bookmark/share actions, `flex: 1` truncated source meta, `flexShrink: 0` `Practice Now` CTA, optimistic bookmark rollback on error, `GateErrorBanner` surfacing `toggleMut.error` / `caQ.error`, Today's MCQs generator CTA, and HTTPS-validated PDF opening.
9. **Analytics (`src/screens/AnalyticsScreen.js`)**
   - White top header with accessible `Overall` / `PYQs` tabs (`hitSlop={8}`), top-right anchored `Modal` date-range picker (`1 Month`, `3 Months`, `6 Months`, `1 Year`) matching `Abhyas_Screens_Board.html`, Reusables `Alert variant="destructive"` + Retry for API errors, `Skeleton` loading states, `112px` accuracy `Ring` card with wrapped totals, explicit 2×2 `flex: 1` stat rows (never collapses on `320dp` Android), flex-bounded trend bar charts, empty-state cards, `pyqProgQ.loading` & empty state in `PyqView`, subject-wise progress cards opening `SubjectDetail` (`colors.canvas`) with Reusables `Badge` status tag (`Strong` / `Fair` / `Needs work`), explicit 2×2 detail stat rows, course-scoped `All topics` dropdown, `topicQ`/`subjectTopicsQ` `Alert` + Retry, truncated topic header row, and Reusables `Button` `Practice {subject}` redirect to `CreateTestScreen`.
10. **Study Planner (`src/screens/PlannerScreen.js`)**
    - Isolated `state.plannerForm` state. Form view (exam inputs, course-scoped subjects with `subjectsQ.error` retry, hours, days, visible `Cancel` button when editing an active plan) → Schedule view (`activeQ.loading` / `activeQ.error` retry, safe `planTitle` fallback, summary metrics, day selector pills, task cards with `item.id`-guarded completion).
11. **Profile (`src/screens/ProfileScreen.js`)**
    - Reusables `Avatar` + `AvatarFallback` initial, truncated name with `Badge` (`PRO`/`FREE`), phone, accessible refresh button (`hitSlop={10}`), `Separator` dividers, actionable `Active Course` (opens Home course picker) and `Subscription Plan` (opens `ProOverlay`) rows + `LanguageToggleButton`, quota breakdown with `subQ.error` retry, Reusables `Button` `Upgrade to PRO`, and localized confirmed Reusables `Button variant="outline"` `Log out` with `ActivityIndicator` while `busy`.

### Full-Screen Sub-Screens
12. **PYQ Screen (`src/screens/PyqScreen.js`)**
    - `colors.canvas` background; supports `pyqMode: 'pre'` (`Practice`, `Trends`, `Vault`) and `pyqMode: 'mains'` (`GS Paper 1..4` ordered list with MCQ exclusion and `Model answer` / `Evaluate`).
    - `Practice`: cascading `YEAR` / `SUBJECT` / `TOPIC` filters, `suggestionsQ.error` banner, paginated `QuestionList` (resets `page` on filter/course change, rolls back `listAns` on error, centered `s.pageText`).
    - `Trends`: `Modal`-backed `Dropdown` controls, `filtersQ`/`subjectsQ` errors surfaced, neutral track Difficulty bar when total is `0`, flexible `rowName` / `minWidth: 38` `rowVal`.
    - `Vault`: Error Notes with `page` pagination (Prev/Next, reset on course switch) and real loaded progress bar.
13. **Daily Practice Tests (`src/screens/TestsScreen.js`)**
    - `colors.canvas` background, stats row (`adjustsFontSizeToFit`, surfaces `statsQ.error`), search input, filter pills, accessible sort cycle (`hitSlop={10}`), `GateErrorBanner`, and accessible card actions.
14. **Create Your Own Test (`src/screens/CreateTestScreen.js`)**
    - `KeyboardAvoidingView` on Android, `colors.canvas`, `<Translate>` section/sheet labels, `topicsQ.error` retry inside topic sheet, responsive 3-column `questionCounts` fitting `320–360dp`, `flex: 1` `sheetLabel`, and `Generate test` CTA.

### Full-Screen Overlays (`src/overlays/`)
1. **`TestOverlay.js`**: `GuideSheet` + single consolidated `<Overlay>` (`colors.canvas` on non-running stages) switching `running`, `summary`, `report`, `leaderboard` with stage-aware `onRequestClose`. Wall-clock timer, `useEffect` timeout handling, disabled `Translate` icon when `!tq.qHi`, `hitSlop={8}` tool buttons, flexible `Summary` `footerGhost` (`minWidth: 112`), `flex: 1` `Podium` fitting `320dp`, `Skipped` vs `Incorrect` review badges, and loading/error/retry states.
2. **`QuestionRunnerOverlay.js`**: Single-question / 5-similar / Today's News MCQ runner with bookmark toggle (reset per `student?.id`), error banner, `'saved to Error Notes'` gated on submit success, and `similarLoading` guard.
3. **`MainsEvalOverlay.js`**: Single `<Overlay>` (`colors.canvas`) switching `setup`, `extract`, `evaluating`, `report`, `model`, `myeval` + Android `KeyboardAvoidingView` on `Setup`/`Extract` + stopped `Evaluating` spinner loop + in-tree `UploadSheet` (MIME allowlist, `10 MB` cap, sanitized filenames) + root `SampleSheet`. Evaluation report matches web `EvaluationDetails.jsx`.
4. **`NewsReaderOverlay.js`**: Full article reader (`colors.canvas`) rendering `NewsArticleBody`, wrapped `metaRow`, capped `heroTag`, `Retry` button on error view, positive-integer ID coercion, optimistic bookmark rollback, and `hitSlop={8}` accessible header actions.
5. **`ProOverlay.js`**: Dark hero paywall (`#242835` → `#1A1D26`), `KeyboardAvoidingView` on Android, active PRO status banner when `hasActiveSubscription`, horizontal scrolling plan cards when `> 2` plans (equal row when `<= 2`), `paddingRight: 24` preventing tick overlap, dimmed disabled coupon/CTA buttons, coupon reset on edit/close/account switch, and free/existing activation flow *(paid gateway checkout handoff pending product choice)*.
6. **`AskAiOverlay.js`**: Single `<Overlay>` (`colors.canvas`) with in-overlay preset `Sheet` & lightbox, Android `KeyboardAvoidingView` + `multiline` `maxLength={2000}` composer, deduplicated error banner (still displays subscription/quota gate errors with Upgrade CTA), `~60ms` throttled streaming flushes, HTTPS-only image URL filtering, accessible header/send buttons, and `Animated.loop` stopped when closed.

---

## 4. Living Maintenance Rules
- **Colors/Tokens**: Prefer `colors.*`, `radius.*`, `spacing.*`, and `shadow.*` from `src/theme/index.js` over raw literals in new code.
- **Touch Targets**: Keep interactive elements ≥ `44×44dp` (or add `hitSlop`).
- **Modals & Pickers on Android**: Avoid nested native `<Modal>`s; use in-overlay views or sibling-backdrop `<Modal transparent>` pickers so Android `elevation` never occludes menus.
- **Documentation Sync**: Any PR modifying screen layout, tokens, or shared component props must update the corresponding section above in the same change.
