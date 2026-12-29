// Príšerka pop-up with personal discount codes: the switches.

/** false = nobody sees the pop-up, except browsers that opened the secret preview link. */
export const POPUP_LIVE: boolean = false

/** The secret preview link. Off on Matej's word (29. 12. 2026); browsers that opened it forget it on their next visit. */
export const PREVIEW_ON: boolean = false

/** The e-mail with the code. Off on Matej's word (29. 12. 2026) until he approves its design and text. */
export const CODE_EMAIL_ON: boolean = false

/** The pop-up stops showing after this moment (codes already given out keep working). */
export const POPUP_ENDS_AT = Date.parse('2027-02-01T00:00:00+01:00')

/** The real Profis code behind every personal code. Parents never see it. */
export const SHARED_PROFIS_CODE = 'LETO2027'

/** How many prihlášky one parent (same e-mail) can send with their code. */
export const MAX_USES = 3

/** SHA-256 of the key in the preview link /?ukazka=KEY (this repo is public, so never the key itself). */
export const PREVIEW_KEY_SHA256 = '6830ecb2cf0f7dbf8169f20f993ccdf8a6fea0ccbe2aa4ed4627458c4cacc911'
export const PREVIEW_COOKIE = 'bv_ukazka'

/** BOMBO- and 6 characters without O/0 and I/1/L. */
export const CODE_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const PERSONAL_CODE_RE = /^BOMBO-[A-HJKMNP-Z2-9]{6}$/

export const normalizeCode = (kod: string) => kod.trim().toUpperCase()
export const isPersonalCode = (kod: string) => PERSONAL_CODE_RE.test(normalizeCode(kod))

export const CODE_USED_MESSAGE = 'Tento kód už bol použitý.'

// What the browser remembers (localStorage)
export const CODE_STORAGE_KEY = 'bombovo_kod'
export const BOOKED_STORAGE_KEY = 'bombovo_booked'
export const CLOSED_STORAGE_KEY = 'bombovo_popup_closed'
export const PREVIEW_STORAGE_KEY = 'bombovo_ukazka'
