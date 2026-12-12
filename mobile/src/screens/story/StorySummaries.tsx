/**
 * The story page's Résumés and Comparaison (issue #222, the web's
 * PrismTabs): the three Coverage groups behind a native segmented
 * control — the selected segment filled with the group's color, its
 * label in the `onLeaning` token — and Comparaison as a separate
 * outlined button under it, with the Prisme mark: it is Prisme's
 * cross-Leaning synthesis, not one Leaning's coverage. Both drive the
 * same panel, so a story never shows more than one block of text. The
 * attribution closes it, once. The whole section is absent when the
 * Story has neither Résumés nor Différences (Stories frozen before #7).
 *
 * "Non couvert par …" is derived from zero Coverage, never stored
 * (ADR-0006). Android's control is the library's JS replica of iOS's;
 * its contrast is judged on the simulator before any custom fallback.
 */

import {
  type CoverageGroup,
  coverageCounts,
  coverageOrder,
  defaultSummaryGroup,
  LEANING_LABELS,
  NOT_COVERED_LABELS,
  type Outlet,
  type Story,
  summaryBullets,
} from '@prisme/domain';
import type { SegmentedControlProps } from '@react-native-segmented-control/segmented-control';
import SegmentedControlPkg from '@react-native-segmented-control/segmented-control';
import { Info } from 'lucide-react-native';
import { type ComponentType, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { META_MAX_FONT_SCALE } from '@/cards/metrics';
import { PrismeMark } from '@/chrome/PrismeMark';
import { useRipple, useTheme } from '@/theme';

import { BulletList, Paragraph } from './BulletList';
import { CONTROL_HEIGHT, isWideLayout } from './prism-layout';

// The lib declares its class through a NativeMethods mixin that TS 6's
// JSX element typing rejects; the runtime value is the real component
// (same cast as SortSwitcher). Its typings also miss the two props
// Android's JS replica reads for accessibility.
const SegmentedControl = SegmentedControlPkg as ComponentType<
  SegmentedControlProps & {
    testIDS?: string[];
    accessibilityHintSeperator?: string;
  }
>;

/** A segment, or Comparaison's own button. */
type Tab = CoverageGroup | 'comparaison';

const LABELS = coverageOrder.map((group) => LEANING_LABELS[group]);

export function StorySummaries({
  story,
  outletsById,
}: {
  story: Story;
  outletsById: Map<string, Outlet>;
}) {
  const theme = useTheme();
  const { summaries, differences } = story;
  const counts = coverageCounts(story.articles, outletsById);
  // The reader's pick wins; until then the default follows the Story.
  const [picked, setPicked] = useState<Tab | null>(null);
  const active = picked ?? defaultSummaryGroup(counts, summaries);
  const ripple = useRipple();
  // The web's `sm:` breakpoint: control and button share a row.
  const wide = isWideLayout(useWindowDimensions().width);

  // Frozen Stories from before #7 carry neither: no section at all.
  if (summaries == null && differences == null) return null;

  const comparing = active === 'comparaison';

  return (
    <View testID="story-prism" style={styles.section}>
      <View style={wide ? styles.controlsWide : undefined}>
        <View
          accessibilityLabel="Le sujet par tendance"
          // The track is ours, not the control's (like SortSwitcher): a
          // backgroundColor on iOS's UISegmentedControl gets blended
          // into its own fill and squares the corners, so the control
          // goes transparent and this capsule paints toggleTrack. iOS
          // still draws its tertiarySystemFill over a transparent
          // control — that fill alone is the track there.
          style={[
            styles.track,
            Platform.OS !== 'ios' && { backgroundColor: theme.toggleTrack },
            wide && styles.controlWide,
          ]}
        >
          <SegmentedControl
            testID="summaries-control"
            values={LABELS}
            // -1: no segment selected while Comparaison is.
            selectedIndex={comparing ? -1 : coverageOrder.indexOf(active)}
            onChange={(event) =>
              setPicked(coverageOrder[event.nativeEvent.selectedSegmentIndex]!)
            }
            // Android's replica rounds at 9 pt: capsule, like the pills.
            style={[
              styles.control,
              Platform.OS === 'android' && { borderRadius: CONTROL_HEIGHT / 2 },
            ]}
            sliderStyle={
              Platform.OS === 'android'
                ? {
                    borderRadius: CONTROL_HEIGHT / 2 - 2,
                    // The replica's thumb ships a shadow; the UI is flat.
                    elevation: 0,
                    shadowOpacity: 0,
                  }
                : undefined
            }
            backgroundColor="transparent"
            tintColor={
              theme[comparing ? defaultSummaryGroup(counts, summaries) : active]
            }
            fontStyle={{ color: theme.muted, fontSize: 14 }}
            activeFontStyle={{
              color: theme.onLeaning,
              fontSize: 14,
              fontWeight: '500',
            }}
            // The lib fixes each segment's role (a selectable button, not a
            // tab) on both platforms. Android's replica also names each
            // segment by its testID and says « 1 out of 3 » in English.
            testIDS={LABELS}
            accessibilityHintSeperator="sur"
          />
        </View>

        {/* Comparaison: Prisme's own synthesis, styled apart with the
          Prisme mark (the upright P) as its icon, monochrome by design. */}
        <Pressable
          testID="comparaison-button"
          accessibilityRole="tab"
          accessibilityState={{ selected: comparing }}
          onPress={() => setPicked('comparaison')}
          android_ripple={ripple}
          style={({ pressed }) => [
            styles.button,
            wide ? styles.buttonWide : styles.buttonStacked,
            {
              opacity: pressed && Platform.OS !== 'android' ? 0.7 : 1,
              borderColor: comparing ? theme.ink : theme.line,
              backgroundColor: comparing ? theme.ink : undefined,
            },
          ]}
        >
          <PrismeMark
            color={comparing ? theme.canvas : theme.muted}
            style={styles.mark}
          />
          <Text
            maxFontSizeMultiplier={META_MAX_FONT_SCALE}
            style={[
              styles.buttonLabel,
              { color: comparing ? theme.canvas : theme.muted },
            ]}
          >
            Comparaison
          </Text>
        </Pressable>
      </View>

      {/* The panel: web rules, unchanged. */}
      <View style={styles.panel} testID="summaries-panel">
        {comparing ? (
          differences != null && differences.length > 0 ? (
            // One bullet reads as a paragraph, several as a bullet list.
            differences.length === 1 ? (
              <Paragraph>{differences[0]!}</Paragraph>
            ) : (
              <BulletList bullets={differences} />
            )
          ) : (
            <Muted>Comparaison indisponible.</Muted>
          )
        ) : (
          <GroupPanel
            group={active}
            covered={counts[active] > 0}
            bullets={summaryBullets(summaries, active)}
          />
        )}
      </View>

      {/* Attribution: Résumés and Comparaison are Prisme's synthesis. */}
      <View style={styles.attribution}>
        <Info
          accessible={false}
          importantForAccessibility="no"
          size={14}
          color={theme.faint}
          strokeWidth={1.5}
        />
        <Text
          maxFontSizeMultiplier={META_MAX_FONT_SCALE}
          style={[styles.attributionLabel, { color: theme.faint }]}
        >
          Synthèse générée par Prisme
        </Text>
      </View>
    </View>
  );
}

function GroupPanel({
  group,
  covered,
  bullets,
}: {
  group: CoverageGroup;
  covered: boolean;
  bullets: string[] | undefined;
}) {
  if (!covered) return <Muted>{NOT_COVERED_LABELS[group]}</Muted>;
  if (bullets == null) return <Muted>Résumé indisponible.</Muted>;
  return <BulletList bullets={bullets} />;
}

function Muted({ children }: { children: string }) {
  const theme = useTheme();
  return (
    <Text
      maxFontSizeMultiplier={META_MAX_FONT_SCALE}
      style={[styles.muted, { color: theme.muted }]}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  // mt-10 (the web's section).
  section: { marginTop: 40 },
  // The segment row and the button share one height — the pills' capsule.
  control: { height: CONTROL_HEIGHT },
  track: { borderRadius: CONTROL_HEIGHT / 2, overflow: 'hidden' },
  // sm:flex-row sm:items-center sm:gap-2.5.
  controlsWide: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  controlWide: { width: 300 },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: CONTROL_HEIGHT,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 16,
    overflow: 'hidden',
  },
  // gap-2 under the full-width control on a phone.
  buttonStacked: { marginTop: 8 },
  buttonWide: { marginTop: 0 },
  // The web's button icon: h-3.5.
  mark: { height: 14 },
  buttonLabel: { fontSize: 14, lineHeight: 20 },
  // pt-4.
  panel: { paddingTop: 16 },
  // text-[13px] text-muted.
  muted: { fontSize: 13, lineHeight: 18 },
  // mt-4 flex items-center gap-1.5 text-[12px] text-faint.
  attribution: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 16,
  },
  attributionLabel: { fontSize: 12, lineHeight: 16 },
});
