export type SelectionBounds = { left: number; top: number; width: number; height: number; angle?: number; canTransform?: boolean };

// Keeping the same object prevents observer callbacks from scheduling renders
// when the selected geometry has not actually changed.
export function retainUnchangedBounds(previous: SelectionBounds | null, next: SelectionBounds | null) {
  if (previous === null || next === null) return previous === next ? previous : next;
  return previous.left === next.left && previous.top === next.top &&
    previous.width === next.width && previous.height === next.height &&
    previous.angle === next.angle && previous.canTransform === next.canTransform ? previous : next;
}

export function hasExternalMutations(mutations: readonly Pick<MutationRecord, 'target'>[]) {
  return mutations.some(({ target }) => {
    const element = target.nodeType === 1 ? target as Element : target.parentElement;
    return !element?.closest('[data-vce-overlay-root="true"]');
  });
}
