import type { ReactNode } from 'react';

/**
 * The overlay: the status bar (last hits and items) on top, notifications
 * underneath when they're turned on. Mirrored lines everything up against
 * the right edge instead of the left, with the soonest notification at the edge.
 */
export function OverlayLayout({
  mirrored,
  status,
  notifications,
}: {
  mirrored: boolean;
  status: ReactNode;
  /** Null when notifications are turned off. */
  notifications: ReactNode | null;
}) {
  return (
    <div
      className={`flex flex-col gap-1.5 ${mirrored ? 'items-end' : 'items-start'}`}
    >
      {status}
      {notifications !== null && (
        <section
          aria-label="Upcoming"
          className={`flex w-full flex-wrap gap-1.5 ${mirrored ? 'flex-row-reverse' : ''}`}
        >
          {notifications}
        </section>
      )}
    </div>
  );
}
