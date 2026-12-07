/**
 * The story page's scroll (issue #221): its content starts at the
 * chrome's clearance and scrolls beneath the header's pills. Top to
 * bottom: the hero photo (only when the Story has an image), then in
 * the text gutter the title block, the coverage block and the
 * published line. After them the Résumés and Comparaison (#222). Each block is its
 * own component here. Then the Articles (#223): their heading, the
 * coverage chronology (#224) when the Story carries its bins, the list.
 *
 * One credit dismissal for the page: a drag folds the unfolded
 * « Photo : <Outlet> » pill (credit-dismissal.ts).
 */

import { type Outlet, pickStoryImage, type Story } from '@prisme/domain';
import { useMemo } from 'react';
import {
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  CreditDismissalContext,
  createCreditDismissal,
} from '@/cards/credit-dismissal';
import { headerClearance, screenContentTop } from '@/chrome/metrics';

import { ActivityChart } from './ActivityChart';
import { ArticleHeading, ArticleList } from './ArticleList';
import { HeroImage } from './HeroImage';
import { PublishedLine } from './PublishedLine';
import { StoryCoverage } from './StoryCoverage';
import { StorySummaries } from './StorySummaries';
import { StoryTitle } from './StoryTitle';

export function StoryBody({
  story,
  outletsById,
  onScrolledChange,
  refreshing,
  onRefresh,
}: {
  story: Story;
  outletsById: Map<string, Outlet>;
  /** The page has left (or returned to) its top — Android's bar
   *  shows its hairline. */
  onScrolledChange: (scrolled: boolean) => void;
  /** Pull-to-refresh (issue #225): the spinner's state and the pull. */
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const insets = useSafeAreaInsets();
  const dismissal = useMemo(createCreditDismissal, []);
  const image = pickStoryImage(story);
  const hero = image != null;
  const top = screenContentTop(insets.top);
  const clearance = headerClearance(top);

  return (
    <CreditDismissalContext.Provider value={dismissal}>
      <ScrollView
        testID="story-body"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            // Android's spinner starts behind the fixed header: drop it
            // to where the content starts (the home's offset).
            progressViewOffset={top}
          />
        }
        {...clearance.scrollProps}
        onScroll={(event) =>
          onScrolledChange(
            event.nativeEvent.contentOffset.y > clearance.restOffset,
          )
        }
        onScrollBeginDrag={dismissal.dismiss}
        scrollEventThrottle={16}
        contentContainerStyle={{
          // Below the pills (iOS), at the bar's edge (Android).
          paddingTop: clearance.paddingTop,
          paddingBottom: insets.bottom + 32,
        }}
      >
        {image?.imageUrl != null && (
          <HeroImage
            storyId={story.id}
            uri={image.imageUrl}
            creditName={outletsById.get(image.outletId)?.name}
          />
        )}
        {/* The text gutter. Android's bar edge leaves a plain title
            no room of its own: it breathes here. */}
        <View
          style={[
            styles.text,
            (hero || Platform.OS === 'android') && styles.belowEdge,
          ]}
        >
          <StoryTitle story={story} hero={hero} />
          <StoryCoverage story={story} outletsById={outletsById} hero={hero} />
          <PublishedLine story={story} hero={hero} />
          <StorySummaries story={story} outletsById={outletsById} />
        </View>
        {/* The Articles: rows run edge to edge so a press covers the
            row; the heading and rows carry the gutter themselves. */}
        <View style={styles.articles}>
          <ArticleHeading articles={story.articles} />
          {story.activity && (
            <View style={styles.chart}>
              <ActivityChart bins={story.activity} />
            </View>
          )}
          <ArticleList articles={story.articles} outletsById={outletsById} />
        </View>
      </ScrollView>
    </CreditDismissalContext.Provider>
  );
}

const styles = StyleSheet.create({
  text: { paddingHorizontal: 20 },
  // mt-10 (the web's section).
  articles: { marginTop: 40 },
  // In the gutter, mb-5 before the list.
  chart: { paddingHorizontal: 20, marginBottom: 20 },
  // pt-4 under the photo, or under Android's bar edge.
  belowEdge: { paddingTop: 16 },
});
