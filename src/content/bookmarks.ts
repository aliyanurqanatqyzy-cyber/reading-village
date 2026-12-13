/** Five golden bookmarks hidden around the village. Walk over one to pick it up. */
export interface BookmarkSpot {
  id: string;
  col: number;
  row: number;
  /** Where it is, for the "found it" message. */
  place: string;
}

export const BOOKMARKS: readonly BookmarkSpot[] = [
  { id: 'bookmark-garden', col: 56, row: 42, place: 'behind the vegetable garden' },
  { id: 'bookmark-beach', col: 19, row: 58, place: 'at the far end of the beach' },
  { id: 'bookmark-lighthouse', col: 69, row: 57, place: 'behind the lighthouse' },
  { id: 'bookmark-camp', col: 29, row: 7, place: 'at the edge of the forest camp' },
  { id: 'bookmark-park', col: 81, row: 58, place: 'in a quiet corner of the park' },
];
