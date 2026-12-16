import { describe, expect, it } from 'vitest';
import { moved, reordered } from './order';

describe('moving an item in a list', () => {
  it('moves it up or down and leaves the original alone', () => {
    const list = ['a', 'b', 'c', 'd'];
    expect(moved(list, 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moved(list, 3, 1)).toEqual(['a', 'd', 'b', 'c']);
    expect(list).toEqual(['a', 'b', 'c', 'd']);
  });

  it('returns only the records whose order number changed', () => {
    const list = [{ id: 'a', order: 0 }, { id: 'b', order: 1 }, { id: 'c', order: 2 }];
    expect(reordered(list, 1, 0)).toEqual([{ id: 'b', order: 0 }, { id: 'a', order: 1 }]);
  });
});
