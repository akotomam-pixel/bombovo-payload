// PostHog tracking for the summer 2027 camp pages.
// app/t27/[slug]/route.ts puts this file into every camp page, after
// window.__T27PH = { key, camp }. The pages are plain HTML (not the Next app),
// so PostHog is loaded here with the small loader below.
//
// Only labels, places on the page, dates and prices are sent. Never anything
// a visitor types.
(function () {
  var cfg = window.__T27PH || {}
  if (!cfg.key || window.__t27Tracking) return
  window.__t27Tracking = 1
  var CAMP = cfg.camp

  // ── PostHog loader (queues calls until /ingest/static/array.js is loaded) ──
  var ph = (window.posthog = window.posthog || [])
  if (!ph.__SV) {
    ph._i = []
    ph.init = function (k, c, n) { ph._i.push([k, c, n]) }
    'capture register unregister identify setPersonProperties'.split(' ').forEach(function (m) {
      ph[m] = function () { ph.push([m].concat([].slice.call(arguments))) }
    })
    ph.__SV = 1
    var s = document.createElement('script')
    s.async = true
    s.crossOrigin = 'anonymous'
    s.src = '/ingest/static/array.js'
    document.head.appendChild(s)
  }
  window.posthog.init(cfg.key, {
    api_host: '/ingest',
    ui_host: 'https://eu.posthog.com',
    person_profiles: 'identified_only',
    capture_pageview: false,
    capture_pageleave: true,
    capture_performance: { web_vitals: true },
  })
  var internal = new URLSearchParams(location.search).get('internal')
  if (internal === '1') window.posthog.register({ is_internal: true })
  else if (internal === '0') window.posthog.unregister('is_internal')

  var phone = window.matchMedia('(max-width: 767px)').matches
  var started = Date.now()
  function track(event, props, beacon) {
    try {
      var p = { camp: CAMP, device: phone ? 'phone' : 'computer' }
      for (var k in props || {}) p[k] = props[k]
      window.posthog.capture(event, p, beacon ? { transport: 'sendBeacon' } : undefined)
    } catch (e) {}
  }

  // ── The path: every action on the page, kept for the prihláška ──
  // sessionStorage 't27_path' is read by the prihláška page, so the prihláška
  // events say which button led there and what the visitor did before.
  var trail = []
  var fromInfo = {} // the button that opened the prihláška
  function remember(what) {
    trail.push(what)
    if (trail.length > 30) trail.shift()
  }
  function savePath(extra) {
    try {
      var o = {
        camp: CAMP,
        trail: trail.slice(),
        seconds_on_camp_page: Math.round((Date.now() - started) / 1000),
        max_scroll_pct: maxScroll,
        at: Date.now(),
      }
      for (var k in extra || {}) fromInfo[k] = extra[k]
      for (var j in fromInfo) o[j] = fromInfo[j]
      sessionStorage.setItem('t27_path', JSON.stringify(o))
    } catch (e) {}
  }

  // ── Helpers ──
  function clean(t) {
    return (t || '').replace(/\s+/g, ' ').replace(/[↓↑→←+−]/g, '').trim().slice(0, 80)
  }
  function labelOf(el) {
    return clean(el.getAttribute('aria-label') || el.textContent)
  }
  function sectionOf(el) {
    if (el.closest('#rezervacia')) return 'Termíny'
    var sec = el.closest('section')
    while (sec) {
      var h = sec.querySelector('h2')
      if (h) return clean(h.textContent).slice(0, 60)
      if (sec.getAttribute('aria-label')) return clean(sec.getAttribute('aria-label'))
      if (sec.id) return sec.id
      sec = sec.parentElement && sec.parentElement.closest('section')
    }
    var y = el.getBoundingClientRect().top + scrollY
    return y < 900 ? 'Hore (úvod)' : 'Bez sekcie'
  }
  function isFixed(el) {
    for (var n = el; n && n !== document.body; n = n.parentElement) {
      var pos = getComputedStyle(n).position
      if (pos === 'fixed' || pos === 'sticky') return true
    }
    return false
  }
  // Where on the page a button sits: hore / v strede / dole / plávajúca lišta
  function placeOf(el) {
    if (el.closest('#rezervacia')) return 'okno s termínmi'
    if (isFixed(el)) return 'plávajúce tlačidlo'
    var y = el.getBoundingClientRect().top + scrollY
    var h = document.documentElement.scrollHeight || 1
    var pct = y / h
    if (y < 900) return 'hore'
    return pct < 0.66 ? 'v strede' : 'dole'
  }
  function pagePct(el) {
    var y = el.getBoundingClientRect().top + scrollY
    return Math.round((y / (document.documentElement.scrollHeight || 1)) * 100)
  }
  // "Vybrať termín" is on the page several times: which one (1 = first from the top)
  function nthOf(el, sel, text) {
    var all = [].slice.call(document.querySelectorAll(sel)).filter(function (b) {
      return labelOf(b) === text && b.getClientRects().length > 0
    })
    return all.indexOf(el) + 1
  }
  function termFor(href) {
    var terms = (window.__T27 && window.__T27.terms) || []
    for (var i = 0; i < terms.length; i++) if (terms[i].href === href) return terms[i]
    return null
  }
  function termByLabel(text) {
    var terms = (window.__T27 && window.__T27.terms) || []
    for (var i = 0; i < terms.length; i++) if (text.indexOf(terms[i].label) === 0) return terms[i]
    return null
  }
  // the date a button belongs to: the closest parent that mentions exactly one date
  function termNear(el) {
    var terms = (window.__T27 && window.__T27.terms) || []
    for (var n = el; n && n !== document.body; n = n.parentElement) {
      var txt = n.textContent || ''
      var hit = terms.filter(function (t) { return txt.indexOf(t.label) >= 0 })
      if (hit.length === 1) return hit[0]
      // one date at two places (Bombovo Land): the place window opens next
      if (hit.length > 1 && hit.every(function (t) { return t.label === hit[0].label })) return { label: hit[0].label, multi: true }
      if (hit.length > 1) return null
    }
    return null
  }
  function termProps(t) {
    if (!t) return {}
    return {
      term: t.label,
      term_days: t.days,
      price: typeof t.price === 'number' ? t.price : null,
      original_price: t.old,
      places_left: t.seats,
      sold_out: t.sold,
      coming_soon: t.soon,
      profis_term_id: t.href ? Number(t.href.split('/').pop()) : null,
      place: t.place || null,
    }
  }
  var lastPicked = null
  var pickerFrom = null
  var placeFor = null // date whose place window is open // which "Vybrať termín" button opened the dates
  var openSection = ''
  var clicks = 0

  // ── Every click on the camp page ──
  document.addEventListener(
    'click',
    function (ev) {
      var el = ev.target && ev.target.closest && ev.target.closest('a, button, summary, [role="button"]')
      if (!el) return
      if (el.closest('header, footer, nav, #bbh-top, #bbh-foot')) {
        var l = labelOf(el)
        remember('menu: ' + l)
        track('camp_menu_click', { label: l, href: el.getAttribute('href') || null })
        return
      }
      clicks++
      var label = labelOf(el)
      var cls = ' ' + (el.getAttribute('class') || '') + ' '
      var section = sectionOf(el)
      var base = { label: label, section: section, place: placeOf(el), page_pct: pagePct(el) }
      var href = el.getAttribute('href')

      if (/^Vybrať termín/.test(label)) {
        base.which_button = nthOf(el, 'button, a', label)
        pickerFrom = base.place + ' / ' + base.section + ' / tlačidlo č. ' + base.which_button
        remember('Vybrať termín (' + base.place + ', ' + base.section + ')')
        track('camp_date_picker_opened', base)
      } else if (el.closest('#rezervacia') && href && /\/prihlaska\//.test(href)) {
        var t = termFor(href)
        var p = Object.assign({}, base, termProps(t), { date_picker_opened_from: pickerFrom })
        remember('Rezervovať miesto (' + (t ? t.label : '') + ')')
        savePath({ from_button: label, date_picker_opened_from: pickerFrom, term: t ? t.label : null })
        track('camp_reserve_clicked', p, true)
      } else if (href && /\/prihlaska\//.test(href)) {
        var t2 = termFor(href)
        remember(label + ' (' + base.place + ')')
        savePath({ from_button: label, from_place: base.place, from_section: base.section, term: t2 ? t2.label : null })
        track('camp_reserve_clicked', Object.assign({}, base, termProps(t2)), true)
      } else if (/^Rezervovať/.test(label) && !href) {
        // "Rezervovať" buttons that open the prihláška by script (date window, phone bar)
        var t5 = termNear(el) || lastPicked
        if (t5 && t5.multi) {
          placeFor = t5.label
          remember('Rezervovať → výber miesta (' + t5.label + ')')
          track('camp_place_window_opened', Object.assign(base, { term: t5.label }))
        } else if (t5 && t5.href) {
          remember('Rezervovať (' + t5.label + ')')
          savePath({ from_button: label, from_place: base.place, from_section: base.section, date_picker_opened_from: pickerFrom, term: t5.label })
          track('camp_reserve_clicked', Object.assign({}, base, termProps(t5), { date_picker_opened_from: pickerFrom }), true)
        } else {
          base.which_button = nthOf(el, 'button, a', label)
          pickerFrom = base.place + ' / ' + base.section + ' / tlačidlo č. ' + base.which_button
          remember('Rezervovať → termíny (' + base.place + ')')
          track('camp_date_picker_opened', base)
        }
      } else if (/^Vybrať (Lomy|Martinské Hole)$/.test(label)) {
        // place window: the chosen place opens the prihláška
        var key = /Lomy/.test(label) ? 'lomy' : 'mh'
        var all = (window.__T27 && window.__T27.terms) || []
        var t6 = null
        for (var q = 0; q < all.length; q++) if (all[q].place === key && (!placeFor || all[q].label === placeFor)) { t6 = all[q]; break }
        remember('miesto: ' + (key === 'lomy' ? 'Lomy' : 'Martinské Hole') + (t6 ? ' (' + t6.label + ')' : ''))
        savePath({ from_button: label, from_place: base.place, from_section: base.section, date_picker_opened_from: pickerFrom, term: t6 ? t6.label : placeFor, place: key })
        track('camp_place_chosen', Object.assign({}, base, termProps(t6 || {}), { place: key }))
        if (t6) track('camp_reserve_clicked', Object.assign({}, base, termProps(t6), { place: key, date_picker_opened_from: pickerFrom }), true)
      } else if (/^(Next slide|Previous slide|Ďalšia fotka|Predošlá fotka|Predchádzajúca fotka)$/.test(label)) {
        track('camp_photo_swiped', Object.assign(base, { direction: /Next|Ďalšia/.test(label) ? 'next' : 'previous' }))
      } else if (/^(Ďalšie video|Predchádzajúce video|Ďalšie videá|Predchádzajúce videá)$/.test(label)) {
        track('camp_video_swiped', Object.assign(base, { direction: /^Ďalš/.test(label) ? 'next' : 'previous' }))
      } else if (href && /\/letne-tabory\/[a-z-]+\/pribeh-/.test(href)) {
        remember('príbeh: ' + href.split('/').pop())
        track('camp_story_opened', Object.assign(base, { story: href.split('/').pop() }))
      } else if (/^(Ďalší príbeh|Predchádzajúci príbeh)$/.test(label)) {
        track('camp_story_swiped', Object.assign(base, { direction: /^Ďalší/.test(label) ? 'next' : 'previous' }))
      } else if (el.closest('#rezervacia') && termByLabel(label)) {
        var t3 = termByLabel(label)
        lastPicked = t3
        remember('termín ' + t3.label)
        track('camp_term_selected', Object.assign({}, base, termProps(t3)))
      } else if (/ dy-stop /.test(cls)) {
        remember('aktivita: ' + label)
        track('camp_activity_opened', Object.assign(base, { activity: label.replace(/^\d+\.\s*/, '') }))
      } else if (/ gp /.test(cls)) {
        var n = parseInt((label.match(/\d+/) || [])[0], 10) || null
        remember('fotka ' + n)
        track('camp_photo_opened', Object.assign(base, { photo_number: n }))
      } else if (/ vc /.test(cls) || /^Prehrať video/.test(label)) {
        remember('video: ' + label.replace(/^Prehrať video:\s*/, ''))
        track('camp_video_opened', Object.assign(base, { video: label.replace(/^Prehrať video:\s*/, '') }))
      } else if (/ lt-env | lt-btn /.test(cls)) {
        remember('obálka: ' + label)
        track('camp_letter_opened', base)
      } else if (/ rv-more /.test(cls) || /^Čítať viac/.test(label)) {
        remember('Čítať viac')
        track('camp_read_more', base)
      } else if (/^Časté otázky/.test(section)) {
        remember('otázka: ' + label)
        track('camp_faq_opened', Object.assign(base, { question: label }))
      } else if (/^Načítať ďalšie recenzie/.test(label)) {
        remember('ďalšie recenzie')
        track('camp_reviews_more', base)
      } else if (/Napíš recenziu/.test(label)) {
        remember('napíš recenziu')
        track('camp_review_write_clicked', base)
      } else {
        remember(label + ' (' + section + ')')
        track('camp_click', Object.assign(base, { href: href || null }))
      }
    },
    true,
  )

  // ── Videos: how much of each one is watched (not the silent autoplay clips) ──
  var vids = []
  function vName(v) {
    var src = (v.currentSrc || v.getAttribute('src') || '').split('/').pop() || ''
    return src.replace(/-[0-9a-f]{6,}\./, '.').slice(0, 60)
  }
  function vReport(v, why) {
    if (!v.__t27 || v.__t27.sent >= v.__t27.max) return
    var d = v.duration || 0
    v.__t27.sent = v.__t27.max
    track('camp_video_watched', {
      video_file: vName(v),
      seconds_watched: Math.round(v.__t27.max),
      video_seconds: Math.round(d),
      watched_pct: d ? Math.min(100, Math.round((v.__t27.max / d) * 100)) : null,
      reason: why,
    }, why === 'page_left')
  }
  document.addEventListener('play', function (e) {
    var v = e.target
    if (!v || v.tagName !== 'VIDEO' || v.hasAttribute('data-t27-auto')) return
    if (!v.__t27) { v.__t27 = { max: 0, sent: 0 }; vids.push(v) }
    track('camp_video_played', { video_file: vName(v) })
  }, true)
  document.addEventListener('timeupdate', function (e) {
    var v = e.target
    if (v && v.__t27 && v.currentTime > v.__t27.max) v.__t27.max = v.currentTime
  }, true)
  document.addEventListener('pause', function (e) { if (e.target && e.target.__t27) vReport(e.target, 'paused') }, true)
  document.addEventListener('ended', function (e) {
    var v = e.target
    if (v && v.__t27) { v.__t27.max = v.duration || v.__t27.max; vReport(v, 'ended') }
  }, true)

  // ── Scroll depth: 25 / 50 / 75 / 100 % ──
  var maxScroll = 0
  var marks = [25, 50, 75, 100]
  function onScroll() {
    var h = document.documentElement.scrollHeight - innerHeight
    var pct = h > 0 ? Math.min(100, Math.round((scrollY / h) * 100)) : 100
    if (pct > maxScroll) maxScroll = pct
    while (marks.length && maxScroll >= marks[0]) {
      track('camp_scrolled', { depth_pct: marks.shift() })
    }
  }
  addEventListener('scroll', onScroll, { passive: true })

  // ── Sections: which ones were seen, and for how long ──
  // Once a second: which section is in the middle of the screen. (The page
  // rebuilds its elements after loading, so this looks fresh every time.)
  var secTime = {}
  var secSeen = {}
  function sectionAtCenter() {
    var el = document.elementFromPoint(innerWidth / 2, innerHeight / 2)
    if (!el) return null
    if (el.closest('#rezervacia')) return 'Termíny'
    if (el.closest('header, footer, nav')) return null
    var sec = el.closest('section')
    if (!sec) return scrollY < 300 ? 'Hore (úvod)' : null
    while (sec.parentElement && sec.parentElement.closest('section')) sec = sec.parentElement.closest('section')
    var h = sec.querySelector('h2')
    return h ? clean(h.textContent).slice(0, 60) : clean(sec.getAttribute('aria-label') || sec.id || '') || null
  }
  setInterval(function () {
    if (document.visibilityState !== 'visible') return
    var name = sectionAtCenter()
    if (!name) return
    secTime[name] = (secTime[name] || 0) + 1
    if (!secSeen[name]) {
      secSeen[name] = 1
      track('camp_section_viewed', { section: name, order: Object.keys(secSeen).length })
    }
  }, 1000)

  // ── Page view, and one summary when the visitor leaves ──
  track('$pageview', { referrer_page: document.referrer ? document.referrer.replace(location.origin, '') : null })
  var summarySent = false
  function summary() {
    if (summarySent) return
    summarySent = true
    vids.forEach(function (v) { vReport(v, 'page_left') })
    var top = Object.keys(secTime).sort(function (a, b) { return secTime[b] - secTime[a] })
    var secs = {}
    top.forEach(function (k) { secs[k] = secTime[k] })
    track('camp_page_left', {
      seconds_on_page: Math.round((Date.now() - started) / 1000),
      max_scroll_pct: maxScroll,
      clicks: clicks,
      sections_seen: Object.keys(secSeen),
      seconds_per_section: secs,
      most_time_section: top[0] || null,
      picked_term: lastPicked ? lastPicked.label : null,
      path: trail.slice(-15),
    }, true)
    savePath({})
  }
  addEventListener('pagehide', summary)
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') savePath({})
  })

})()
