/**
 * The scroll that folds the photo credits (issue #211): an open
 * « <credit>, via <Outlet> » pill collapses when its list scrolls. The list
 * owns one dismissal and calls `dismiss` as a drag begins; every
 * ImageCredit beneath subscribes. An emitter, not a state: a scroll
 * re-renders only the credits that were open, never the whole list.
 * Without a provider (a credit outside any list) nothing dismisses.
 */

import { createContext } from 'react';

export interface CreditDismissal {
  /** Fold every open credit. */
  dismiss: () => void;
  /** Listen for dismissals; returns the unsubscribe. */
  subscribe: (listener: () => void) => () => void;
}

export function createCreditDismissal(): CreditDismissal {
  const listeners = new Set<() => void>();
  return {
    dismiss: () => {
      for (const listener of listeners) listener();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export const CreditDismissalContext = createContext<CreditDismissal | null>(
  null,
);
