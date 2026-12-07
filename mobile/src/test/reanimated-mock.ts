/**
 * The Reanimated stand-in for Jest (issue #196): the flip animation on
 * the mode pill needs useSharedValue/useAnimatedStyle and the spring
 * helpers; under Jest they degrade to plain values and passthrough
 * views — the label swap is instant, the pulse never runs. The real
 * package's own mock pulls in react-native-worklets' native module,
 * which cannot load in Jest.
 */

import { createElement, type ReactNode } from 'react';
import { View, type ViewProps } from 'react-native';

/** An animated view without the animation: a plain View, so tests can
 *  reach its props (testID, onLayout) and its settled style. */
function PassthroughView(props: ViewProps & { children?: ReactNode }) {
  return createElement(View, props);
}

type SharedValue<T> = { value: T };

export const reanimatedMock = {
  default: {
    View: PassthroughView,
    createAnimatedComponent: (Component: unknown) => Component,
  },
  View: PassthroughView,
  createAnimatedComponent: (Component: unknown) => Component,

  // Layout animations: no-op descriptors, durations accepted and dropped.
  FadeInDown: { duration: () => ({}) },
  FadeOutUp: { duration: () => ({}) },
  // The follow-ups' reveal (issue #223).
  FadeIn: { duration: () => ({ reduceMotion: () => ({}) }) },

  useSharedValue: <T>(initial: T): SharedValue<T> => ({ value: initial }),
  // The style at rest: the updater runs once, its animations already
  // at their targets (withTiming/withSpring return the target), so
  // tests read the style the chrome settles on.
  useAnimatedStyle: <T>(updater: () => T): T => updater(),

  // The interpolation the drawer's page-card style uses (issue #198):
  // piecewise-linear with clamping at the input ends.
  interpolate: (value: number, input: number[], output: number[]): number => {
    if (value <= input[0]) return output[0];
    const last = input.length - 1;
    if (value >= input[last]) return output[last];
    for (let i = 1; i < input.length; i++) {
      if (value < input[i]) {
        const t = (value - input[i - 1]) / (input[i] - input[i - 1]);
        return output[i - 1] + t * (output[i] - output[i - 1]);
      }
    }
    return output[last];
  },
  Extrapolation: { CLAMP: 'clamp', EXTEND: 'extend', IDENTITY: 'identity' },

  // The coverage bar's flip timing (issue #211): accepted, dropped.
  Easing: { bezier: () => (t: number) => t },
  ReduceMotion: { System: 'system', Always: 'always', Never: 'never' },

  withSequence: (...steps: unknown[]) => steps.at(-1),
  withSpring: (toValue: number) => toValue,
  withTiming: (toValue: number) => toValue,
};
