/**
 * The reading-mode pill and its sheet (issue #196): one global
 * Couverture/Exposition mode (mode.tsx), explained where it is chosen.
 * The two explanations are the web's own sentences (mode-toggle.ts) —
 * one reading, one vocabulary, both surfaces.
 *
 * The pill shows the short reading (« Couv. » / « Expo. », a stable
 * width — the Photos « Sélect. » pattern) on the salvaged GlassPill.
 * A tap presents the true-sheet; a long-press anywhere on the pill
 * flips the reading directly, with a haptic and no sheet.
 *
 * The sheet is @lodev09/react-native-true-sheet: it presents
 * UISheetPresentationController, so the detents, the grabber and
 * Liquid Glass on iOS 26 come from the system (no backgroundColor —
 * without one, iOS 26 renders the glass and older iOS the system
 * material). It replaced @expo/ui's BottomSheet: on 58.0.28 its
 * content receives no touches (expo/expo #48131).
 *
 * Android: the pill without its container — Material's text button,
 * a plain action on the plain bar like the icon buttons beside it. It
 * reads the full reading (« Couverture ▾ »): shortening a label to keep
 * a pill narrow is iOS's habit, and with no border the width costs
 * nothing. The ▾ is the affordance a monochrome bar can't give with a
 * primary color: without it the word reads as a second heading. Same
 * tap (the sheet) and long-press (the flip). The sheet follows suit:
 * the palette's surface for its background, Material radios, rippling
 * rows, and no long-press tip.
 */

import { TrueSheet } from '@lodev09/react-native-true-sheet';
import type { ReadingMode } from '@prisme/domain';
import * as Haptics from 'expo-haptics';
import { Check, ChevronDown } from 'lucide-react-native';
import { type ReactNode, useEffect, useRef } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeInDown,
  FadeOutUp,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { flipMode, modeShortLabel, useMode } from '@/mode/mode';
import { useRipple, useTheme } from '@/theme';

import { GlassPill, GlassPillText } from './GlassPill';

/** Extra pill styling from the host bar (the shared pill height). */
type ModeButtonStyle = Parameters<typeof GlassPill>[0]['style'];

/** What a reading does — parity with the web's modeDescription. */
export function modeDescription(mode: ReadingMode): string {
  return mode === 'coverage'
    ? 'Les barres affichent combien de médias rapportent chaque sujet'
    : 'Les barres affichent la part de lecteurs touchés par chaque média pour un sujet';
}

/** Material's text button: a 40dp pill of ripple inside its 48dp
 *  touch target. */
const TEXT_BUTTON_HEIGHT = 40;
const TEXT_BUTTON_TARGET = 48;

/**
 * Android's mode trigger: a text button with a trailing ▾ — the reading
 * in full, no container, like the bar's icon buttons. Two pressables,
 * one job each. The outer one is the 48dp touch target and the button
 * TalkBack reads: a hitSlop can't do it, because Android delivers no
 * touch outside a clipping parent, and the ripple needs one. The inner
 * one draws the ripple, clipped to the pill (RN's ripple ignores the
 * view's own radius — the GlassPill clip). A press on the pill reaches
 * the inner one, a press in the margin the outer one; both do the same.
 */
function ModeTextButton({
  accessibilityLabel,
  onPress,
  onLongPress,
  children,
}: {
  accessibilityLabel: string;
  onPress: () => void;
  onLongPress: () => void;
  children: ReactNode;
}) {
  const theme = useTheme();
  const ripple = useRipple();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      testID="mode-button"
      onPress={onPress}
      onLongPress={onLongPress}
      style={styles.textButtonTarget}
    >
      <View style={styles.textButtonClip}>
        <Pressable
          accessible={false}
          testID="mode-button-surface"
          onPress={onPress}
          onLongPress={onLongPress}
          android_ripple={ripple}
          style={styles.textButton}
        >
          {children}
          <ChevronDown size={18} strokeWidth={2} color={theme.ink} />
        </Pressable>
      </View>
    </Pressable>
  );
}

/**
 * Material's radio button for the sheet's rows on Android: a 20dp ring,
 * 2dp stroke, and a 10dp dot when selected — the platform's control,
 * where iOS marks the choice with a checkmark. Ink when selected, muted when
 * not (Material's primary and onSurfaceVariant, monochrome here).
 */
function MaterialRadio({ selected }: { selected: boolean }) {
  const theme = useTheme();
  const color = selected ? theme.ink : theme.muted;
  return (
    <View
      testID={selected ? 'radio-selected' : 'radio'}
      style={[styles.radio, { borderColor: color }]}
    >
      {selected && (
        <View style={[styles.radioDot, { backgroundColor: color }]} />
      )}
    </View>
  );
}

const MODES: Array<{ mode: ReadingMode; label: string }> = [
  { mode: 'coverage', label: 'Couverture' },
  { mode: 'exposure', label: 'Exposition' },
];

