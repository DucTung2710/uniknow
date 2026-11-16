// Rebuilt views share a clock so decorative loops do not jump back to frame one.
// Finite entrance/interaction animations retain their normal lifecycle.
export function createAnimationContinuity() {
  const starts = new Map();
  return function resumeLoops(root) {
    const now = document.timeline.currentTime;
    if (now == null || !root?.getAnimations) return;
    for (const animation of root.getAnimations({subtree:true})) {
      if (!(animation instanceof CSSAnimation) || animation.playState === 'paused') continue;
      const timing = animation.effect?.getTiming();
      if (timing?.iterations !== Infinity) continue;
      const key = JSON.stringify([animation.animationName,timing.duration,timing.delay,timing.direction,timing.iterationStart]);
      if (!starts.has(key)) starts.set(key,animation.startTime ?? now);
      animation.startTime = starts.get(key);
    }
  };
}
