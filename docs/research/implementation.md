# Implementation brief: immersive rebuild

Researched 2026-11-22 for this exact stack: Expo SDK 58.0.26, React Native 0.88.1, React 19.3, TypeScript 6, Reanimated 4.7.1, Worklets 0.13.0, Gesture Handler 3.3.0, expo-router 58.0.32, React Compiler on, iOS 26 Simulator. Back to the [project index](../main.md).

**How to read the marks**

| Mark | Meaning |
|---|---|
| `[nm]` | Verified in `node_modules` of this project (type definitions or native source) |
| `[tarball]` | Verified in the published npm package of the exact version, unpacked and read, **not installed here** |
| `[docs: URL]` | Verified on that documentation page |
| `[not verified]` | Not confirmed by any of the above. Treat as a hypothesis to test |

Nothing here was run on a device. Every "works" below means "the API exists with this signature", not "observed working".

**Rebuild rule.** `ios/` is generated and git-ignored. After adding a package with native code or a config plugin: `npx expo prebuild --platform ios --clean`, then `npx expo run:ios --device "iPhone 17 Pro"`. Whether `expo run:ios` alone regenerates an existing `ios/` folder is `[not verified]`, so prebuild explicitly.

Sections are in letter order. Priority for the next build round: G, H, I, C, E, F, K, L.

---

## A. Drawn graphics with Skia

**Recommendation: use.** Already installed and in use; this section is short on purpose.

- Installed: `@shopify/react-native-skia` 2.14.0, which is the version `npx expo install` picks for SDK 58 `[nm: expo/bundledNativeModules.json]`. No config plugin (the package ships no `app.plugin.js`) and no postinstall script; the Skia binaries arrive as the npm dependency `react-native-skia-apple-ios` and are copied at `pod install` `[nm]`. A native rebuild is all it needs.
- Reanimated: every Skia prop accepts `T | { value: T }`, so a shared or derived value is passed straight in, with no `createAnimatedComponent` or `useAnimatedProps` `[nm: renderer/processors/Animations]`.
- Verified signatures `[nm]`:
  - `Skia.PathBuilder.Make()` with `moveTo`, `lineTo`, `cubicTo`, `addArc(oval, startDeg, sweepDeg)`, `addCircle`, `addRRect`, `build(): SkPath`
  - `<Path path start end style="stroke" strokeWidth strokeCap="round" />` where `start` and `end` are 0 to 1
  - `usePathValue(cb: (builder: SkPathBuilder) => void, init?, transform?): SharedValue<SkPath>`
  - `<SweepGradient c colors positions? start? end? />`, `<LinearGradient start end colors />`, `<RadialGradient c r colors />`
  - `<BlurMask blur style respectCTM />` (soft glow on one shape), `<Blur blur mode />` (image filter on a group), `<BackdropBlur />`
  - `Skia.RuntimeEffect.Make(sksl): SkRuntimeEffect | null`, `<Shader source uniforms />`, uniforms are `number | Vector | Float32Array | arrays`
  - `useClock(): SharedValue<number>` (milliseconds since first frame, written **every frame**)
  - `useFont(require('…ttf'), size): SkFont | null` (null while loading), `font.measureText(text): SkRect`, `<Text font text x y />`
  - `<Canvas opaque? colorSpace? highBitDepth? onSize? ref />`, `useCanvasRef()`, `ref.current.makeImageSnapshotAsync(): Promise<SkImage>`

```tsx
const src = Skia.RuntimeEffect.Make(`uniform float t; uniform vec2 res;
half4 main(vec2 p){ vec2 uv=p/res; float v=0.5+0.5*sin(uv.x*3.0+t)*cos(uv.y*2.0-t*0.7);
  return half4(mix(vec3(0.05,0.06,0.09), vec3(0.17,0.31,0.94), v*0.35), 1.0); }`)!;
function Backdrop({ w, h, active }: { w: number; h: number; active: boolean }) {
  const t = useSharedValue(0);
  const frame = useFrameCallback((f) => { t.set((f.timeSinceFirstFrame / 1000) * 0.15); }, false);
  useEffect(() => { frame.setActive(active); }, [active, frame]);   // off when blurred / Reduce Motion
  const uniforms = useDerivedValue(() => ({ t: t.get(), res: [w, h] }));
  return <Canvas style={{ width: w, height: h }} opaque><Fill><Shader source={src} uniforms={uniforms} /></Fill></Canvas>;
}
```

**Pitfalls**
- **Battery.** A time uniform redraws the whole canvas every frame (up to 120 per second on ProMotion; `CADisableMinimumFrameDurationOnPhone` is already set in the generated Info.plist `[nm]`). Prefer `useFrameCallback(cb, false)` plus `setActive` over `useClock`, which cannot be paused `[nm]`. Stop it when the screen is not focused, when Reduce Motion is on, and during a live run (the screen is on for an hour). Real cost on battery is `[not verified]`; measure on the phone.
- Archivo: load each cut once with `useFont` at the size needed; `useFont` returns `null` on the first renders, so guard. Tabular digits come from the font file, there is no font-feature prop on `<Text>` `[not verified]`; right-align by `measureText` when digits must not jitter.
- Build paths outside render (module scope or `useMemo`), not per frame. Animate `start`/`end`, transforms and uniforms rather than rebuilding paths.
- Do not put many small canvases in a list; one canvas per card at most. Keep blurred layers small or static: a large animated `Blur` is the most expensive thing Skia offers.
- `Skia.Path.Make().addArc(…)` is the old mutable style; paths are immutable in this version and built with `PathBuilder` (confirmed in the app).

---

## B. Native glass (expo-glass-effect)

**Recommendation: use**, for floating controls only (buttons, pills, the run HUD). Installed (58.0.5); no rebuild.

- `import { GlassView, GlassContainer, isLiquidGlassAvailable, isGlassEffectAPIAvailable } from 'expo-glass-effect'` `[nm]`
- `GlassView` props `[nm]`: `glassEffectStyle?: 'regular' | 'clear' | 'none' | { style, animate?, animationDuration? }` (default `'regular'`), `tintColor?`, `isInteractive?` (default false), `colorScheme?: 'auto' | 'light' | 'dark'`, plus all `View` props.
- `GlassContainer` props `[nm]`: `spacing?: number`, the distance at which neighbouring glass shapes start to merge.
- Availability `[nm]`: `isLiquidGlassAvailable()` is true when the components exist (still true with Reduce Transparency on); `isGlassEffectAPIAvailable()` guards against iOS 26 betas without the API. On unsupported systems the component falls back to a plain `View` `[nm: README]`.

```tsx
const glass = isLiquidGlassAvailable() && isGlassEffectAPIAvailable();
export function GlassButton({ onPress, children }: Props) {
  if (!glass) return <Pressable onPress={onPress} style={[s.pill, { backgroundColor: c.surface }]}>{children}</Pressable>;
  return (
    <GlassView isInteractive glassEffectStyle="regular" style={s.pill}>
      <Pressable onPress={onPress} style={s.hit}>{children}</Pressable>
    </GlassView>
  );
}
```