export function ModeButton({ style }: { style?: ModeButtonStyle }) {
  const theme = useTheme();
  const ripple = useRipple();
  const android = Platform.OS === 'android';
  const { mode, setMode } = useMode();
  const sheet = useRef<TrueSheet>(null);
  const current = MODES.find((m) => m.mode === mode) ?? MODES[0];

  // The glass flip (issue #196): a spring pulse on the pill and the
  // short label rolling up — the flip reads as a change, not a swap.
  // The pulse answers the reader's flip, never the app opening. Deep
  // press-in, fast stiff spring back — a pop, not a squish.
  const pulse = useSharedValue(1);
  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));
  const renderedMode = useRef(mode);
  useEffect(() => {
    if (renderedMode.current === mode) return;
    renderedMode.current = mode;
    pulse.value = withSequence(
      withTiming(0.85, { duration: 70 }),
      withSpring(1, { damping: 17, stiffness: 420 }),
    );
  }, [mode, pulse]);

  const accessibilityLabel = `Lecture des barres : ${current.label}. Choisir la lecture.`;
  const present = () => void sheet.current?.present();
  const flip = () => {
    // Fire-and-forget: a dead haptic never blocks the flip.
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
      () => undefined,
    );
    setMode(flipMode(mode));
  };

  return (
    <>
      <Animated.View style={pulseStyle}>
        {Platform.OS === 'android' ? (
          <ModeTextButton
            accessibilityLabel={accessibilityLabel}
            onPress={present}
            onLongPress={flip}
          >
            {/* The reading in full, rolling up on a flip like the pill's. */}
            <Animated.View
              key={mode}
              entering={FadeInDown.duration(130)}
              exiting={FadeOutUp.duration(85)}
            >
              <GlassPillText style={styles.textButtonLabel}>
                {current.label}
              </GlassPillText>
            </Animated.View>
          </ModeTextButton>
        ) : (
          <GlassPill
            accessibilityLabel={accessibilityLabel}
            testID="mode-button"
            onPress={present}
            onLongPress={flip}
            style={style}
          >
            {/* The fixed width keeps « Couv. » and « Expo. » the same pill. */}
            <Animated.View
              key={mode}
              entering={FadeInDown.duration(130)}
              exiting={FadeOutUp.duration(85)}
            >
              <GlassPillText style={styles.short}>
                {modeShortLabel(mode)}
              </GlassPillText>
            </Animated.View>
          </GlassPill>
        )}
      </Animated.View>

      <TrueSheet
        ref={sheet}
        detents={['auto']}
        grabber
        // Android: the palette's raised surface instead of the library's
        // Material lavender. iOS keeps none — the system glass.
        backgroundColor={android ? theme.surface : undefined}
      >
        <View style={styles.sheet}>
          <Text style={[styles.title, { color: theme.ink }]}>
            Lecture des barres
          </Text>
          {MODES.map(({ mode: candidate, label }) => (
            // The ripple's clip on Android: RN's ripple ignores the
            // row's own radius (the GlassPill clip).
            <View key={candidate} style={styles.rowClip}>
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ selected: candidate === mode }}
                testID={`mode-row-${candidate}`}
                onPress={() => {
                  setMode(candidate);
                  void sheet.current?.dismiss();
                }}
                android_ripple={ripple}
                style={({ pressed }) => [
                  styles.row,
                  {
                    // The selection is the radio alone, no fill — the
                    // system sheet's own idiom; the wash is iOS's press
                    // feedback (Android ripples).
                    backgroundColor:
                      pressed && !android ? theme.hover : 'transparent',
                  },
                ]}
              >
                <Text style={[styles.rowLabel, { color: theme.ink }]}>
                  {label}
                </Text>
                <Text style={[styles.rowDescription, { color: theme.prose }]}>
                  {/* The web toggle's own whisper sentences, one reading each. */}
                  {modeDescription(candidate)}
                </Text>
                {/* The selection mark — the radio semantics live in the
                    row's accessibility role either way. Android: a
                    Material radio on every row. iOS has no radios: the
                    reading in force alone carries a trailing checkmark,
                    the Settings idiom for a single choice. */}
                <View style={styles.rowCheck}>
                  {android ? (
                    <MaterialRadio selected={candidate === mode} />
                  ) : candidate === mode ? (
                    <View testID="check-selected">
                      <Check size={22} strokeWidth={2.5} color={theme.ink} />
                    </View>
                  ) : null}
                </View>
              </Pressable>
            </View>
          ))}
          {/* The hidden gesture explained — iOS only: Android's
              long-press is no taught convention, and the sheet's rows
              already flip the reading in one tap. */}
          {!android && (
            <Text style={[styles.tip, { color: theme.muted }]}>
              Appui long : basculer directement
            </Text>
          )}
        </View>
      </TrueSheet>
    </>
  );
}

const styles = StyleSheet.create({
  textButtonTarget: {
    height: TEXT_BUTTON_TARGET,
    justifyContent: 'center',
  },
  textButtonClip: {
    borderRadius: 999,
    overflow: 'hidden',
  },
  textButton: {
    height: TEXT_BUTTON_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    // The ▾ hugs the word it opens.
    gap: 4,
    paddingLeft: 12,
    paddingRight: 8,
  },
  // The tabs' size, regular weight: a setting, quieter than the tabs'
  // navigation and the title — the bar speaks in as few sizes and
  // weights as it can (the chevron carries the affordance).
  textButtonLabel: {
    fontSize: 16,
    fontWeight: '400',
  },
  short: {
    minWidth: 52,
    textAlign: 'center',
  },
  sheet: {
    paddingHorizontal: 10,
    paddingTop: 24,
    paddingBottom: 16,
    gap: 6,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 8,
    marginHorizontal: 16,
  },
  rowClip: {
    borderRadius: 28,
    overflow: 'hidden',
  },
  row: {
    borderRadius: 28,
    paddingVertical: 16,
    paddingHorizontal: 16,
    gap: 6,
  },
  rowLabel: {
    fontSize: 18,
    fontWeight: '600',
  },
  rowDescription: {
    fontSize: 16,
    lineHeight: 21,
    maxWidth: 320,
  },
  rowCheck: {
    position: 'absolute',
    right: 16,
    top: 16,
  },
  radio: {
    // Centered where iOS's 22pt checkmark sits.
    margin: 1,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  tip: {
    fontSize: 16,
    textAlign: 'center',
    paddingTop: 16,
  },
});
