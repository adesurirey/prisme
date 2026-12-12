/**
 * The story route (issues #195, #204): `/<storyDay>/<slug>/`, the Story
 * page's own address on the static site (`storyAddress`, @prisme/domain),
 * so a shared leprisme.info link can map onto it later without another
 * rename. Pushed full-screen over the home,
 * header hidden — the native edge-swipe and the Android back pop it.
 * The screen carries the chrome (back, mode, share — issue #199); the
 * body is #182.
 */

import { storyAddress } from '@prisme/domain';
import { useLocalSearchParams } from 'expo-router';

import { Story } from '@/screens/story';

export default function StoryRoute() {
  const { day, slug } = useLocalSearchParams<{ day: string; slug: string }>();
  // Keyed by the path: a new address is a new Story, never a re-pin.
  return (
    <Story
      key={storyAddress({ storyDay: day, slug }).key}
      day={day}
      slug={slug}
    />
  );
}