**Pitfalls** (from the Expo native-UI skill guide unless marked)
- No `overflow: 'hidden'` on a `GlassView` or its ancestors: glass clips itself with `borderRadius`; outside clipping cuts the rim highlight and the press bulge.
- Never animate `opacity` on a glass view or an ancestor. Animate the content, or switch `glassEffectStyle` with `{ style, animate: true }` `[nm]`.
- Do not nest glass in glass; group siblings in one `GlassContainer`.
- `isInteractive` only on real controls. It became changeable after mount in SDK 55 `[nm: CHANGELOG]`.
- Reduce Transparency: check `AccessibilityInfo.isReduceTransparencyEnabled()` and use a solid surface.
- Glass needs something to refract. Over the flat cobalt live screen it will read as a slightly lighter pill; it earns its place over the map, photos and the shader backdrop.
- Fallback for iOS before 26: `expo-blur` is installed (`BlurView tint="systemMaterial"`), but this app targets one phone on iOS 26, so a solid surface is enough.

---

## C. expo-router 58: tabs, zoom, sheets, locked modals

**Recommendation: use** native tabs with a bottom accessory, zoom transition for cards, form sheets for short tasks. No install, no rebuild.

**Tabs** `[nm: expo-router/build/native-tabs/types.d.ts]`
- Import from `expo-router/native-tabs`. `expo-router/unstable-native-tabs` is marked `@deprecated` in this version (the app already uses the right one). The Expo skill guide on disk still shows the unstable path; node_modules wins.
- Five tabs are fine on iOS.
- **Prominent centre tab:** `<NativeTabs.Trigger prominent>` exists but is `@platform ios 27+` ("shows the tab on its own surface … stays visible when the tab bar minimizes", layout trigger only, one tab). On iOS 26 it should do nothing `[not verified]`.
- **Separate accessory (works on iOS 26):** `<NativeTabs.BottomAccessory>` renders above the tab bar and moves inline when the bar minimizes; `NativeTabs.BottomAccessory.usePlacement(): 'regular' | 'inline'`. Two copies render at once, so keep its state outside the component. This is the right home for "Next: Sunday long run · Start" and, during a run, time and distance.
- **Action tab alternative:** a `disabled` trigger still emits `tabPress` with `data.isPrevented === true` and does not navigate. Listen with `screenListeners={{ tabPress }}` and open the run flow. How a disabled tab is drawn (it may look dimmed) is `[not verified]`.
- `minimizeBehavior?: 'automatic' | 'never' | 'onScrollDown' | 'onScrollUp'` (iOS 26+).
- Badge: `<NativeTabs.Trigger.Badge hidden? selectedBackgroundColor?>3</NativeTabs.Trigger.Badge>`; children is a string. **Sources disagree:** the skill guide says an empty `<Badge />` draws a dot; the type comment says "if not provided, the badge will not be displayed".
- Also available: `hidden`, `disableHiddenAnimation`, `tintColor`, `iconColor`, `labelStyle`. `backgroundColor`, `blurEffect`, `shadowColor` have no effect on iOS 26 (the system draws the bar), so the current `backgroundColor={c.background}` can go.

