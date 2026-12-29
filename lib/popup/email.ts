// The e-mail with the personal code. The button opens the camps with ?kod=,
// so the code fills itself in on any phone or computer.

export const CODE_EMAIL_SUBJECT = 'Váš kód na 30 € zľavu'

const link = (kod: string) => `https://www.bombovo.sk/letne-tabory?kod=${encodeURIComponent(kod)}`

const INTRO = 'ďakujeme za záujem o letné tábory Bombovo. Toto je váš osobný kód na 30 € zľavu:'
const HOW = 'Kliknite na tlačidlo, vyberte si tábor a kód sa v prihláške vyplní sám. Môžete ho zadať aj ručne, a to pri ktoromkoľvek letnom tábore 2027.'

export const codeEmailText = (kod: string) =>
  `Dobrý deň,\n\n${INTRO}\n\n${kod}\n\n${HOW}\n\nVybrať tábor: ${link(kod)}\n\nTím Bombovo\n`

export const codeEmailHtml = (kod: string) => `<!DOCTYPE html>
<html lang="sk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px 12px;background:#EEF2FF;font-family:Poppins,Arial,sans-serif;color:#080708">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td align="center" style="background:#3772FF;padding:28px 24px;color:#ffffff;font-size:26px;line-height:1.25;font-weight:700">Váš kód na 30 € zľavu</td></tr>
<tr><td style="padding:28px 24px 8px;font-size:16px;line-height:1.6">Dobrý deň,<br><br>${INTRO}</td></tr>
<tr><td align="center" style="padding:16px 24px"><div style="display:inline-block;border:2px dashed #0B1547;border-radius:12px;padding:14px 22px;font-size:26px;font-weight:700;letter-spacing:1.5px;color:#0B1547;white-space:nowrap">${kod}</div></td></tr>
<tr><td style="padding:8px 24px 20px;font-size:16px;line-height:1.6">${HOW}</td></tr>
<tr><td align="center" style="padding:0 24px 28px"><a href="${link(kod)}" style="display:inline-block;background:#FFC93A;color:#0B1547;text-decoration:none;font-weight:700;font-size:17px;padding:15px 34px;border-radius:10px">Vybrať tábor</a></td></tr>
<tr><td style="padding:0 24px 28px;font-size:16px;line-height:1.6">Tím Bombovo</td></tr>
</table></td></tr></table></body></html>`
