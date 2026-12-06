// Framing of the second (hover) photo on the camp-list cards, per camp.
// CSS object-position: '50% 0%' = top of the photo, '50% 100%' = bottom.
// Camps not listed use the middle. (Matej, 6. 12. 2026)
export const HOVER_PHOTO_POS: Record<string, string> = {
  babinec: '50% 15%', // crown, face and sash visible
  chlapinec: '50% 74%', // all four boys, including the one lying in front
}