**Zoom transition** `[nm: link/zoom/*.d.ts, link/elements.d.ts]` `[docs: https://docs.expo.dev/router/advanced/zoom-transition/]`
- `Link.AppleZoom` (source, one child, prop `alignmentRect?`), `Link.Trigger withAppleZoom` (shorthand), `Link.AppleZoomTarget` (destination element), `usePreventZoomTransitionDismissal(options?: { unstable_dismissalBoundsRect? })` from `expo-router`.
- iOS 18+, labelled **alpha**. Needs `<Link asChild>`; examples only use `Link`, `router.push` is not covered.
- Stack navigator only, pushed as a card. `session/[id]` and `recipe/[id]` are `presentation: 'modal'` today and must become plain stack screens. `usePreventZoomTransitionDismissal` has no effect on modal presentations.
- Known issues in the docs: avoid screens with a visible header (this app already uses `headerShown: false`); opening or closing can lag about a second on rapid gestures (react-native-screens, expo/expo#42797).
- Dismiss gestures (pinch, swipe down at top, edge swipe) are not discoverable: add a close button.
- Skill guide advice: good for cards and thumbnails, poor for thin full-width rows. Zoom the session block and the recipe photo, not list rows.

**Form sheets** `[nm: react-navigation/native-stack/types.d.ts]`
- `presentation: 'formSheet'`, `sheetAllowedDetents: number[] | 'fitToContents'` (ascending fractions), `sheetInitialDetentIndex: number | 'last'`, `sheetGrabberVisible`, `sheetCornerRadius`, `sheetLargestUndimmedDetentIndex: number | 'none' | 'last'` (content behind stays touchable, good over the map), `sheetExpandsWhenScrolledToEdge`, `unstable_sheetFooter`.
- For a glass sheet on iOS 26 set `contentStyle: { backgroundColor: 'transparent' }` (skill guide). `fitToContents` needs content with a real height, not `flex: 1`.

**Non-dismissable full-screen modal** `[nm]`
- `presentation: 'fullScreenModal'` plus `gestureEnabled: false` (already on `live`). To also block programmatic back: `usePreventRemove(preventRemove: boolean, callback?: ({ data, repeat }) => void)` from `expo-router`. Whether `gestureEnabled: false` blocks the pull-down on a `formSheet` is `[not verified]`.

```tsx
// (tabs)/_layout.tsx
<NativeTabs tintColor={c.signal} minimizeBehavior="onScrollDown">
  <NativeTabs.BottomAccessory><NextRunBar /></NativeTabs.BottomAccessory>
  <NativeTabs.Trigger name="index">…</NativeTabs.Trigger>
</NativeTabs>
// a card on the Plan tab
<Link href={`/session/${s.id}`} asChild>
  <Link.Trigger><Pressable><Link.AppleZoom><SessionBlock s={s} /></Link.AppleZoom></Pressable></Link.Trigger>
</Link>
// session/[id].tsx
<Link.AppleZoomTarget><SessionHero s={s} /></Link.AppleZoomTarget>
// live.tsx
usePreventRemove(running, () => Alert.alert(t('holdToFinish')));
```

**Pitfalls:** tabs must be static (changing them remounts the navigator); the tab bar height cannot be measured; keep a `ThemeProvider` around the stack (already there). Whether a zoom from a card inside `(tabs)` to a screen in the root stack behaves well is `[not verified]`; test this first, because it decides the structure.

---

## D. Reanimated 4.7 with the React Compiler

**Recommendation: use.** Installed; short section (patterns already confirmed in the app).

- Shared values: `sv.get()`, `sv.set(v | (prev) => next)` `[nm: commonTypes.d.ts]`. Never read or write during render.
- Threads: `scheduleOnRN(fn, ...args)`, `scheduleOnUI(fn, ...args)`, `runOnUISync` come from **`react-native-worklets`** `[nm]`. `runOnJS`, `runOnUI` still export from both packages but are `@deprecated` in `react-native-reanimated` `[nm]`. Note the call shape changed: `scheduleOnRN(fn, a, b)`, not `runOnJS(fn)(a, b)`.
- Entering, exiting, layout: `entering`/`exiting` builders (`FadeInDown`, `ZoomIn`, `Keyframe`, …), `layout={LinearTransition}`, `itemLayoutAnimation` on `Animated.FlatList`, `LayoutAnimationConfig` `[nm]`. Create builders at module scope or in `useMemo`. Never `entering` on rows of a virtualized list.
- Scroll: `useAnimatedRef()` + `useScrollOffset(ref)` (confirmed), or `useAnimatedScrollHandler((e) => { y.set(e.contentOffset.y); })` `[nm]`. The old name `useScrollViewOffset` still exports as a `@deprecated` alias of `useScrollOffset` `[nm]`.
- CSS-style, yes `[nm: css/types]`: `transitionProperty`, `transitionDuration`, `transitionTimingFunction`, `transitionDelay`, `transitionBehavior`, `transition`; `animationName` (keyframes object or `css.keyframes({...})`), `animationDuration`, `animationIterationCount`, `animationDirection`, `animationFillMode`, `animationPlayState`. Easing helpers `cubicBezier`, `linear`, `steps`. The skill guide says raw `'cubic-bezier(…)'` strings were rejected in 4.1 and 4.5; use `cubicBezier(…)`.
- Shared element transitions: `sharedTransitionTag` and `SharedTransitionBoundary` exist, but the static flag `ENABLE_SHARED_ELEMENT_TRANSITIONS` is **false** by default `[nm: src/featureFlags/staticFlags.json]`. It can be turned on through `"reanimated": { "staticFeatureFlags": { … } }` in package.json followed by a pod install `[nm: scripts/reanimated_utils.rb]`. **Skip it**; use `Link.AppleZoom` (section C).
- Reduce Motion: `useReducedMotion(): boolean` returns the setting **as it was at app start** and does not re-render on change `[nm]`. Per-animation `reduceMotion: ReduceMotion.System`; app-wide `<ReducedMotionConfig mode={…} />` `[nm]`.

```tsx
// Rolling digits: state-driven, no shared value, no per-frame JS. One column per digit.
const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
function Digit({ d, h }: { d: number; h: number }) {
  return (
    <View style={{ height: h, overflow: 'hidden' }}>
      <Animated.View style={{ transform: [{ translateY: -d * h }], transitionProperty: 'transform',
        transitionDuration: '450ms', transitionTimingFunction: cubicBezier(0.23, 1, 0.32, 1) }}>
        {DIGITS.map((ch) => <Figure key={ch} style={{ height: h, lineHeight: h }}>{ch}</Figure>)}
      </Animated.View>
    </View>
  );
}
export const Ticker = ({ text, h }: { text: string; h: number }) => (
  <View style={{ flexDirection: 'row', direction: 'ltr' }}>
    {[...text].map((ch, i) => /\d/.test(ch) ? <Digit key={text.length - i} d={+ch} h={h} /> : <Figure key={`s${i}`}>{ch}</Figure>)}
  </View>
);
```

**Pitfalls:** key digits from the right (as above) so columns keep their identity when the number grows. Tabular digits are required or columns shift. For Reduce Motion set the duration to `'0ms'`. A native alternative is `@expo/ui/swift-ui` `Text` with `contentTransition('numericText')` `[nm]`, but using Archivo there is `[not verified]`. Collapsing header: fixed-height container, translate and fade the content with `interpolate(…, Extrapolation.CLAMP)`; never animate `height`.

---

## E. Gesture Handler 3.3: drag a session between day slots

**Recommendation: use** the hook API. Installed; no rebuild.

- 3.3.0 is **hook-based**: `usePanGesture`, `useLongPressGesture`, `useTapGesture`, …, and composition with `useSimultaneousGestures`, `useExclusiveGestures`, `useCompetingGestures` `[nm: lib/typescript/v3]`. The `Gesture.Pan()` builder still exports but is `@deprecated` `[nm]`. **Sources disagree:** the Expo animation skill says "Expo installs v2"; this project has 3.3.0.
- `usePanGesture(config?: PanGestureConfig): PanGesture` `[nm]`. Config: `activeOffsetX/Y`, `failOffsetX/Y`, `minDistance`, `minPointers`, `maxPointers`, **`activateAfterLongPress?: number`** (milliseconds), plus common `enabled`, `hitSlop`, `runOnJS`, `manualActivation`.
- Callbacks `[nm: v3/types/ConfigTypes.d.ts]`: `onBegin`, `onActivate`, `onUpdate`, `onDeactivate`, `onFinalize`, `onTouchesDown/Move/Up/Cancel`. Events are flat: `e.translationX`, `e.velocityX`, `e.absoluteX`, `e.changeX`; end events add `e.canceled: boolean` (v2's `success` inverted).
- `useLongPressGesture({ minDuration?: number /* 500 */, maxDistance?: number /* 10 */ })` `[nm]`.
- `<GestureDetector gesture={pan}>` `[nm]`. The worklets Babel plugin auto-workletizes callbacks passed to these hooks (`gestureHandlerObjectHooks` lists `usePanGesture`, `useLongPressGesture`, …) `[nm: react-native-worklets/plugin/index.js]`. No `useMemo` around the gesture.

```tsx
const x = useSharedValue(day * SLOT_W), startX = useSharedValue(0), lifted = useSharedValue(false);
const pan = usePanGesture({
  activateAfterLongPress: 250,                       // hold to lift: vertical scrolling still wins before that
  onActivate: () => { startX.set(x.get()); lifted.set(true);
    scheduleOnRN(Haptics.impactAsync, Haptics.ImpactFeedbackStyle.Medium); },
  onUpdate: (e) => { x.set(Math.min(6 * SLOT_W, Math.max(0, startX.get() + e.translationX))); },
  onDeactivate: (e) => {
    const slot = Math.min(6, Math.max(0, Math.round((x.get() + e.velocityX * 0.1) / SLOT_W)));
    x.set(withSpring(slot * SLOT_W, { duration: 400, dampingRatio: 0.8, velocity: e.velocityX }));
    lifted.set(false);
    if (!e.canceled) scheduleOnRN(onDrop, sessionId, slot);   // JS validates; on refusal set x back
  },
});
useAnimatedReaction(() => Math.round(x.get() / SLOT_W), (now, prev) => {
  if (lifted.get() && prev !== null && now !== prev) scheduleOnRN(Haptics.selectionAsync);  // one tick per slot crossed
});
```

**Pitfalls**
- Haptics from a worklet always go through `scheduleOnRN`, and only at slot crossings and at the drop, never in `onUpdate`.
- Measure `SLOT_W` with `onLayout` (container width / 7), not from a constant. In Hebrew the week runs right to left: either pin the strip to `direction: 'ltr'` or mirror the index (`6 - slot`).
- The plan engine decides whether a move is allowed. On refusal, spring back and fire `notificationAsync(Warning)`; highlight legal slots while lifted so refusal is rare.
- Scale the lifted row with a transform and raise `zIndex`; do not animate layout properties.
- Keep the existing non-drag way to move a session: drag is invisible to VoiceOver.
- If the detector sits inside a scroll view and the hold still fights scrolling, add `failOffsetY: [-12, 12]` `[nm]`; the right values need a device.

---

## F. expo-maps 58 on iOS (AppleMaps.View)

**Recommendation: use**, with the limits below. Installed (58.0.11); no rebuild. Needs iOS 17+; a few features need iOS 18+ `[docs: https://docs.expo.dev/versions/v58.0.0/sdk/maps/]`.

- **Camera** `[nm]`: `CameraPosition = { coordinates?, zoom? }` and nothing else. **Pitch and heading cannot be set from JavaScript**; `onCameraMove` reports them (`tilt`, `bearing`) but there is no setter.
- **Animated move:** `ref.current.setCameraPosition({ coordinates, zoom })` runs inside SwiftUI `withAnimation` `[nm: ios/AppleMapsViewiOS18.swift]`. Duration is not configurable on iOS, and the promise resolves when the move is scheduled, not when it ends. Changing the `cameraPosition` **prop** jumps without animation `[nm]`.
- **Follow the runner:** `ref.current.setCameraPosition()` with no argument sets `MapCameraPosition.userLocation(fallback:)` `[nm]`, so MapKit follows the blue dot natively with no per-second JS. The zoom it chooses is `[not verified]`.
- **3D:** `properties.elevation: AppleMaps.MapStyleElevation.REALISTIC` gives terrain and buildings; `uiSettings.togglePitchEnabled` shows Apple's 2D/3D button. A scripted fly-over is not possible with this API.
- **Dark map:** `colorScheme={AppleMaps.MapColorScheme.DARK}` `[nm]`. `properties.emphasis: 'MUTED'` calms the map further, but its enum is not exported from the package root, so pass the string with a cast `[nm]`. `pointsOfInterest: { including: [] }` hides all POIs.
- **User location:** `properties.isMyLocationEnabled: true` draws `UserAnnotation()` `[nm]`. Permission must already be granted (the app asks through expo-location).
- **Markers** `[nm]`: `{ id, coordinates, title, tintColor, systemImage }` (SF Symbol) or `monogram`. **Annotations** add `text`, `textColor`, `backgroundColor`, `icon` (an image ref from `useImage` of expo-image, drawn at a fixed 50×50) and `anchor`.
- **iOS 18+ only** `[nm]` `[docs]`: `onMarkerClick`, `onAnnotationClick`, `onPolylineClick`, `onPolygonClick`, `onCircleClick`, `selectMarker`, `selectAnnotation`.
- **Live polyline without flicker** `[nm: ios/MapRecords.swift]`: a polyline without an `id` gets a **new random UUID on every prop update**, so SwiftUI removes and re-adds it each second. Always pass a stable `id`. Then keep each update small: freeze finished chunks and only grow a short tail.

```tsx
const map = useRef<AppleMaps.MapView>(null);
const lines = [...frozen.map((coords, i) => ({ id: `chunk-${i}`, coordinates: coords, color: '#FFFFFF', width: 5 })),
               { id: 'tail', coordinates: tail, color: '#FFFFFF', width: 5 }];   // tail starts at the last frozen point
<AppleMaps.View ref={map} style={{ flex: 1 }}
  colorScheme={AppleMaps.MapColorScheme.DARK}
  cameraPosition={initialCamera}                       // set once; follow with the ref afterwards
  properties={{ isMyLocationEnabled: true, elevation: AppleMaps.MapStyleElevation.REALISTIC,
                pointsOfInterest: { including: [] } }}
  uiSettings={{ compassEnabled: false, scaleBarEnabled: false, myLocationButtonEnabled: false, togglePitchEnabled: false }}
  polylines={lines}
  markers={[{ id: 'start', coordinates: startPoint, systemImage: 'flag.fill', tintColor: '#FFFFFF' }]} />
// after mount, and again after the user pans away and taps "recenter":
map.current?.setCameraPosition();
```

**Pitfalls**
- Whether a stable id fully removes the flicker is `[not verified]`; the identity churn is the verified cause, the visual result needs a look.
- Every update sends the full coordinate arrays over the bridge. Chunks of about 200 points and a tail under 200 keep that small; update from recorder state about once a second, not per GPS fix.
- No gradient or pace-coloured line: one colour per polyline. Pace colouring means one polyline per pace band, or drawing the route in Skia on the summary instead.
- The map is a SwiftUI host view. Put overlays (glass HUD) as siblings above it, not children. Keep the wrapper `direction: 'ltr'` as today.
- On the summary screen keep the current fit-to-route zoom maths; there is no fit-to-coordinates call `[nm]`.

---

## G. Live Activity and Dynamic Island

**Recommendation: use `expo-widgets`, as the next native rebuild (together with H), after one plain install on the phone has succeeded.** It is first-party and versioned with the SDK (`~58.0.29` in `expo/bundledNativeModules.json` `[nm]`). It adds a second Xcode target that must be signed, so a signing problem there blocks every device build; that is the reason to stage it, not doubt about the library.

- Maturity: the SDK 58 docs page carries no alpha or beta label `[docs: https://docs.expo.dev/versions/v58.0.0/sdk/widgets/]`. Not available in Expo Go; needs a development build (this app is one).
- Alternatives seen on npm, APIs not read: `expo-live-activity` 0.4.2 (software-mansion-labs, last publish 2026-06) and `voltra` 2.7.0 (Callstack). No reason to prefer them over the first-party package.

**Install:** `npx expo install expo-widgets` → native rebuild **with prebuild** (new target). `@expo/ui` 58.0.29 is already installed and is the exact version expo-widgets depends on `[tarball]`.

**Config plugin** `[tarball: plugin/build/withWidgets.d.ts]`: `bundleIdentifier?` (default `<app id>.ExpoWidgetsTarget` `[docs]`), `groupIdentifier?` (default `group.<app id>`), `enablePushNotifications?`, `frequentUpdates?`, `widgets?`. What it does `[tarball]`:
- adds a widget extension target (deployment target `ios.deploymentTarget ?? '16.4'`), signed with `ios.appleTeamId` from app.json
- sets `NSSupportsLiveActivities = true` and `NSSupportsLiveActivitiesFrequentUpdates = frequentUpdates` in the app's Info.plist
- adds the App Group entitlement to both targets
- adds `aps-environment` **only** when `enablePushNotifications` is true
- a Live Activity needs **no** entry in `widgets[]` `[docs]`

**Free Apple ID versus paid** `[docs: https://developer.apple.com/help/account/reference/supported-capabilities-ios/]` (the table's "Apple Developer" column is the free account):
- App Groups: supported on a free account. Push Notifications: **not** supported. So keep `enablePushNotifications: false`; all updates come from the app itself, which is all a run needs.
- Live Activities need no capability, only the Info.plist key `[docs: https://developer.apple.com/documentation/activitykit/displaying-live-data-with-live-activities]`.
- The extension is a second App ID. Free-account limits (builds expire after 7 days, a small number of new App IDs per week) are `[not verified]` here.
- **Simulator:** `[not verified]` for expo-widgets. Apple forum posts report Live Activities rendering in the Simulator; the Dynamic Island needs a simulated iPhone that has one (iPhone 17 Pro does).

**API** `[tarball: build/Widgets.d.ts]`
- `createLiveActivity<T>(name: string, component: LiveActivityComponent<T>): LiveActivityFactory<T>`
- `factory.start(props: T, url?: string, staleDate?: Date): LiveActivity<T>` · `factory.getInstances(): LiveActivity<T>[]`
- `activity.update(props: T, staleDate?: Date): Promise<void>` · `activity.end(dismissalPolicy?: 'default' | 'immediate' | after(date), props?: T, contentDate?: Date): Promise<void>` · `activity.getId()`
- Layout keys: `banner` (required, Lock Screen), `bannerSmall`, `compactLeading`, `compactTrailing`, `minimal`, `expandedLeading`, `expandedCenter`, `expandedTrailing`, `expandedBottom`
- Inside the layout only `@expo/ui/swift-ui` components and `@expo/ui/swift-ui/modifiers` `[docs]`. `Text` takes `date` + `dateStyle: 'timer' | 'relative' | …`, `timerInterval`, `pauseTime` `[nm: @expo/ui]`, so **elapsed time ticks on its own with no updates from the app**.

```tsx
// src/live-activity/run-activity.tsx
import { Image, Text, VStack } from '@expo/ui/swift-ui';
import { createLiveActivity } from 'expo-widgets';
export type RunProps = { startedAt: number; km: string; pace: string; pausedAt?: number };
const RunActivity = (p: RunProps) => {
  'widget';                                            // isolated runtime: no hooks, no imports, no outer constants
  return {
    banner: <VStack><Text date={new Date(p.startedAt)} dateStyle="timer" /><Text>{`${p.km} km  ${p.pace} /km`}</Text></VStack>,
    compactLeading: <Image systemName="figure.run" />,
    compactTrailing: <Text>{p.km}</Text>,
    minimal: <Image systemName="figure.run" />,
  };
};
export default createLiveActivity<RunProps>('RunActivity', RunActivity);
// tracker.ts — start in the foreground at the Start tap, update from the location callback, end on finish
activity = RunActivity.start(props, 'trainer://live');   await activity.update(props);   await activity.end('immediate');
```

**Updating from JavaScript in the background**
- Apple: "You can update or end a Live Activity from your app while it runs in the background" and "your app needs to be in the foreground to start a Live Activity" `[docs: Apple, same page]`.
- This app already runs JS in the background: the `trainer-run-location` TaskManager task calls `onLocation` for each fix `[nm: src/services/tracker.ts]`. Call `activity.update()` from there, throttled: only when the shown distance (0.01 km) or pace changes, and at most every 3 to 5 seconds. Whether iOS rate-limits local (non-push) updates is `[not verified]`.
- Start it in `startRun` (user tap, foreground). End it in the finish path **and** at app launch if no run is active, using `RunActivity.getInstances()` to find orphans after a crash.
- Limits `[docs: Apple]`: 8 hours maximum, then the system ends it; props are capped at 4 KB in total; an ended activity can stay on the Lock Screen up to 4 hours unless ended with `'immediate'`.

**Pitfalls**
- Widget code restrictions `[docs]`: no hooks, state, context, async, imports or module-scope values inside the `'widget'` function. Pass ready-made strings (already localized, already formatted) as props. Whether `new Date()` and template strings behave inside that runtime as written above is `[not verified]`.
- Pause: send `pausedAt` and render `pauseTime={new Date(p.pausedAt)}` so the timer stops; resuming needs a shifted `startedAt` (moving time), which the recorder already tracks.
- Hebrew: SwiftUI lays out right to left by itself; pin figure rows left to right inside the layout if needed `[not verified]`.
- Colours: the cobalt background uses the `activityBackgroundTint` modifier `[nm: @expo/ui modifiers list]`.

---

## H. Apple Health

**Recommendation: use `@kingstinct/react-native-healthkit`, in the same rebuild as G.** Saving a run to Health is cheap once installed. Reading heart rate only pays off if an Apple Watch or chest strap already writes to Health; the iPhone alone records none.

- Version found: 16.2.0 (published 2026-10-12), peer deps `react >=19`, `react-native >=0.79`, `react-native-nitro-modules >=0.35` (current 0.37.2) `[npm registry]`. Built on Nitro Modules, which require the New Architecture (RN 0.88 has no other). Not in Expo's bundled list, so `npx expo install` installs the latest; **running on RN 0.88 is `[not verified]`** (the peer range allows it).
- The older `react-native-health` (1.19.0, last publish 2024-10) is not recommended.

**Install:** `npx expo install @kingstinct/react-native-healthkit react-native-nitro-modules` → native rebuild with prebuild. Not in Expo Go.

**Config plugin** `[tarball: app.plugin.ts, @react-native-healthkit/core plugin]`: `["@kingstinct/react-native-healthkit", { NSHealthShareUsageDescription, NSHealthUpdateUsageDescription, background }]`.
- Adds entitlement `com.apple.developer.healthkit = true`.
- Adds `com.apple.developer.healthkit.background-delivery` **unless `background: false`**. This app does not need background delivery; turn it off to keep the entitlement set minimal.
- **Free Apple ID:** HealthKit is in the free-account column of Apple's capability table `[docs: https://developer.apple.com/help/account/reference/supported-capabilities-ios/]`. Whether the background-delivery entitlement is accepted on a free account is `[not verified]`, one more reason for `background: false`.

**Calls** `[tarball: lib/typescript]`
- `isHealthDataAvailable(): boolean`
- `requestAuthorization({ toShare?: readonly SampleTypeIdentifierWriteable[], toRead?: readonly ObjectTypeIdentifier[] }): Promise<boolean>`
- `saveWorkoutSample(workoutActivityType, quantities: readonly QuantitySampleForSaving[], startDate: Date, endDate: Date, totals?: { distance?: number /* metres */, energyBurned?: number /* kcal */ }, metadata?): Promise<WorkoutProxy>`
- `QuantitySampleForSaving = { quantityType, quantity, unit, startDate, endDate, metadata? }`
- `workout.saveWorkoutRoute(locations: readonly LocationForSaving[]): Promise<boolean>` with `LocationForSaving = { latitude, longitude, altitude, course, speed, horizontalAccuracy, verticalAccuracy, date }` (all required)
- `queryQuantitySamples(identifier, { limit, ascending?, unit?, filter?: { date?: { startDate?, endDate? } } })`; `limit: 0` means all
- `WorkoutActivityType.running` (= 37); identifiers `'HKWorkoutTypeIdentifier'`, `'HKWorkoutRouteTypeIdentifier'`

```ts
import { isHealthDataAvailable, requestAuthorization, saveWorkoutSample, queryQuantitySamples, WorkoutActivityType } from '@kingstinct/react-native-healthkit';
const DIST = 'HKQuantityTypeIdentifierDistanceWalkingRunning', KCAL = 'HKQuantityTypeIdentifierActiveEnergyBurned', HR = 'HKQuantityTypeIdentifierHeartRate';
export async function saveRunToHealth(run: RunRecord) {
  if (!isHealthDataAvailable()) return;
  await requestAuthorization({ toShare: ['HKWorkoutTypeIdentifier', 'HKWorkoutRouteTypeIdentifier', DIST, KCAL], toRead: [HR] });
  const start = new Date(run.startedAt), end = new Date(run.endedAt);
  const w = await saveWorkoutSample(WorkoutActivityType.running, [
    { quantityType: DIST, quantity: run.distanceM, unit: 'm', startDate: start, endDate: end },
    { quantityType: KCAL, quantity: run.kcal, unit: 'kcal', startDate: start, endDate: end },
  ], start, end, { distance: run.distanceM, energyBurned: run.kcal }, { HKIndoorWorkout: false });
  await w.saveWorkoutRoute(run.points.map((p) => ({ latitude: p.lat, longitude: p.lon, altitude: p.alt ?? 0, course: p.course ?? -1,
    speed: p.speed ?? -1, horizontalAccuracy: p.acc, verticalAccuracy: p.vacc ?? -1, date: new Date(p.t) })));
  return queryQuantitySamples(HR, { limit: 0, ascending: true, unit: 'count/min', filter: { date: { startDate: start, endDate: end } } });
}
```

**Pitfalls**
- The README warns: querying or saving a type before authorization was requested **crashes the app**. Always await `requestAuthorization` first, and ask at the moment the owner turns on "Save to Health", not at launch.
- HealthKit never tells an app whether *read* access was granted; an empty heart-rate result can mean "denied" or "no data".
- **Duration** is `endDate − startDate`; there is no separate duration argument `[tarball]`. Paused time is therefore included unless pause/resume events are written, which this call does not expose. Decide whether Health shows elapsed or moving time; the simple answer is elapsed.
- **Energy**: the app has no measured calories. An estimate from weight × distance must be labelled as an estimate in the app, and it needs the weight the owner may have chosen not to share with the coach (a separate consent from Health).
- The route needs altitude, speed and course per point; the recorder's `RunPoint` keeps only `t, lat, lon, acc` today `[nm: src/services/tracker.ts]`, so store the extra fields from `loc.coords` or send the neutral values shown.
- Health permission strings need Hebrew entries in `locales/ios.he.json`, and [compliance.md](../compliance.md) needs a Health section (data written, data read, nothing leaves the phone).
- Simulator: the Health app exists there, so saving can be tried; `[not verified]`.

---

## I. Spoken cues over music and with the screen locked

**Recommendation: use `expo-audio` to own the audio session, keep `expo-speech` for the voice.** Both installed (expo-audio 58.0.12). This is the fix for the open question in [run-tracking.md](../run-tracking.md): expo-speech sets no session of its own.

**What the code does** `[nm]`
- `setAudioModeAsync(mode: Partial<AudioMode>): Promise<void>` and `setIsAudioActiveAsync(active: boolean): Promise<void>` from `expo-audio`.
- `AudioMode` options: `playsInSilentMode: boolean`, `interruptionMode: 'mixWithOthers' | 'duckOthers' | 'doNotMix' | 'doNotMixPersistent'`, `shouldPlayInBackground: boolean`, `allowsRecording`, `shouldRouteThroughEarpiece`, `allowsBackgroundRecording`.
- Native mapping `[nm: expo-audio/ios/AudioModule.swift]`: `playsInSilentMode: true` → category `.playback` (audible with the ring switch off); `'duckOthers'` → option `.duckOthers` (music keeps playing, quieter); `'mixWithOthers'` → `.mixWithOthers`; `playsInSilentMode: false` → `.ambient`/`.soloAmbient`, which is silent on mute.
- Deactivating with `setIsAudioActiveAsync(false)` passes `.notifyOthersOnDeactivation` for every mode except `doNotMixPersistent`, which is what lets the music return to full volume.
- `expo-speech`: `Speech.speak(text, { language, rate, volume, voice, onDone, onStopped, onError, useApplicationAudioSession? })`. The module only touches `AVSpeechSynthesizer.usesApplicationAudioSession` when that option is passed `[nm: expo-speech/ios/SpeechModule.swift]`; otherwise speech plays through **the app's session**, the one expo-audio just configured.

```ts
import { setAudioModeAsync, setIsAudioActiveAsync } from 'expo-audio';
let speaking = 0;
export const prepareCueAudio = () =>                       // once, in startRun
  setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers', shouldPlayInBackground: true });
export async function speakCue(text: string, language: string) {
  speaking += 1;
  await setIsAudioActiveAsync(true).catch(() => {});       // music ducks here
  const done = () => { speaking -= 1; if (speaking === 0) setIsAudioActiveAsync(false).catch(() => {}); };  // music returns
  Speech.speak(text, { language, rate: 1.0, onDone: done, onStopped: done, onError: done });
}
```

**App config:** `UIBackgroundModes` already contains `audio` and `location` `[nm: app.json]`. The `expo-audio` plugin is in app.json as a bare string, which also writes an `NSMicrophoneUsageDescription` `[nm: plugin/build/withAudio.js]`; this app never records, so change the entry to `["expo-audio", { "microphonePermission": false }]`.

**Pitfalls**
- Always pass all three options. The TypeScript docs say `playsInSilentMode` defaults to true, the native record defaults it to false `[nm]`.
- Do **not** use `doNotMix`: it stops the owner's music, and iOS refuses to activate a non-mixable session from the background `[not verified: Apple behaviour, error "cannotInterruptOthers"]`. A cue during a locked-screen run is exactly that case, so the session must be mixable (`duckOthers` or `mixWithOthers`).
- `setIsAudioActiveAsync(false)` also pauses every expo-audio player `[nm]`. Fine while the app has none; revisit if a chime sound is added.
- `shouldPlayInBackground: true` stops expo-audio from pausing on background `[nm]`. It does not keep the app alive; background location does.
- Fallback if speech still fails when locked: `Speech.speak(text, { useApplicationAudioSession: false })`, where "the system creates a separate audio session to automatically manage speech, interruptions, and mixing and ducking" `[nm: type comment]`. Whether that path speaks from the background is `[not verified]`.
- Haptics fired from the background task may not play with the screen locked `[not verified]`; the spoken cue must carry the information alone.
- **Device test that settles it:** music playing in another app, ring switch on silent, screen locked, phone in a pocket, cross 1 km. Expect: music dips, the cue is heard, music returns. Repeat with Bluetooth headphones.

---

## J. Charts

**Recommendation: hand-roll in Skia.** No chart library is confirmed compatible with this stack.

- `victory-native` 43.1.0 peer-depends on the **unscoped** `react-native-skia >=2.15.5 <3` `[npm registry]`, a different package name and a newer version than the `@shopify/react-native-skia` 2.14.0 that SDK 58 pins. Installing it would put two Skia builds in one app. **Skip.**
- `victory-native` 42.0.1 peers `@shopify/react-native-skia >=2.6.0 <3`, `react-native-reanimated >=3.19.1`, `react-native-gesture-handler >=2.0.0` `[npm registry]`. The ranges fit, but it was written for the Gesture Handler builder API that 3.3 deprecates; **not confirmed** with Reanimated 4.7, Gesture Handler 3.3 or the React Compiler.
- `@expo/ui/swift-ui` `Chart` (Swift Charts) exists `[nm]`: types `line | point | bar | area | pie | rectangle`, `animate`, `referenceLines`. No gradient fill and no touch selection in its props, so it cannot do the scrubber.
- What the three charts need is already verified in section A: a line path, the same path closed to the baseline with a `LinearGradient` fill, `start`/`end` or a clip for the draw-in, rounded rects for bars, and a pan gesture (section E) writing one shared value for the scrubber.

```tsx
const line = useMemo(() => { const b = Skia.PathBuilder.Make(); pts.forEach((p, i) => (i ? b.lineTo(p.x, p.y) : b.moveTo(p.x, p.y))); return b.build(); }, [pts]);
const area = useMemo(() => Skia.PathBuilder.Make().addPath(line).lineTo(W, H).lineTo(0, H).close().build(), [line]);
const scrubX = useSharedValue(-1), draw = useSharedValue(0);              // draw.set(withTiming(1, { duration: 900 })) on mount
const scrub = usePanGesture({ minDistance: 0, onUpdate: (e) => { scrubX.set(Math.max(0, Math.min(W, e.x))); }, onFinalize: () => { scrubX.set(-1); } });
const p1 = useDerivedValue(() => vec(scrubX.get(), 0)), p2 = useDerivedValue(() => vec(scrubX.get(), H));
<GestureDetector gesture={scrub}><Canvas style={{ width: W, height: H }}>
  <Path path={area}><LinearGradient start={vec(0, 0)} end={vec(0, H)} colors={['#2B50F066', '#2B50F000']} /></Path>
  <Path path={line} style="stroke" strokeWidth={3} strokeJoin="round" strokeCap="round" color="#2B50F0" end={draw} />
  <Line p1={p1} p2={p2} color="#FFFFFF" strokeWidth={1} />
</Canvas></GestureDetector>
```

**Pitfalls:** pace is "lower is faster", so invert the y axis and say so in the label. Smooth the series first (a 15-second rolling average, as the recorder already does) and cap at about 200 points. The scrubbed value label is a normal RN `Figure` positioned from the shared value; find the nearest sample with `useAnimatedReaction` and send it to JS only when the index changes. Charts stay left to right in Hebrew. Bars animate with a `scaleY` transform from the baseline, staggered 30 to 50 ms.

---

## K. Share a run as an image

**Recommendation: use Skia offscreen rendering plus `expo-sharing`.** All installed. The card is drawn from data, so it looks the same whatever is on screen and never contains map tiles (no attribution question).

- `drawAsImage(element: ReactElement, size: { width, height }): Promise<SkImage | null>` from `@shopify/react-native-skia` `[nm: renderer/Offscreen.d.ts]`; the element is Skia nodes (`<Group>`, `<Path>`, `<Text>` …), not a `<Canvas>`.
- `image.encodeToBytes(fmt?: ImageFormat, quality?: number): Uint8Array`, `encodeToBase64(…)`, `ImageFormat.PNG | JPEG | WEBP` `[nm]`.
- `new File(Paths.cache, 'run.png')`, `file.write(content: string | Uint8Array | ArrayBuffer, options?): Promise<void>`, `file.uri` from `expo-file-system` `[nm]`.
- `Sharing.isAvailableAsync(): Promise<boolean>`, `Sharing.shareAsync(url: string, options?: { mimeType?, UTI?, dialogTitle?, anchor? }): Promise<void>` `[nm]`.
- Alternative for a card built from normal views: `captureRef(viewRef, { format: 'png', quality: 1, result: 'tmpfile', width?, height? }): Promise<string>` from `react-native-view-shot` 6.1.1 `[nm]`. Whether it captures the SwiftUI map view is `[not verified]`; assume not.

```tsx
import { drawAsImage, ImageFormat } from '@shopify/react-native-skia';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
export async function shareRun(run: RunRecord, fonts: CardFonts) {            // fonts: SkFont objects already loaded with useFont
  const image = await drawAsImage(<ShareCard run={run} fonts={fonts} />, { width: 1080, height: 1350 });
  if (!image || !(await Sharing.isAvailableAsync())) return;
  const file = new File(Paths.cache, `run-${run.id}.png`);
  await file.write(image.encodeToBytes(ImageFormat.PNG));
  await Sharing.shareAsync(file.uri, { mimeType: 'image/png', UTI: 'public.png' });
}
```

**Pitfalls**
- Fonts and images must be loaded before the call (`useFont` in the summary screen, pass the result in); `drawAsImage` does not wait for them.
- Route on the card: project GPS points to the card box yourself (`x = (lon − lon0) · cos(lat0)`, `y = −(lat − lat0)`, then scale to fit with padding) and stroke it as one path. No map needed.
- 1080×1350 (4:5) suits most feeds; 1080×1920 for stories. A PNG that size is 0.3 to 1 MB.
- The `expo-sharing` plugin entry in app.json is harmless as a bare string: its share-extension target is created only with `ios.enabled: true` `[nm: plugin/build/withShareExtension.js]`. It can stay or go.
- The share sheet shows whatever is in the image: start and end points reveal where the owner lives. Offer "hide the first and last 200 m" before sharing.
- Saving to Photos from the share sheet makes iOS ask for add-only photo access on its own `[not verified]`; a missing `NSPhotoLibraryAddUsageDescription` would crash on that tap, so add the string to `infoPlist` (see closing list 2).

---

## L. Weather at the planned run time, without a key

**Recommendation: use Open-Meteo.** No install, plain `fetch`.

- Endpoint `[docs: https://open-meteo.com/en/docs]`: `GET https://api.open-meteo.com/v1/forecast`
- Required: `latitude`, `longitude`. Useful: `hourly=` (comma list), `timezone=auto`, `forecast_days=` 0 to 16 (default 7), `wind_speed_unit=kmh|ms|mph|kn`, `start_hour` / `end_hour` as `yyyy-mm-ddThh:mm`.
- Hourly variables: `temperature_2m`, `apparent_temperature`, `precipitation_probability`, `precipitation`, `wind_speed_10m`, `wind_gusts_10m`, `relative_humidity_2m`, `uv_index`, `weather_code`.
- Response: `{ hourly: { time: string[], temperature_2m: number[], … }, hourly_units: {…}, utc_offset_seconds, timezone }`; arrays are parallel to `time`. Errors are HTTP 400 with `{ error, reason }`.
- Terms `[docs: https://open-meteo.com/en/terms]`: free without a key for **non-commercial** use (a private app with no ads or subscriptions qualifies); under 10,000 calls a day, 5,000 an hour, 600 a minute; data under CC BY 4.0, so show a credit line. The exact credit wording is `[not verified]`; "Weather data by Open-Meteo.com" with a link is the usual form.
- **Privacy** `[docs: terms]`: the request goes straight from the phone, so Open-Meteo sees the phone's IP address and the coordinates. Their logs "may contain sensitive information such as geographical coordinates", are not shared and are deleted after 90 days. This is the first time location leaves the phone in this app.

```ts
export async function runWeather(lat: number, lon: number, when: Date) {
  const r2 = (n: number) => Math.round(n * 100) / 100;                         // ~1 km: enough for weather, kinder to privacy
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${r2(lat)}&longitude=${r2(lon)}` +
    `&hourly=temperature_2m,apparent_temperature,precipitation_probability,wind_speed_10m,weather_code&timezone=auto&forecast_days=16`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const { hourly: h, utc_offset_seconds: off } = await res.json();
  const local = new Date(when.getTime() + off * 1000).toISOString().slice(0, 13) + ':00';   // the place's local hour
  const i = h.time.indexOf(local);
  return i < 0 ? null : { tempC: h.temperature_2m[i], feelsC: h.apparent_temperature[i],
    rainPct: h.precipitation_probability[i], windKmh: h.wind_speed_10m[i], code: h.weather_code[i] };
}
```

**Pitfalls**
- Only 16 days ahead; later sessions show no weather. Forecasts beyond about 5 days are weak, so show them with less confidence.
- Cache in SQLite per rounded location and hour, refresh at most every 3 hours and on app open. That is a handful of calls a day.
- Which coordinates? Use the start point of the last recorded run, or a place the owner picks; do not request GPS just for weather. Make the feature a switch in Settings (off means no request leaves the phone) and add it to [compliance.md](../compliance.md).
- `weather_code` is a WMO code; map the dozen groups to SF Symbols (`sun.max`, `cloud.rain`, …) locally.
- Offline or blocked: render nothing, never an error state on the Plan tab.

---

## M. Bundling about 30 recipe photos

**Recommendation: use `expo-image` with files bundled through `require`.** Installed (58.0.18).

- `<Image source={require('…jpg')} placeholder={{ blurhash }} contentFit="cover" transition={200} priority? recyclingKey? cachePolicy? />` `[nm: Image.types.d.ts]`.
- `placeholder` accepts `{ blurhash }` or `{ thumbhash }`; with blurhash also pass `width` and `height` `[nm]`.
- `Image.generateBlurhashAsync(source, [x, y])`, `Image.generateThumbhashAsync(source)`, `Image.prefetch(urls, { cachePolicy })`, `Image.loadAsync`, `useImage` `[nm]`.
- Caching: `cachePolicy` (`'disk'` default per docs `[not verified]`, `'memory'`, `'memory-disk'`, `'none'`) applies to **remote** images. Bundled files are read from the app bundle; there is nothing to download or evict.

```ts
// src/fuel/recipe-images.ts — static requires so Metro bundles them; hashes generated once, committed as data
export const recipeImages = {
  'oat-bowl': { src: require('../../assets/recipes/oat-bowl.jpg'), hash: 'LKO2?U%2Tw=w]~RBVZRi};RPxuwH' },
  // …
} as const;
// <Image source={img.src} placeholder={{ blurhash: img.hash, width: 32, height: 24 }} contentFit="cover" transition={200} style={{ aspectRatio: 4 / 3 }} />
```

**Sizes** (engineering judgement, `[not verified]` by measurement): one file per photo at 1200×900 (4:3), JPEG quality about 75, target 120 to 200 KB each, so about 5 MB for 30. That covers a full-width hero at 3× on a 402-point-wide screen; the list thumbnail downsamples the same file. A second 400×300 thumbnail set is not worth the bookkeeping at this count.

**Pitfalls**
- `assets/recipes/` is empty today and `assets/recipes-src/` holds 372 KB `[nm: file listing]`; the export step still has to run.
- `require` paths must be literal; a computed path does not bundle.
- Generate the hashes once in a dev-only script (`Image.generateBlurhashAsync(…, [4, 3])`) and paste them into the data file; do not compute at runtime.
- Strip EXIF (location) from the JPEGs on export.
- For the zoom transition (section C) the thumbnail and the hero must be the same file and aspect ratio, or the image visibly swaps mid-flight.

---

## N. Haptics

**Recommendation: use `expo-haptics` as is; skip custom patterns for now.** Installed (58.0.8).

- iOS calls `[nm]`: `selectionAsync()`, `impactAsync(ImpactFeedbackStyle.Light | Medium | Heavy | Soft | Rigid)`, `notificationAsync(NotificationFeedbackType.Success | Warning | Error)`. Everything else in the module is Android-only.
- **No custom patterns**: no Core Haptics, no intensity or sharpness, no AHAP files `[nm]`.
- A short "pattern" can be composed from timed calls (below). It is coarse, and timers do not run while the app is in the background.
- Candidate for real patterns later: `react-native-pulsar` 1.7.0 by Software Mansion ("rich and ready-to-use haptics library", peer `react-native-worklets`) `[npm registry]`. API and compatibility `[not verified]`; it would be one more native rebuild.

```ts
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
export async function countdownTick(n: 3 | 2 | 1 | 0) {              // 3-2-1 light, "go" lands heavy
  if (n > 0) return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
  await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy); await wait(90);
  return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
}
```

**Vocabulary to hold to** (Expo animation skill): `selectionAsync` when a value crosses a step (slot crossed in a drag, effort step); `impact Light` when something snaps home; `impact Medium` on lift or a heavy landing; `notification` for outcomes (run saved, move refused, kilometre reached). One per user action, in the same frame as the visual, never as the only feedback.

---

## Closing 1 — install commands

Everything recommended for use now is **already installed and built**: Skia 2.14.0, expo-audio, expo-sharing, expo-file-system, expo-image, expo-blur, expo-linear-gradient, react-native-view-shot, expo-asset. No install is pending for sections A to F and I to N.

One more native rebuild covers G and H together:

```bash
cd ~/claude-projects/Trainer
npx expo install expo-widgets @kingstinct/react-native-healthkit react-native-nitro-modules
npx expo prebuild --platform ios --clean
npx expo run:ios --device "iPhone 17 Pro"
```

`expo-widgets` resolves to `~58.0.29` `[nm: bundledNativeModules.json]`. The other two are not in Expo's list, so they install at latest (16.2.0 and 0.37.2 on the research date `[npm registry]`); pin them after the first working build. Run `npx expo-doctor` afterwards.

## Closing 2 — app.json changes

**Now (no new packages):**

```jsonc
"plugins": [
  // replace the bare "expo-audio" entry: this app never records
  ["expo-audio", { "microphonePermission": false }]
],
"ios": { "infoPlist": {
  // only if "Save Image" from the share sheet should work (section K)
  "NSPhotoLibraryAddUsageDescription": "Ketzev saves the run card you chose to share to your photo library."
} }
```

`UIBackgroundModes` (`location`, `audio`) is already correct. `"expo-sharing"` and `"expo-asset"` can stay as they are. Skia and view-shot need no entry.

**With G and H:**

```jsonc
"ios": { "appleTeamId": "<TEAM_ID>" },          // signs the widget extension; from Xcode › Signing after the first device build
"plugins": [
  ["expo-widgets", {
    "bundleIdentifier": "co.itara.trainer.widgets",
    "groupIdentifier": "group.co.itara.trainer",
    "enablePushNotifications": false,            // not available on a free Apple ID
    "frequentUpdates": false
  }],
  ["@kingstinct/react-native-healthkit", {
    "NSHealthShareUsageDescription": "Ketzev reads heart rate recorded during your runs to show it on the run summary.",
    "NSHealthUpdateUsageDescription": "Ketzev saves your runs to Apple Health as workouts with distance, time and route.",
    "background": false
  }]
]
```

Add Hebrew versions of the three new usage strings to `locales/ios.he.json`. Update [compliance.md](../compliance.md) for Health, weather (coordinates leave the phone) and the share card.

## Closing 3 — ten changes ranked by perceived quality per unit of risk

| # | Change | Why it ranks here | Risk |
|---|---|---|---|
| 1 | Spoken cues that duck music and work when locked (I) | The run is the product; today cues may be silent. A dozen lines, no rebuild | Low; needs one outdoor test |
| 2 | Zoom transition from session block and recipe photo to detail (C) | The single most "native and alive" motion, done by the system | Low to medium: alpha API, screens must stop being modals |
| 3 | Rolling-digit figures for time, distance, pace and summary totals (D) | Figures are the identity of direction A; every screen benefits | Low |
| 4 | Skia progress rings and the route line drawing itself on the summary (A) | A drawn, animated finish moment; all APIs already confirmed | Low |
| 5 | Live map with dark style, native follow and a growing line (F) | Turns the flat live screen into a place | Medium: flicker fix needs a look on device |
| 6 | Bottom accessory with the next run and a live run readout; tab bar minimizes on scroll (C) | A persistent, glassy "start" surface on iOS 26 | Low |
| 7 | Pace chart with gradient fill and a touch scrubber (J) | Makes the summary worth exploring; listed as not built | Low to medium: hand-rolled |
| 8 | Drag a session between days with slot haptics (E) | Direct manipulation of the plan | Medium: gesture tuning needs a device |
| 9 | Weather on the next session and a shareable run card (L, K) | Two small features that make the app feel finished | Low; weather needs a privacy switch |
| 10 | Live Activity and Dynamic Island, with Health in the same rebuild (G, H) | Highest wow, and the app is visible while the phone is locked | Highest: new signed target, device-only proof |

Glass controls (B), the slow shader backdrop (A) and recipe photos (M) are supporting work that items 2, 4, 5 and 6 pull in rather than separate wins.
