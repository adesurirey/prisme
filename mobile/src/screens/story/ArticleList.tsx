/**
 * The story page's Article list (issue #223, the web's ArticleList +
 * ArticleRow + PaywallBadge chip): « N articles de N médias », then one
 * flat list, newest first. Each Outlet shows its freshest Article; its
 * others hide behind a disclosure row right after it, and fade in when
 * opened (instantly under Reduce Motion). Open stays open: the state
 * lives with the row, not the scroll.
 *
 * A row is a link: it opens the Article in the system's in-app browser
 * (chrome/open-in-browser.ts). Press feedback is the cards': none on iOS, the
 * shared ripple on Android. The paywall chip rides the thumbnail's
 * bottom, `full` only — always visible, the web's own touch rule.
 */

import {
  type Article,
  countedArticles,
  coverageGroup,
  displayableImage,
  groupArticlesByOutlet,
  mediaCount,
  type Outlet,
  reportingOutletIds,
} from '@prisme/domain';
import { breakableHeadline, formatArticleDate } from '@prisme/format';
import { ChevronDown } from 'lucide-react-native';
import { Fragment, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { CardPressable } from '@/cards/CardPressable';
import { FrostedPill } from '@/cards/FrostedPill';
import { META_MAX_FONT_SCALE } from '@/cards/metrics';
import { StoryImage } from '@/cards/StoryImage';
import { openInBrowser } from '@/chrome/open-in-browser';
import { useTheme } from '@/theme';

const REVEAL = FadeIn.duration(150).reduceMotion(ReduceMotion.System);

/** « 3 articles de 2 médias », the count bold in ink, the rest muted. */
export function ArticleHeading({ articles }: { articles: Article[] }) {
  const theme = useTheme();
  const count = countedArticles(articles);
  const media = reportingOutletIds(articles).size;
  return (
    <Text
      accessibilityRole="header"
      style={[styles.heading, { color: theme.muted }]}
    >
      <Text style={[styles.count, { color: theme.ink }]}>
        {`${count} article${count > 1 ? 's' : ''}`}
      </Text>
      {` de ${mediaCount(media)}`}
    </Text>
  );
}

export function ArticleList({
  articles,
  outletsById,
}: {
  articles: Article[];
  outletsById: Map<string, Outlet>;
}) {
  return (
    <View testID="article-list">
      {groupArticlesByOutlet(articles).map(({ article, followUps }) => (
        <Fragment key={article.id}>
          <ArticleRow
            article={article}
            outlet={outletsById.get(article.outletId)}
          />
          {followUps.length > 0 && (
            <OutletGroup
              followUps={followUps}
              outlet={outletsById.get(article.outletId)}
            />
          )}
        </Fragment>
      ))}
    </View>
  );
}

/** One Outlet's follow-ups, behind their own disclosure row. */
function OutletGroup({
  followUps,
  outlet,
}: {
  followUps: Article[];
  outlet?: Outlet;
}) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const name = outlet?.name ?? followUps[0]!.outletId;
  const label = open
    ? `Replier ${name}`
    : `+${followUps.length} autre${followUps.length > 1 ? 's' : ''} de ${name}`;
  return (
    <>
      <CardPressable
        accessibilityLabel={label}
        expanded={open}
        onPress={() => setOpen(!open)}
        style={styles.disclosure}
      >
        <Text style={[styles.disclosureText, { color: theme.muted }]}>
          {label}
        </Text>
        <ChevronDown
          size={12}
          strokeWidth={1.5}
          color={theme.muted}
          style={open ? styles.flipped : undefined}
        />
      </CardPressable>
      {open &&
        followUps.map((article) => (
          <Animated.View key={article.id} entering={REVEAL}>
            <ArticleRow article={article} outlet={outlet} />
          </Animated.View>
        ))}
    </>
  );
}

function ArticleRow({
  article,
  outlet,
}: {
  article: Article;
  outlet?: Outlet;
}) {
  const theme = useTheme();
  const name = outlet?.name ?? article.outletId;
  const date = formatArticleDate(article.publishedAt);
  const full = outlet?.paywall === 'full';
  const label = [article.headline, name, date, full ? 'abonnement' : '']
    .filter(Boolean)
    .join(', ');
  return (
    <CardPressable
      role="link"
      accessibilityLabel={label}
      onPress={() => void openInBrowser(article.url, theme)}
      style={styles.row}
    >
      <View style={styles.text}>
        <Text style={[styles.headline, { color: theme.ink }]}>
          {breakableHeadline(article.headline)}
        </Text>
        <View style={styles.meta}>
          {outlet?.leaning != null && (
            <View
              style={[
                styles.dot,
                { backgroundColor: theme[coverageGroup(outlet.leaning)] },
              ]}
            />
          )}
          <Text
            maxFontSizeMultiplier={META_MAX_FONT_SCALE}
            style={[styles.metaText, { color: theme.muted }]}
          >
            {name}
          </Text>
          {date !== '' && (
            <Text
              maxFontSizeMultiplier={META_MAX_FONT_SCALE}
              style={[styles.metaText, { color: theme.faint }]}
            >
              {date}
            </Text>
          )}
        </View>
      </View>
      <View style={styles.thumbnail}>
        <StoryImage
          image={displayableImage(article, outlet)}
          recyclingKey={article.id}
          style={styles.image}
        />
        {full && <PaywallChip />}
      </View>
    </CardPressable>
  );
}

/**
 * « Abonnement » over the thumbnail's bottom: the web's backdrop-blur
 * chip — a real blur on iOS, the translucent fill on Android
 * (FrostedPill's own split). One per paywalled row, so the blur's cost
 * stays bounded.
 */
function PaywallChip() {
  const theme = useTheme();
  return (
    <FrostedPill style={styles.chip}>
      <Text style={[styles.chipText, { color: theme.ink }]}>Abonnement</Text>
    </FrostedPill>
  );
}

const styles = StyleSheet.create({
  // mb-6, 16 pt.
  heading: { fontSize: 16, marginBottom: 24, paddingHorizontal: 20 },
  count: { fontWeight: '600' },
  // px-5 py-5 gap-3, the thumbnail top-aligned as on the story cards.
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  text: { flex: 1 },
  headline: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
    letterSpacing: -0.16,
  },
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 8,
    rowGap: 2,
    marginTop: 4,
  },
  metaText: { fontSize: 13, lineHeight: 18 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  // h-18 w-32 rounded-2xl.
  thumbnail: { width: 128, height: 72 },
  image: { width: 128, height: 72, borderRadius: 16 },
  chip: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    // FrostedPill rounds fully by default: only the bottom follows the thumbnail.
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  chipText: { fontSize: 10, lineHeight: 12, textAlign: 'center' },
  // px-5 py-2.5, gap-1.5, 13 pt.
  disclosure: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  disclosureText: { fontSize: 13 },
  flipped: { transform: [{ rotate: '180deg' }] },
});
