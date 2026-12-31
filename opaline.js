// NAME: Room Alone
// AUTHOR: Mr.@10ne
// VERSION: 1.33.1
// DESCRIPTION: Moving styles, fonts and a full-screen lyrics player for Spotify, coloured by whatever is playing.

(function Rooms() {
  'use strict';
  if (!window.Spicetify || !Spicetify.Player || !Spicetify.Player.addEventListener || !document.body) {
    setTimeout(Rooms, 300);
    return;
  }
  if (window.__roomsLoaded) return;      // installed twice (Marketplace + local file)
  window.__roomsLoaded = true;

  const KEY = 'rooms:active';
  const ROOMS = [
    ['off',       'Off'],
    ['fluted',    'Fluted glass'],
    ['liquid',    'Liquid glass'],
    ['frosted',   'Frosted'],
    ['caustics',  'Caustics'],
    ['silk',      'Watered silk'],
    ['aurora',    'Aurora mesh'],
    ['velvet',    'Velvet'],
    ['film',      'Film grain'],
    ['ink',       'Ink in water'],
    ['darktones', 'Dark tones'],
    ['lighttones','Light tones'],
    ['vinyl',     'Vinyl'],
    ['ripples',   'Ripples'],
    ['starlight', 'Starlight'],
    ['winter',    'Winter'],
    ['smoke',     'Smoke'],
    ['rays',      'Light rays'],
    ['bokeh',     'Bokeh'],
    ['dunes',     'Dunes']
  ];
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const flag = name => localStorage.getItem('rooms:' + name) !== 'off';
  /* Settings with a few choices; the third entry is the default. */
  const CHOICES = {
    palette: ['Palette', [['classic', 'Classic'], ['album', 'True album'], ['signature', 'Premium']], 'album'],
    tone: ['Strength', [['dark', 'Deep'], ['premium', 'Balanced'], ['bright', 'Vivid']], 'premium'],
    visible: ['Visibility', [['subtle', 'Subtle'], ['medium', 'Medium'], ['high', 'High']], 'medium'],
    speed: ['Speed', [['slow', 'Slow'], ['medium', 'Medium'], ['fast', 'Fast']], 'fast'],
    buttons: ['Buttons', [['glass', 'Glass'], ['dark', 'Dark glass'], ['metal', 'Premium metal']], 'glass'],
    ribs: ['Fluted pattern', [['straight', 'Straight'], ['across', 'Horizontal'], ['slant', 'Slanted'], ['cross', 'Crossed'], ['wave', 'Waves'], ['surprise', 'Surprise me']], 'surprise'],
    power: ['Power', [['light', 'Light'], ['balanced', 'Balanced'], ['boost', 'Boost']], 'balanced'],
    fall: ['Mood', [['none', 'None'], ['snow', '❄ Snow'], ['romantic', '♥ Romantic'], ['autumn', '🍁 Autumn'], ['rain', '☂ Rain'], ['ocean', '🫧 Ocean'], ['night', '✨ Summer night'], ['christmas', '🎄 Christmas'], ['sunny', '☀ Sunny'], ['season', '🗓 By the season']], 'none'],
    cover: ['Album side', [['left', 'Left'], ['right', 'Right']], 'left'],
    words: ['Lyrics effect', [['sparkle', 'Sparkle'], ['dust', 'Gold dust'], ['comet', 'Comet'], ['glow', 'Soft glow'], ['shooting', 'Shooting stars'], ['fireflies', 'Fireflies'], ['petals', 'Petals'], ['surprise', 'Surprise me'], ['none', 'None']], 'surprise']
  };
  const stored = name => { const saved = localStorage.getItem('rooms:' + name), [, list, first] = CHOICES[name]; return list.some(c => c[0] === saved) ? saved : first; };
  const trial = {};                                    // shown only while the mouse rests on an option
  const choice = name => trial[name] || stored(name);
  /* By the season: sun in the warm months, rain in the monsoon, falling leaves, snow, Christmas at the
     end of December and hearts in February. Half a year apart south of the equator. */
  function season(now = new Date()) {
    const month = now.getMonth(), south = /^(Australia|Antarctica)|Auckland|Johannesburg|Harare|Maputo|Sao_Paulo|Argentina|Buenos_Aires|Santiago|Montevideo|Asuncion|La_Paz|Lima/.test(Intl.DateTimeFormat().resolvedOptions().timeZone);
    if (month === 1) return 'romantic';
    if (month === 11 && now.getDate() > 15) return 'christmas';
    return (south ? ['sunny', '', 'autumn', 'autumn', 'autumn', 'snow', 'snow', 'snow', 'sunny', 'sunny', 'sunny', 'sunny'] : ['snow', '', 'sunny', 'sunny', 'sunny', 'sunny', 'rain', 'rain', 'autumn', 'autumn', 'autumn', 'snow'])[month];
  }
  const mood = () => (choice('fall') === 'season' ? season() : choice('fall'));
  let player = null, suspended = false, room = 'off', font = 'default';

  /* Everything that moves hangs on this one loop, so all of it stops when nobody can see it:
     Spotify minimised, hidden or behind a locked screen, another program in use on the only
     screen, or the music paused and nothing touched for two minutes. With a second monitor
     Spotify may well be in sight while another program is used, so there it runs on. The pop-out
     lends its own clock while the main window is hidden (always: pieces it needs). */
  const moving = new Map();
  /* Milliseconds between two pictures. A 240 Hz screen would otherwise wake Spotify 240 times a second. */
  const GAPS = { light: { back: 66, mood: 50, side: 50, words: 33 }, balanced: { back: 33, mood: 33, side: 33, words: 16 }, boost: { back: 16, mood: 16, side: 16, words: 8 } };
  let nap = false, clockwork = null, beat = 0, frame = 0, touched = Date.now(), here = 0;
  function animate(draw, kind, always = false) {
    moving.set(draw, { kind, always, last: 0 });
    return () => moving.delete(draw);
  }
  function pulse() {
    const now = performance.now(), gaps = GAPS[choice('power')];
    let next = 100;
    for (const [draw, its] of [...moving]) {
      if (nap && !its.always) continue;
      const gap = gaps[its.kind];
      if (now - its.last > gap - 3) { its.last = now; try { draw(now); } catch (e) { reportError(e); } }
      next = Math.min(next, its.last + gap - now);
    }
    // Sleep until shortly before the next picture is due, then draw in step with the screen.
    beat = clockwork.setTimeout(() => { beat = 0; frame = clockwork.requestAnimationFrame(pulse); }, Math.max(0, next - 5));
  }
  function rest() {
    const on = flag('rest'), idle = on && !playing() && Date.now() - touched > 120000, was = nap;
    // The mouse over the window shows that it is in sight, beside the other program.
    const away = !document.hasFocus() && !screen.isExtended && Date.now() - here > 2500;
    nap = idle || (on && (away || document.hidden || screenX < -10000));      // Windows moves a minimised window out there
    root.toggleAttribute('data-rooms-nap', nap);
    const next = !nap ? window : mini && !idle ? mini.window : null;
    if (next !== clockwork) {
      if (clockwork) { clockwork.clearTimeout(beat); clockwork.cancelAnimationFrame(frame); }
      clockwork = next;
      if (next) frame = next.requestAnimationFrame(pulse);
    }
    if (was && !nap) refresh();
  }
  const touch = () => { touched = Date.now(); if (nap) rest(); };

  const FONT_KEY = 'rooms:font';
  /* id, label, heading face, text face. All free (OFL) from Google Fonts. */
  const FONTS = [
    ['default', 'Spotify', '', ''],
    // In the spirit of fashion and jewellery house lettering.
    ['saddlery', 'Saddlery', 'Rokkitt', 'Rokkitt'],
    ['voyage', 'Voyage', 'Jost', 'Jost'],
    ['salon', 'Salon', 'GFS Didot', 'EB Garamond'],
    ['florence', 'Florence', 'EB Garamond', 'EB Garamond'],
    ['jeweller', 'Jeweller', 'Marcellus', 'Marcellus'],
    ['parfum', 'Parfum', 'Tenor Sans', 'Tenor Sans'],
    ['camellia', 'Camellia', 'Josefin Sans', 'Josefin Sans'],
    ['avenue', 'Avenue', 'Montserrat', 'Montserrat'],
    ['heritage', 'Heritage', 'Baskervville', 'Baskervville'],
    ['milan', 'Milan', 'Bellefair', 'Tenor Sans'],
    ['opera', 'Opera', 'Forum', 'Marcellus'],
    ['block', 'Block', 'Archivo Black', 'Barlow'],
    ['couture', 'Couture', 'Pinyon Script', 'EB Garamond'],
    ['signature', 'Signature', 'Great Vibes', 'DM Sans'],
    ['parisian', 'Parisian', 'Parisienne', 'Lora'],
    ['romance', 'Romance', 'Dancing Script', 'Quicksand'],
    ['notebook', 'Notebook', 'Caveat', 'Nunito'],
    ['editorial', 'Editorial', 'Instrument Serif', 'Inter'],
    ['magazine', 'Magazine', 'Playfair Display', 'Poppins'],
    ['runway', 'Runway', 'Bodoni Moda', 'Josefin Sans'],
    ['maison', 'Maison', 'Cormorant Garamond', 'EB Garamond'],
    ['gallery', 'Gallery', 'Italiana', 'Tenor Sans'],
    ['empire', 'Empire', 'Cinzel', 'Lora'],
    ['storybook', 'Storybook', 'Fraunces', 'Fraunces'],
    ['statement', 'Statement', 'DM Serif Display', 'DM Sans'],
    ['fatface', 'Fatface', 'Abril Fatface', 'Lora'],
    ['headline', 'Headline', 'Anton', 'Barlow'],
    ['poster', 'Poster', 'Bebas Neue', 'Barlow'],
    ['modern', 'Modern', 'Syne', 'Inter'],
    ['bold', 'Bold', 'Unbounded', 'Manrope'],
    ['quirky', 'Quirky', 'Bricolage Grotesque', 'Bricolage Grotesque'],
    ['studio', 'Studio', 'Space Grotesk', 'Space Grotesk'],
    ['clean', 'Clean', 'Outfit', 'Outfit'],
    ['soft', 'Soft', 'Quicksand', 'Quicksand'],
    ['friendly', 'Friendly', 'Poppins', 'Poppins'],
    ['future', 'Future', 'Orbitron', 'Exo 2'],
    ['code', 'Code', 'JetBrains Mono', 'JetBrains Mono']
  ];
  /* Personal-use faces cannot be shipped; offered only where already installed. */
  /* These three lack signs, or draw them broken, so only their letters are used
     (LETTERS) and a free face of the same weight draws the rest. */
  const SIGNS = { 'Rooms Against': 'Marcellus', 'Rooms Tempting': 'Great Vibes', 'Rooms Monkisa': 'Anton' }, LETTERS = 'U+20, U+2C, U+2E, U+30-39, U+41-5A, U+61-7A';
  const LOCAL_FONTS = [
    ['against',  'Against',  'Rooms Against',  ['against Regular', 'against-Regular']],
    ['tempting', 'Tempting', 'Rooms Tempting', ['Tempting']],
    ['monkisa',  'Monkisa',  'Rooms Monkisa',  ['Monkisa Bold', 'Monkisa-Bold']]
  ];
  const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Rokkitt:wght@400;500;700&family=GFS+Didot&family=EB+Garamond:wght@400;500;700&family=Marcellus&family=Tenor+Sans&family=Josefin+Sans:wght@400;600;700&family=Montserrat:wght@400;500;700&family=Baskervville:wght@400;500;700&family=Bellefair&family=Forum&family=Archivo+Black&family=Abril+Fatface&family=Anton&family=Barlow:wght@400;500;700&family=Bebas+Neue&family=Bodoni+Moda:wght@400;500;700&family=Bricolage+Grotesque:wght@400;500;700&family=Caveat:wght@400;500;700&family=Cinzel:wght@400;500;700&family=Cormorant+Garamond:wght@400;500;700&family=DM+Sans:wght@400;500;700&family=DM+Serif+Display&family=Dancing+Script:wght@400;500;700&family=Exo+2:wght@400;500;700&family=Fraunces:wght@400;500;700&family=Great+Vibes&family=Instrument+Serif&family=Inter:wght@400;500;700&family=Italiana&family=JetBrains+Mono:wght@400;500;700&family=Jost:wght@400;500;700&family=Lora:wght@400;500;700&family=Manrope:wght@400;500;700&family=Nunito:wght@400;500;700&family=Orbitron:wght@400;500;700&family=Outfit:wght@400;500;700&family=Parisienne&family=Pinyon+Script&family=Playfair+Display:wght@400;500;700&family=Poppins:wght@400;500;700&family=Quicksand:wght@400;500;700&family=Space+Grotesk:wght@400;500;700&family=Syne:wght@600;800&family=Unbounded:wght@400;500;700&display=swap';

  /* Title faces draw their letters at very different sizes, while Spotify's text
     boxes are fixed, so tall ones were cut. Measured per face: [size %, height
     above the baseline, depth below it]; each then fills the same box. */
  const FIT = {
    'Abril Fatface': [98, 94, 27], 'Anton': [82, 125, 15], 'Bebas Neue': [100, 93, 9], 'Bodoni Moda': [91, 102, 27], 'Caveat': [99, 88, 26],
    'Cinzel': [96, 94, 29], 'Cormorant Garamond': [106, 82, 29], 'DM Serif Display': [100, 92, 26], 'Dancing Script': [98, 93, 28],
    'Fraunces': [100, 93, 25], 'Great Vibes': [84, 101, 39], 'Instrument Serif': [94, 101, 24], 'Italiana': [97, 95, 27], 'Orbitron': [98, 98, 23],
    'Parisienne': [88, 87, 47], 'Pinyon Script': [89, 93, 40], 'Playfair Display': [101, 95, 19], 'Poppins': [93, 99, 28], 'JetBrains Mono': [99, 101, 18], 'Syne': [106, 89, 22], 'Unbounded': [95, 106, 18],
    'Rokkitt': [115, 82, 18], 'Jost': [96, 99, 24], 'GFS Didot': [93, 97, 30], 'EB Garamond': [103, 86, 29], 'Marcellus': [91, 99, 30],
    'Tenor Sans': [98, 94, 27], 'Josefin Sans': [97, 100, 22], 'Montserrat': [98, 99, 21], 'Baskervville': [95, 94, 30], 'Bellefair': [101, 89, 26],
    'Forum': [106, 83, 24], 'Archivo Black': [102, 95, 21], 'Syncopate': [107, 96, 3], 'Rooms Tempting': [58, 141, 61], 'Rooms Against': [83, 113, 28], 'Rooms Monkisa': [103, 90, 19]
  };

  const CSS = `
#rooms-ambient{ display:none; position:fixed; inset:0; z-index:-1; width:100vw; height:100vh; pointer-events:none; background:var(--lux-ground); }
html[data-room] #rooms-ambient{ display:block; }
/* Vinyl: one record, larger than the window, turning as a whole round its label. */
#rooms-record{ position:fixed; inset:0; z-index:-1; overflow:hidden; opacity:0; visibility:hidden; transition:opacity .8s, visibility .8s; pointer-events:none; }
html[data-room="vinyl"] #rooms-record{ opacity:1; visibility:visible; }
#rooms-record .turning{ position:absolute; left:var(--x); top:var(--y); width:var(--disc); height:var(--disc); translate:-50% -50%; }
html[data-room="vinyl"] #rooms-record .turning{ will-change:transform; animation:rooms-spin 40s linear infinite; }     /* only while it is seen: it would wake the whole window */
#rooms-record canvas{ position:absolute; inset:0; width:100%; height:100%; opacity:var(--show); transition:opacity .5s; }
/* The light and the grooves' shadows stand still, as on a real record. */
#rooms-record::before{ content:''; position:absolute; inset:0; z-index:1; will-change:transform; background:
  conic-gradient(from 20deg at var(--x) var(--y), transparent, rgba(255,255,255,.1) 22deg, transparent 50deg 178deg, rgba(255,255,255,.08) 202deg, transparent 230deg),
  repeating-radial-gradient(circle at var(--x) var(--y), rgba(0,0,0,.2) 0 1px, rgba(255,255,255,.03) 2.500px, transparent 3.500px 6px); }
#rooms-record .label{ position:absolute; left:50%; top:50%; width:var(--label); height:var(--label); translate:-50% -50%; border-radius:50%; background:#0a0a0b; box-shadow:0 0 0 2px rgba(0,0,0,.5), 0 0 40px rgba(0,0,0,.45); }
#rooms-record img{ position:absolute; inset:17%; width:66%; height:66%; border-radius:50%; object-fit:cover; filter:brightness(.55); }
#rooms-record svg{ position:absolute; inset:0; width:100%; height:100%; overflow:visible; }
#rooms-record text{ font:600 5px var(--encore-body-font-stack, sans-serif); fill:#e9e6e1; opacity:.5; }
#rooms-record .label::after{ content:''; position:absolute; inset:48.500%; border-radius:50%; background:#0a0a0b; box-shadow:0 0 0 .3vh rgba(255,255,255,.2); }
html[data-rooms-player] #rooms-record{ z-index:9998; }
html[data-rooms-player] #rooms-record img{ filter:brightness(.42); }
html[data-rooms-player] #rooms-record text{ opacity:.62; }
@keyframes rooms-spin{ to{ transform:rotate(1turn); } }
html[data-rooms-nap] :is(#rooms-record *, .rooms-here){ animation-play-state:paused !important; }
@media (prefers-reduced-motion: reduce){ #rooms-record .turning{ animation:none; } }
#rooms-water{ position:absolute; inset:0; width:100%; height:100%; border-radius:16px; pointer-events:none; transition:opacity .5s; }
#rooms-snow{ position:fixed; inset:0; z-index:10000; width:100vw; height:100vh; pointer-events:none; }

/* ---- Spotify itself: every colour it draws with comes from the palette ---- */
html[data-room]{
  --spice-text:rgb(var(--lux-cream-rgb));            --spice-rgb-text:var(--lux-cream-rgb);
  --spice-subtext:rgb(var(--lux-muted-rgb));         --spice-rgb-subtext:var(--lux-muted-rgb);
  --spice-main:rgb(var(--lux-ground-rgb));           --spice-rgb-main:var(--lux-ground-rgb);
  --spice-sidebar:rgb(var(--lux-ground-rgb));        --spice-rgb-sidebar:var(--lux-ground-rgb);
  --spice-player:rgb(var(--lux-ground-b-rgb));       --spice-rgb-player:var(--lux-ground-b-rgb);
  --spice-main-elevated:rgb(var(--lux-deep-rgb));    --spice-rgb-main-elevated:var(--lux-deep-rgb);
  --spice-card:rgb(var(--lux-deep-rgb));             --spice-rgb-card:var(--lux-deep-rgb);
  --spice-highlight:rgb(var(--lux-deep-rgb));        --spice-rgb-highlight:var(--lux-deep-rgb);
  --spice-highlight-elevated:rgb(var(--lux-mid-rgb)); --spice-rgb-highlight-elevated:var(--lux-mid-rgb);
  --spice-tab-active:rgb(var(--lux-mid-rgb));        --spice-rgb-tab-active:var(--lux-mid-rgb);
  --spice-button:rgb(var(--lux-metal-rgb));          --spice-rgb-button:var(--lux-metal-rgb);
  --spice-button-active:rgb(var(--lux-metal-high-rgb)); --spice-rgb-button-active:var(--lux-metal-high-rgb);
  --spice-selected-row:rgb(var(--lux-cream-rgb));    --spice-rgb-selected-row:var(--lux-cream-rgb);
  --spice-misc:rgb(var(--lux-muted-rgb));            --spice-rgb-misc:var(--lux-muted-rgb);
}

/* data-rooms-area is set by tagPanels(); Spotify's own class names are hashed. */
html[data-room] body,
html[data-room] [data-rooms-area="root"]{ background:transparent !important; }

/* The moving background fills the window; the page, both sidebars and the bottom bar float on it as glass.
   So do the buttons of the top bar, which has no sheet of its own: the background runs up to the corners. */
html[data-room] [data-rooms-area="root"]{ --panel-gap:14px !important; --now-playing-bar-height:84px; }
html[data-room] [data-rooms-area]:not([data-rooms-area="root"]){ --background-base:transparent; }
html[data-room] :is([data-rooms-area="main-view"], [data-rooms-area="left-sidebar"], [data-rooms-area="right-sidebar"], [data-rooms-area="now-playing-bar"]){
  --npb-shared-border-radius:26px;
  background-color:color-mix(in srgb, var(--lux-ground) calc(var(--veil, 34%) + var(--more, 0%)), transparent) !important;
  background-image:linear-gradient(180deg,
    color-mix(in srgb, var(--lux-cream) 15%, transparent) 0%,
    color-mix(in srgb, var(--lux-cream) 7%, transparent) 46%,
    color-mix(in srgb, var(--lux-cream) 4%, transparent) 100%) !important;
  border-radius:26px;
  box-shadow:0 2px 6px rgba(0,0,0,.28), 0 22px 44px -22px rgba(0,0,0,.6),
             inset 0 0 0 1px color-mix(in srgb, var(--lux-metal) 26%, transparent),
             inset 0 1px 0 color-mix(in srgb, var(--lux-metal-high) 34%, transparent);
}
html[data-room] [data-rooms-area="right-sidebar"]{ --more:12%; --clear:34%; }
/* Visibility: how much of the background comes through the panels. */
html[data-rooms-visible="subtle"]{ --veil:64%; --haze:30%; }
html[data-rooms-visible="high"]{ --veil:6%; --haze:-28%; }
/* Spotify stretches these two bars to the window's edge. */
html[data-room] [data-rooms-area="global-nav"]{ margin:calc(var(--rooms-lift, 1) * -1 * var(--panel-gap)) 0 calc(-1 * var(--panel-gap)) !important; height:76px; background:none !important; box-shadow:none !important; }
/* The list under the search field: solid, so the page never shows through it. */
html[data-room] [data-rooms-area="global-nav"] [role="listbox"] > *{ --background-elevated-highlight:color-mix(in srgb, var(--lux-ground) 82%, var(--lux-mid)); border-radius:20px; box-shadow:0 0 0 1px color-mix(in srgb, var(--lux-metal) 30%, transparent), 0 24px 60px -12px rgba(0,0,0,.8); }
html[data-room] [data-rooms-area="now-playing-bar"]{ margin:0 !important; padding:4px 10px; }
html[data-room] :is([data-rooms-area="left-sidebar"], [data-rooms-area="right-sidebar"]){ overflow:clip; overflow-clip-margin:14px; }
html[data-room] [data-rooms-area="main-view"]{ overflow:clip; }
/* The library's list ends where its glass ends, round corners included; only the drag handle beside it may stick out. */
html[data-room] [data-rooms-area="left-sidebar"] :is(.main-navBar-mainNav, .main-yourLibraryX-entryPoints),
html[data-room] [data-rooms-area="right-sidebar"] > :not([class*="LayoutResizer"]), html[data-room] [data-npv-root]{ border-radius:26px; overflow:clip; }
/* Spotify shades the ends of a row of cards with the page's solid colour. On glass that shows as a dark box. */
html[data-room] [data-rooms-area="main-view"] .search-searchCategory-contentArea::before, html[data-room] [data-rooms-area="main-view"] .search-searchCategory-contentArea::after{ display:none; }

html[data-room="liquid"] :is([data-rooms-area="main-view"], [data-rooms-area="left-sidebar"], [data-rooms-area="right-sidebar"], [data-rooms-area="now-playing-bar"]){
  background:linear-gradient(150deg, rgba(255,255,255,.07), transparent 34%, transparent 70%, rgba(255,255,255,.05)), color-mix(in srgb, var(--lux-ground) max(0%, calc(var(--clear, 0%) + var(--haze, 0%))), transparent) !important;
  box-shadow:0 18px 40px -20px rgba(0,0,0,.55), inset 1px 1px 0 rgba(255,255,255,.38), inset -1px -1px 0 rgba(255,255,255,.2), inset 0 0 14px rgba(255,255,255,.07); }

/* Playlist, album and artist pages: no coloured slab, a big rounded cover, a calm title. */
html[data-room] :is(.main-entityHeader-backgroundColor, .main-entityHeader-overlay, .main-actionBarBackground-background, .playlist-playlist-actionBarBackground-background){ background:none !important; }
/* An artist's photo lies behind the page. Spotify covers it with the artist's colour and a solid page;
   here it melts into the background instead, and leaves as the page scrolls. */
html[data-room] [data-testid="overscroll-background"], html[data-room] [data-testid="background-image"] + div::after{ display:none !important; }
html[data-room] div:has(> [data-testid="background-image"]){ -webkit-mask-image:linear-gradient(#000 55%, transparent); opacity:.4; animation:rooms-leave linear both; animation-timeline:--main-view-scroll; animation-range:0 34vh; }
@keyframes rooms-leave{ to{ opacity:0; } }
html[data-room] :is(.main-entityHeader-imageContainer, .main-entityHeader-imageContainerNew):not(.main-entityHeader-circle){ border-radius:26px; box-shadow:0 2px 6px rgba(0,0,0,.32), 0 26px 60px -22px rgba(0,0,0,.72); }
html[data-room] :is(.main-entityHeader-imageContainer, .main-entityHeader-imageContainerNew):not(.main-entityHeader-circle) :is(img, button, .main-entityHeader-image, .main-entityHeader-shadow){ border-radius:26px !important; box-shadow:none; }
html[data-room] .main-entityHeader-title h1{ font-size:calc(var(--rooms-name, 1) * clamp(34px, 4.4vw, 62px)) !important; font-weight:700; line-height:1.15 !important; }
/* The bar that stays on top while a page scrolls, and the column names under it: one sheet of smoked glass. */
html[data-room] :is(.main-topBar-background, .main-topBar-overlay){ border-radius:0; }
html[data-room] .main-topBar-background, html[data-room] .iPo4a2lbrsxW9Iedav3h.main-trackList-trackListHeader{
  background:color-mix(in srgb, var(--lux-ground) 58%, transparent) !important; -webkit-backdrop-filter:blur(22px) saturate(1.3); backdrop-filter:blur(22px) saturate(1.3); }
html[data-room] .iPo4a2lbrsxW9Iedav3h.main-trackList-trackListHeader{ box-shadow:none; border-bottom:1px solid color-mix(in srgb, var(--lux-metal) 26%, transparent); }
html[data-room] .main-topBar-overlay{ background:none; }

/* Song rows. */
html[data-room] .main-trackList-trackListRow{ border-radius:16px; }
html[data-room] .main-trackList-trackListRow:hover{ background-color:color-mix(in srgb, var(--lux-cream) 7%, transparent); }
html[data-room] .main-trackList-trackListRow[aria-selected="true"]{ background-color:color-mix(in srgb, var(--lux-cream) 11%, transparent); }
html[data-room] .main-trackList-rowImage{ border-radius:10px; }
html[data-room] .main-trackList-trackListHeader{ --background-highlight:color-mix(in srgb, var(--lux-ground) 90%, transparent); }

/* Library, search box, cards, Now Playing. */
html[data-room] .main-topBar-searchBar{ border-radius:17px !important; background:var(--rooms-pane) !important; box-shadow:var(--rooms-rim) !important; }
html[data-room] .main-globalNav-searchInputContainer:focus-within .main-topBar-searchBar{ box-shadow:inset 0 0 0 1.5px color-mix(in srgb, var(--lux-metal) 70%, transparent) !important; }
html[data-room] :is(.main-yourLibraryX-listItem, .main-yourLibraryX-libraryItemContainer) :is([role="button"], [role="group"], .main-yourLibraryX-listItemGroup){ border-radius:13px; }
html[data-room] [data-rooms-area="left-sidebar"] img:not([class*="circle" i]){ border-radius:10px; }
html[data-room] .main-card-card{ border-radius:18px; }
html[data-room] .main-card-imageContainer :is(img, div){ border-radius:13px; }
html[data-room] .main-nowPlayingWidget-coverArtContainer, html[data-room] .main-nowPlayingWidget-coverArt img{ border-radius:14px !important; }
/* Every box of the right bar (credits, queue, tours, the artist) takes its colour from these two. */
html[data-room] [data-npv-root]{ --section-background-base:color-mix(in srgb, var(--lux-cream) 8%, transparent) !important; --section-border-radius:18px !important; }
html[data-room] .main-nowPlayingView-section{ border-radius:18px; background-color:color-mix(in srgb, var(--lux-cream) 8%, transparent); }
html[data-room] .main-nowPlayingView-aboutArtist{ background:none; }
/* The bar at its top is clear at first and closes once you scroll, or the song's name would show through it. */
html[data-room] .main-nowPlayingView-headerContainerV2{ --background-base:color-mix(in srgb, var(--lux-ground) 78%, var(--lux-mid)) !important; }
/* Song, lyrics, what comes next, and then the rest (orderSide). Spotify keeps the lyrics in one box with the
   artist, credits and tours; the box steps aside, so that something can come between them. */
html[data-room] [data-rooms-order] > [data-rooms-loose]{ display:contents; }
html[data-room] [data-rooms-loose] > *{ order:3; }
html[data-room] [data-rooms-loose] > [data-rooms-at="1"]{ order:1; }
html[data-room] [data-rooms-order] > *{ order:3; }
html[data-room] [data-rooms-order] > [data-rooms-at="1"]{ order:1; }
html[data-room] [data-rooms-order] > [data-rooms-at="2"]{ order:2; }
html[data-room] .main-nowPlayingView-coverArtContainer :is(img, div){ border-radius:20px; }

/* Page headers fade into --background-base, which is see-through here, so fade the
   element itself. Home's header is grey by default; give it the album's colour. */
html[data-room] :is(.main-home-homeHeader, [data-testid="home-page"] > div:first-child:not(.contentSpacing):empty){
  background:linear-gradient(color-mix(in srgb, var(--lux-mid) calc(var(--veil, 34%) + 21%), transparent), transparent) !important; }
html[data-room] .main-home-filterChipsSection{ --background-base:var(--lux-ground) !important; }

/* The glow behind the Now Playing sidebar is part of our canvas. Spicy Lyrics
   paints its own there, in the cover's raw colours; ours shows instead. */
html[data-room][data-rooms-side] [data-rooms-area="right-sidebar"]{ background:linear-gradient(color-mix(in srgb, var(--lux-cream) 9%, transparent), transparent 60%), color-mix(in srgb, var(--lux-ground) calc(var(--veil, 34%) + 6%), transparent) !important; }
html[data-room][data-rooms-side] aside.spicy-dynamic-bg-in-this{ background:transparent !important; }
html[data-room][data-rooms-side] aside.spicy-dynamic-bg-in-this > .spicy-dynamic-bg{ visibility:hidden !important; }

/* Buttons: Reelist's polished metal, and dark glass with a metal edge. */
html[data-room]{ --rooms-shine:linear-gradient(135deg, color-mix(in srgb, var(--lux-metal-low) 80%, var(--lux-metal)), color-mix(in srgb, var(--lux-metal) 88%, var(--lux-metal-low)) 40%, color-mix(in srgb, var(--lux-metal) 45%, var(--lux-metal-high)) 52%, color-mix(in srgb, var(--lux-metal) 88%, var(--lux-metal-low)) 62%, color-mix(in srgb, var(--lux-metal-low) 80%, var(--lux-metal))); }
html[data-room] :is([class*="button-primary__inner"], [data-testid="control-button-playpause"]:not(:has([class*="button-primary__inner"])), .rooms-open, .rooms-row button[aria-pressed="true"]){
  background:var(--rooms-shine) !important; color:#191203 !important;
  box-shadow:0 6px 20px -9px var(--lux-metal), inset 0 1px 0 rgba(255,255,255,.5), inset 0 -1px 0 rgba(0,0,0,.28) !important; }
/* The same buttons as clear or smoked glass, tinted by the cover. */
html[data-room]:is([data-rooms-buttons="glass"], [data-rooms-buttons="dark"]) :is([class*="button-primary__inner"], [data-testid="control-button-playpause"]:not(:has([class*="button-primary__inner"])), .rooms-open, .rooms-row button[aria-pressed="true"]){
  --tint:color-mix(in srgb, var(--lux-metal) 46%, transparent); --shade:color-mix(in srgb, var(--lux-metal) 20%, transparent); color:var(--lux-cream) !important;
  background:linear-gradient(150deg, color-mix(in srgb, var(--lux-metal-high) 34%, transparent), transparent 46%), linear-gradient(var(--tint), var(--shade)) !important;
  box-shadow:inset 0 1px 0 color-mix(in srgb, var(--lux-cream) 55%, transparent), inset 0 0 0 1px color-mix(in srgb, var(--lux-metal-high) 34%, transparent), 0 8px 22px -12px rgba(0,0,0,.7) !important; }
html[data-room][data-rooms-buttons="dark"] :is([class*="button-primary__inner"], [data-testid="control-button-playpause"], .rooms-open, .rooms-row button[aria-pressed="true"]){
  --tint:color-mix(in srgb, var(--lux-ground) 45%, rgba(0,0,0,.55)); --shade:color-mix(in srgb, var(--lux-metal) 26%, rgba(0,0,0,.4)); }
html[data-room] .rooms-row button[aria-pressed="true"]{ border:1px solid var(--lux-metal-high) !important; font-weight:700; }
/* The mouse pointer, only in our full screen: a petal, a heart or a soft light (setCursor). */
html[data-rooms-player] *{ cursor:var(--rooms-cursor, auto) !important; }
html[data-rooms-player][data-rooms-idle]:root:root *{ cursor:none !important; }
html[data-room] :is(.main-globalNav-navLink, [data-rooms-area] [role="checkbox"][aria-checked="false"]:not(input) > span){
  color:var(--lux-cream); border:1px solid color-mix(in srgb, var(--lux-metal) 34%, transparent);
  background:linear-gradient(180deg, color-mix(in srgb, var(--lux-cream) 9%, transparent), transparent 52%), linear-gradient(160deg, color-mix(in srgb, var(--lux-deep) 88%, black), color-mix(in srgb, var(--lux-ground) 92%, black));
  box-shadow:inset 0 1px 0 color-mix(in srgb, var(--lux-metal-high) 30%, transparent), 0 2px 8px rgba(0,0,0,.4); }
/* Every button of the top bar is a piece of glass, like the search field between them. */
html[data-room]{ --rooms-pane:linear-gradient(150deg, color-mix(in srgb, var(--lux-cream) 24%, transparent), color-mix(in srgb, var(--lux-cream) 9%, transparent) 55%), color-mix(in srgb, var(--lux-ground) 46%, transparent);
  --rooms-rim:inset 0 1px 0 color-mix(in srgb, var(--lux-cream) 42%, transparent), inset 0 0 0 1px color-mix(in srgb, var(--lux-cream) 17%, transparent), 0 8px 20px -12px rgba(0,0,0,.75); }
html[data-room] [data-rooms-area="global-nav"] :is(button, a[role="button"]):not([role="listbox"] *, .main-topBar-searchBar *, .main-globalNav-searchInputContainer *, form *){
  color:var(--lux-cream) !important; border-color:transparent !important; background:var(--rooms-pane) !important; box-shadow:var(--rooms-rim) !important; opacity:1; transition:filter .2s; }
html[data-room] [data-rooms-area="global-nav"] :is(button, a[role="button"]):not([role="listbox"] *, .main-topBar-searchBar *, .main-globalNav-searchInputContainer *, form *):hover{ filter:brightness(1.25); }
/* Those with only an icon are all the same size. */
html[data-room] [data-rooms-area="global-nav"] :is(button, a[role="button"]):has(> svg:only-child):not([role="listbox"] *, .main-topBar-searchBar *, .main-globalNav-searchInputContainer *, form *, .main-globalNav-navLink){
  display:inline-flex; align-items:center; justify-content:center; width:40px; height:40px; min-width:40px; min-height:40px; margin:0 3px; padding:0; border-radius:14px; }
html[data-room] .main-globalNav-navLink{ border-radius:17px !important; }
html[data-room] [data-rooms-area="global-nav"] button:disabled{ filter:opacity(.55); }
/* Spotify lays a half-black sheet under the window's own three buttons. Lighter by as much, that corner looks like the rest. */
#rooms-corner{ display:none; position:fixed; top:0; right:0; z-index:9000; width:var(--rooms-corner, 0px); height:63px; pointer-events:none; -webkit-backdrop-filter:brightness(2.12); backdrop-filter:brightness(2.12); }
html[data-room]:not([data-rooms-player]) #rooms-corner{ display:flex; align-items:center; justify-content:space-around; }
/* Windows draws the three signs on top; a pane of glass lies under each. It passes through that half-black sheet, so it is twice as bright. */
#rooms-corner i{ width:27.5%; aspect-ratio:1; border-radius:32%; background:linear-gradient(150deg, color-mix(in srgb, var(--lux-cream) 46%, transparent), color-mix(in srgb, var(--lux-cream) 20%, transparent) 60%); box-shadow:inset 0 1px 0 color-mix(in srgb, var(--lux-cream) 80%, transparent), inset 0 0 0 1px color-mix(in srgb, var(--lux-cream) 36%, transparent); }
/* Options wear the same glass as the buttons on the album. */
html[data-room] .rooms-row button[aria-pressed="false"]{ color:var(--lux-cream); border:1px solid transparent;
  background:linear-gradient(150deg, color-mix(in srgb, var(--lux-cream) 20%, transparent), color-mix(in srgb, var(--lux-metal) 10%, transparent) 60%), color-mix(in srgb, var(--lux-ground) 58%, transparent);
  box-shadow:inset 0 1px 0 color-mix(in srgb, var(--lux-cream) 38%, transparent), inset 0 0 0 1px color-mix(in srgb, var(--lux-cream) 13%, transparent), 0 10px 26px -14px rgba(0,0,0,.8); }
html[data-room] .rooms-row button[aria-pressed="false"]:hover{ color:var(--lux-metal-high); border-color:color-mix(in srgb, var(--lux-metal) 62%, transparent); }

html[data-room="liquid"] :is(.rooms-row button[aria-pressed="false"], .main-globalNav-navLink, .main-topBar-searchBar, [data-rooms-area] [role="checkbox"][aria-checked="false"]:not(input) > span){
  background:linear-gradient(150deg, rgba(255,255,255,.16), rgba(255,255,255,.04) 45%, rgba(255,255,255,.09)) !important; border-color:transparent;
  box-shadow:inset 1px 1px 0 rgba(255,255,255,.42), inset -1px -1px 0 rgba(255,255,255,.2), 0 6px 16px -8px rgba(0,0,0,.5) !important; }

/* ---- fonts ---- */
html[data-rooms-font]{
  --rooms-rest:SpotifyMixUI-Arab, SpotifyMixUI-Cyrl, SpotifyMixUI-Grek, SpotifyMixUI-Hebr, SpotifyMixUI-Thai, DevanagariFallback, var(--fallback-fonts, sans-serif);
  --encore-title-font-stack:var(--rooms-display), SpotifyMixUITitle, var(--rooms-rest);
  --encore-variable-font-stack:var(--rooms-display), SpotifyMixUITitleVariable, var(--rooms-rest);
  --encore-body-font-stack:var(--rooms-body), SpotifyMixUI, var(--rooms-rest);
}

html[data-rooms-font] :is(h1, h2, h3, [data-testid="context-item-info-title"], [data-testid="entityTitle"]){ font-family:var(--encore-title-font-stack) !important; }

/* The song's name and the headings in Spotify's own pages, at the same apparent size. */
html[data-rooms-font] :is([data-testid="context-item-info-title"], [data-rooms-area] :is(h1, h2, h3)):not(.main-entityHeader-title *){ font-size-adjust:var(--rooms-adjust, none); }

/* Room at the sides for swashes; the FIT table handles height. */
html[data-rooms-font] .main-entityHeader-title{ padding-inline:.3em; margin-inline:-.3em; }

/* ---- settings: on Home, in the pop-up, and inside the player ---- */
.rooms-settings{ color:var(--spice-text); font-family:var(--encore-body-font-stack, sans-serif); }
.rooms-settings{ display:grid; grid-template-columns:200px minmax(0, 1fr); height:100%; }
html .rooms-settings.rooms-settings :is(h2, h3){ margin:0; font:700 22px var(--encore-body-font-stack, sans-serif) !important; color:var(--spice-text); }
html .rooms-settings.rooms-settings h3{ margin:20px 0 8px 4px; font-size:13px !important; }
.rooms-settings section:first-child h3{ margin-top:4px !important; }
.rooms-main{ display:flex; flex-direction:column; min-width:0; min-height:0; }
.rooms-main header{ display:flex; align-items:center; gap:8px; padding:20px 20px 12px 26px; }
.rooms-main header h2{ margin-right:auto !important; }
.rooms-main header .rooms-icon{ background:rgba(var(--spice-rgb-text), .1); }
.rooms-body{ flex:1; min-height:0; overflow-y:auto; padding:0 20px 24px 26px; scrollbar-width:thin; }
.rooms-card{ border-radius:14px; background:rgba(var(--spice-rgb-text), .055); box-shadow:inset 0 0 0 1px rgba(var(--spice-rgb-text), .13); }
.rooms-item{ display:flex; align-items:center; justify-content:space-between; gap:12px 24px; padding:15px 16px; }
.rooms-item + .rooms-item{ border-top:1px solid rgba(var(--spice-rgb-text), .1); }
.rooms-item.wide{ display:block; }
.rooms-item.wide[hidden]{ display:none; }
.rooms-item.wide > :last-child{ margin-top:13px; }
.rooms-item b{ font-size:14px; font-weight:600; }
.rooms-item p{ margin:3px 0 0; font-size:12.5px; line-height:1.4; color:var(--spice-subtext); }
.rooms-item:not(.wide) > :last-child{ flex:none; }
.rooms-swatches{ display:flex; }
.rooms-row.ways{ display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); align-items:stretch; }
.rooms-row.ways button{ display:flex; flex-direction:column; align-items:flex-start; gap:8px; padding:14px; text-align:left; line-height:1.4; }
.rooms-row.ways button > span:last-child{ font-size:12px; font-weight:400; opacity:.86; }
.rooms-swatches{ padding-left:7px; }
.rooms-swatches i{ width:26px; height:26px; margin-left:-7px; border-radius:50%; box-shadow:0 0 0 2px rgba(var(--spice-rgb-text), .5), 0 4px 10px rgba(0,0,0,.4); }
.rooms-switch{ width:44px; height:26px; padding:3px; border:0; border-radius:13px; cursor:pointer; background:rgba(0,0,0,.4); box-shadow:inset 0 0 0 1px rgba(var(--spice-rgb-text), .22); transition:background .2s; }
.rooms-switch::before{ content:''; display:block; width:20px; height:20px; border-radius:50%; background:var(--spice-text); opacity:.7; transition:transform .2s; }
.rooms-switch[aria-pressed="true"]{ background:var(--spice-button); }
.rooms-switch[aria-pressed="true"]::before{ transform:translateX(18px); opacity:1; }
.rooms-row{ display:flex; flex-wrap:wrap; gap:8px; }
.rooms-row button{ font:inherit; font-size:13px; padding:9px 14px; border-radius:12px; cursor:pointer;
  color:var(--spice-text); background:rgba(var(--spice-rgb-text), .08);
  border:1px solid rgba(var(--spice-rgb-text), .18); }
.rooms-row button[data-kind="font"]{ font-size:17px; padding:7px 14px; }
.rooms-row button:hover{ background:rgba(var(--spice-rgb-text), .16); }
.rooms-row button[aria-pressed="true"]{ background:var(--spice-button); border-color:transparent; color:#140d03; }
.rooms-tabs{ display:flex; flex-direction:column; gap:3px; padding:20px 12px; background:rgba(0,0,0,.2); border-right:1px solid rgba(var(--spice-rgb-text), .1); }
.rooms-tabs small{ padding-left:12px; font-size:12px; font-weight:600; color:var(--spice-subtext); }
.rooms-logo svg{ display:block; height:38px; }
.rooms-tabs .rooms-logo{ padding:2px 0 6px 11px; }
.rooms-tabs .rooms-logo + h2{ font-size:15px !important; opacity:.75; }
#rooms-tour .rooms-logo{ display:grid; place-items:center; margin:16px 0 14px; }
#rooms-tour .rooms-logo svg{ height:104px; }
.rooms-tabs h2{ margin:2px 0 14px 12px !important; }
.rooms-tabs button{ display:flex; align-items:center; gap:12px; padding:10px 12px; border:0; border-radius:10px; background:none; color:var(--spice-subtext); font:inherit; font-size:14px; font-weight:500; cursor:pointer; }
.rooms-tabs button:hover{ color:var(--spice-text); }
.rooms-tabs button[aria-selected="true"]{ color:var(--spice-text); background:rgba(var(--spice-rgb-text), .13); }
.rooms-sync{ display:flex; align-items:center; gap:12px; font-size:13px; color:var(--spice-subtext); }
.rooms-sync input{ flex:1; accent-color:var(--spice-button); }
#rooms-popup{ position:fixed; inset:0; margin:auto; height:min(640px, calc(100vh - 80px)); z-index:10001; width:min(900px, calc(100vw - 32px)); -webkit-app-region:no-drag;
  overflow:hidden; animation:rooms-pop .28s cubic-bezier(.2, 1.2, .4, 1); transition:background .3s, box-shadow .3s; box-sizing:border-box; border-radius:18px;
  background:linear-gradient(180deg, color-mix(in srgb, var(--spice-text) 8%, transparent), transparent 46%), var(--spice-main); box-shadow:0 0 0 200vmax rgba(0,0,0,.34), 0 20px 60px rgba(0,0,0,.6), inset 0 0 0 1px rgba(var(--spice-rgb-text), .12); }
@keyframes rooms-pop{ from{ opacity:0; transform:translateY(14px) scale(.95); } }
@keyframes rooms-peek{ 8%, 90%{ opacity:.02; } }
/* While an option is tried out, the window steps back so the app shows. */
#rooms-popup.trying{ background:color-mix(in srgb, var(--spice-main) 45%, transparent); box-shadow:inset 0 0 0 1px rgba(var(--spice-rgb-text), .16); }
/* "See the app": the window is gone for five seconds, or until the mouse leaves. */
#rooms-popup:has(.rooms-peek:hover){ animation:rooms-peek 5s; }
/* The walkthrough of a new install: a card beside the thing it speaks of, which pulses. */
#rooms-tour{ position:fixed; z-index:10002; width:min(440px, calc(100vw - 32px)); box-sizing:border-box; padding:20px 22px 16px; border-radius:20px; color:var(--spice-text); font-family:var(--encore-body-font-stack, sans-serif); -webkit-app-region:no-drag;
  animation:rooms-pop .28s cubic-bezier(.2, 1.2, .4, 1); background:linear-gradient(180deg, color-mix(in srgb, var(--spice-text) 8%, transparent), transparent 46%), var(--spice-main); box-shadow:0 20px 60px rgba(0,0,0,.6), inset 0 0 0 1px rgba(var(--spice-rgb-text), .16); }
#rooms-tour .done{ height:3px; margin:8px 0 12px; border-radius:2px; background:rgba(var(--spice-rgb-text), .14); }
#rooms-tour .done i{ display:block; height:100%; border-radius:2px; background:var(--spice-button); }
#rooms-tour small{ font-size:12px; color:var(--spice-subtext); }
html #rooms-tour#rooms-tour h2{ margin:4px 0 8px; font:700 20px var(--encore-body-font-stack, sans-serif) !important; }
#rooms-tour ul{ margin:0; padding:0 0 0 18px; list-style:disc; font-size:13.5px; line-height:1.5; }
#rooms-tour li + li{ margin-top:5px; }
#rooms-tour .rooms-row{ margin-top:16px; }
#rooms-tour .rooms-row :first-child{ margin-right:auto; }
.rooms-here.rooms-here{ border-radius:14px; animation:rooms-here 1.4s ease-out infinite; }
@keyframes rooms-here{ from{ outline:3px solid var(--spice-text); outline-offset:1px; } to{ outline:3px solid transparent; outline-offset:12px; } }
#rooms-topbar{ display:inline-flex; -webkit-app-region:no-drag; }
.rooms-icon{ display:inline-flex; align-items:center; justify-content:center; width:32px; height:32px; flex:none;
  padding:0; border:0; border-radius:50%; cursor:pointer; background:none; color:var(--spice-subtext); }
.rooms-icon:hover{ color:var(--spice-text); }
#rooms-buttons [aria-pressed="true"]{ outline:1.5px solid var(--spice-button-active); outline-offset:1px; }
.rooms-open{ display:inline-flex; align-items:center; gap:6px; height:28px; margin:0 8px 0 4px; padding:0 12px; flex:none;
  border:0; border-radius:14px; cursor:pointer; font:700 12px var(--encore-body-font-stack, sans-serif);
  color:#140d03; background:var(--spice-button); }
.rooms-open:hover{ filter:brightness(1.12); }
:is(.rooms-row button, .rooms-tabs button, .rooms-switch, .rooms-icon, .rooms-open, #rooms-player button):focus-visible{
  outline:2px solid var(--spice-text); outline-offset:2px; }

/* ---- full-screen player ---- */
html[data-rooms-player] #rooms-ambient{ z-index:9998; }
#rooms-player{ position:fixed; inset:0; z-index:9999; box-sizing:border-box; padding:5vh 5vw; color:var(--lux-cream);
  display:grid; grid-template-columns:minmax(0, 5fr) minmax(0, 7fr); gap:5vw; align-items:center;
  font-family:var(--encore-body-font-stack, sans-serif); -webkit-app-region:no-drag; font-synthesis:weight; }
html:not([data-room]) #rooms-player{ background:var(--lux-ground); }
#rooms-player.no-lyrics:not(.queue){ grid-template-columns:minmax(0, 1fr); justify-items:center; text-align:center; }
#rooms-player .side{ width:min(100%, 62vh); justify-self:center; text-align:center; }
#rooms-player .art{ position:relative; }
#rooms-player .cover{ display:block; width:100%; aspect-ratio:1; object-fit:cover; border-radius:16px;
  background:var(--lux-deep); box-shadow:0 30px 80px -20px rgba(0,0,0,.7); }
/* Everything one can press lies on the cover, and only while the mouse moves. */
#rooms-player .over{ position:absolute; inset:0; border-radius:16px; transition:opacity .35s;
  background:linear-gradient(rgba(0,0,0,.5), rgba(0,0,0,.16) 34%, rgba(0,0,0,.16) 60%, rgba(0,0,0,.66)); }
html[data-rooms-idle] #rooms-player:not(:has(.over :focus-visible)) .over{ opacity:0; pointer-events:none; }
#rooms-player button{ color:var(--lux-cream); }
#rooms-player .over .rooms-icon{ width:44px; height:44px; transition:background .2s, transform .2s; }
#rooms-player .over .rooms-icon svg{ width:20px; height:20px; filter:drop-shadow(0 1px 3px rgba(0,0,0,.55)); }
#rooms-player .over .rooms-icon:hover{ background:color-mix(in srgb, var(--lux-cream) 16%, transparent); transform:scale(1.06); }
#rooms-player .tune, #rooms-player .over .play{ background:linear-gradient(150deg, color-mix(in srgb, var(--lux-cream) 20%, transparent), color-mix(in srgb, var(--lux-metal) 10%, transparent) 60%), color-mix(in srgb, var(--lux-ground) 58%, transparent);
  box-shadow:inset 0 1px 0 color-mix(in srgb, var(--lux-cream) 38%, transparent), inset 0 0 0 1px color-mix(in srgb, var(--lux-cream) 13%, transparent), 0 10px 26px -14px rgba(0,0,0,.8); }
#rooms-player .tune{ position:absolute; top:4.5%; right:4.5%; display:flex; gap:2px; padding:3px; border-radius:26px; }
#rooms-player .controls{ position:absolute; bottom:5%; left:0; right:0; display:flex; justify-content:center; align-items:center; gap:clamp(6px, 1vw, 20px); }
#rooms-player .loud{ position:absolute; right:4.5%; top:24%; height:42%; display:flex; flex-direction:column; align-items:center; gap:4px; }
#rooms-player .over .play{ width:70px; height:70px; }
#rooms-player .over .play svg{ width:26px; height:26px; }
#rooms-player .over [aria-pressed="false"]{ opacity:.66; }
#rooms-player .over [aria-pressed="true"]{ color:var(--lux-metal-high); position:relative; }
#rooms-player .over [aria-pressed="true"]::after{ content:''; position:absolute; bottom:5px; width:4px; height:4px; border-radius:50%; background:currentColor; }
#rooms-player .over [data-one]::after{ content:'1'; width:auto; height:auto; bottom:1px; background:none; font:700 11px/1 sans-serif; }
/* Bars: thick, filled up to --v. */
:is(#rooms-player, #rooms-mini) input[type=range]{ -webkit-appearance:none; appearance:none; flex:1; min-width:0; height:14px; margin:0; border-radius:7px;
  background:linear-gradient(90deg, var(--lux-cream) var(--v, 0%), color-mix(in srgb, var(--lux-cream) 18%, transparent) var(--v, 0%)); box-shadow:inset 0 0 0 1px color-mix(in srgb, var(--lux-cream) 22%, transparent); }
#rooms-player .loud input[type=range]{ writing-mode:vertical-lr; direction:rtl; width:14px; height:auto; min-height:0; background-image:linear-gradient(0deg, var(--lux-cream) var(--v, 0%), color-mix(in srgb, var(--lux-cream) 18%, transparent) var(--v, 0%)); }
:is(#rooms-player, #rooms-mini) input[type=range]::-webkit-slider-thumb{ -webkit-appearance:none; width:14px; height:14px; border-radius:50%; background:transparent; }
:is(#rooms-player, #rooms-mini) input[type=range]:focus-visible{ outline:2px solid var(--lux-metal-high); outline-offset:3px; }
#rooms-player .times{ display:flex; align-items:center; gap:14px; margin:20px 0 14px; font-size:clamp(14px, 1.050vw, 22px); color:var(--lux-muted); font-variant-numeric:tabular-nums; }
#rooms-player h1{ margin:0 0 4px; font-family:'Rooms Scripts', var(--encore-title-font-stack, sans-serif); font-weight:700; letter-spacing:.005em;
  font-size:calc(var(--rooms-name, 1) * clamp(26px, 2.5vw, 54px)); line-height:1.2; overflow-wrap:break-word; text-wrap:balance; }
#rooms-player h1.long{ font-size:calc(var(--rooms-name, 1) * clamp(22px, 2.1vw, 40px)); }
#rooms-player .artist{ margin:0; font-size:clamp(18px, 1.6vw, 32px); color:var(--lux-muted); }
#rooms-player .next{ display:none; grid-column:-2; max-height:78vh; overflow-y:auto; scrollbar-width:none; }
#rooms-player.queue .next{ display:block; }
#rooms-player.queue .words{ display:none; }
#rooms-player .next h2{ margin:0 0 14px; font:600 clamp(24px, 2.2vw, 44px) var(--encore-title-font-stack, sans-serif); }
#rooms-player .next button{ display:flex; align-items:center; gap:16px; width:100%; padding:9px 12px; border:0; border-radius:14px; background:none; font:inherit; font-size:clamp(17px, 1.4vw, 28px); text-align:left; }
#rooms-player .next button:hover{ background:color-mix(in srgb, var(--lux-cream) 10%, transparent); }
#rooms-player .next img{ width:3.6em; height:3.6em; border-radius:9px; object-fit:cover; background:var(--lux-deep); }
#rooms-player .next small{ display:block; margin-top:2px; font-size:.82em; color:var(--lux-muted); }
/* Five or six lines from the top of the window to the bottom. The side padding is room for the word that swells. */
#rooms-player .words{ height:100vh; margin:-5vh -3vw; overflow-y:auto; scrollbar-width:none; padding:42vh 3vw 50vh; box-sizing:border-box;
  -webkit-mask:linear-gradient(transparent 2%, #000 20%, #000 80%, transparent 98%); }
#rooms-player .words.plain{ padding-top:16vh; }
:is(#rooms-player, #rooms-npv, #rooms-mini) .words::-webkit-scrollbar{ display:none; }
:is(#rooms-player, #rooms-npv, #rooms-mini) .words p{ margin:0 0 .95em; word-spacing:.07em; font-family:'Rooms Scripts', var(--encore-title-font-stack, sans-serif); font-weight:700;
  font-size:calc(var(--rooms-lyric, 1) * clamp(28px, min(3.3vw, 6vh), 96px)); line-height:1.3; opacity:.32; transition:opacity .25s ease; }
:is(#rooms-player, #rooms-npv, #rooms-mini) .words p{ -webkit-text-stroke:.024em; }
/* Lyrics in their own script: a little smaller and lighter, so they match the Latin ones. */
:is(#rooms-player, #rooms-npv, #rooms-mini) .words.native{ --rooms-lyric:.86; }
:is(#rooms-player, #rooms-npv, #rooms-mini) .words.native p{ font-weight:600; line-height:1.45; -webkit-text-stroke:0; }
:is(#rooms-player, #rooms-npv, #rooms-mini) .words p{ text-align:left; }
:is(#rooms-player, #rooms-npv, #rooms-mini) .words p:dir(rtl){ --way:270deg; }      /* Urdu reads, and lights up, from the right */
#rooms-player .script{ width:auto; min-width:34px; padding:0 9px; font:700 13px/1 'Rooms Scripts', var(--encore-body-font-stack, sans-serif); }
#rooms-player .script[hidden]{ display:none; }
#rooms-player.page .script{ position:absolute; right:20px; top:18px; z-index:2; height:34px; border-radius:17px; background:rgba(0,0,0,.28); }
/* Handwriting: thin strokes, no artificial bold. */
html[data-rooms-hand] :is(#rooms-player :is(.words p, h1), :is(#rooms-npv, #rooms-mini) .words p){ font-weight:400; }
html[data-rooms-hand] :is(#rooms-player, #rooms-npv, #rooms-mini) .words p{ -webkit-text-stroke:.008em; }
:is(#rooms-player, #rooms-npv, #rooms-mini) .words p[data-at]{ cursor:pointer; }
:is(#rooms-player, #rooms-npv, #rooms-mini) .words p[data-at]:hover{ opacity:.6; }
:is(#rooms-player, #rooms-npv, #rooms-mini) .words p.on, :is(#rooms-player, #rooms-npv, #rooms-mini) .words.plain p{ opacity:1; }
/* --p runs from 0 to 1 as a word is sung: light passes through the letters with
   a bright metal edge. The glow is painted by sparkle(): a CSS filter stalls the app. The padding keeps tails and
   swashes inside the painted area; the margin takes it back out of the layout. */
:is(#rooms-player, #rooms-npv, #rooms-mini) .words span{ display:inline-block; font-family:inherit; padding:.4em .3em; margin:-.4em -.3em; transition:transform .45s cubic-bezier(.3, 1.3, .5, 1); }
:is(#rooms-player, #rooms-npv, #rooms-mini) .words p.on span.now{ transform:scale(1.07); transition-duration:.22s; }
:is(#rooms-player, #rooms-npv, #rooms-mini) .words p.on span{ color:transparent; -webkit-background-clip:text; background-clip:text; --at:calc(var(--p, 0) * 150%);
  background-image:linear-gradient(var(--way, 90deg), var(--lux-cream) calc(var(--at) - 50%), var(--lux-metal-high) calc(var(--at) - 22%), color-mix(in srgb, var(--lux-cream) 36%, transparent) var(--at)); }
#rooms-player .sparks{ position:absolute; inset:0; width:100%; height:100%; pointer-events:none; z-index:1; }
#rooms-player .words.plain p{ font-size:clamp(22px, 2.3vw, 42px); }
html[data-rooms-cover="right"] #rooms-player:is(:not(.no-lyrics), .queue){ grid-template-columns:minmax(0, 7fr) minmax(0, 5fr); }
html[data-rooms-cover="right"] #rooms-player .side{ order:2; }
html[data-rooms-cover="right"] #rooms-player .next{ grid-column:1; }
/* Lyrics put away in full screen: the album alone, in the middle. */
#rooms-player.no-lyrics:not(.page) .words{ display:none; }
/* The same lyrics in the Now Playing sidebar, in the card where Spotify keeps its own. */
html[data-room] [data-rooms-card]{ background-color:color-mix(in srgb, var(--lux-cream) 7%, transparent) !important; }
[data-rooms-card="on"]{ max-height:none !important; }
/* Spotify's heading, lines and "Show more" give way to ours. */
[data-rooms-card="on"] > :not(#rooms-npv), #rooms-npv.no-lyrics{ display:none !important; }
/* Spicy Lyrics has a card of its own there: ours lies in it, in the chosen font. Without ours, its lyrics get the font. */
html[data-rooms-font] #SpicyLyricsNPVCard .CardBody *{ font-family:'Rooms Scripts', var(--encore-title-font-stack) !important; }
#SpicyLyricsNPVCard .CardBody[data-rooms-card]{ background:none !important; max-height:none !important; }
#SpicyLyricsNPVCard .CardBody[data-rooms-card="on"] > :not(#rooms-npv){ visibility:hidden !important; opacity:0 !important; }
#SpicyLyricsNPVCard:has(> [data-rooms-card="on"]) .CardControls > :not(#NPVCardExpand, #NPVCardMaximize, #NPVCardToggle){ display:none; }
#rooms-npv{ position:relative; flex:none; margin:-16px; color:var(--lux-cream); font-synthesis:weight; }
#rooms-npv .words{ height:330px; overflow-y:auto; scrollbar-width:none; padding:90px 22px 190px; box-sizing:border-box; -webkit-mask:linear-gradient(transparent, #000 14%, #000 80%, transparent); }
#rooms-npv .words.plain{ padding-top:30px; }
#SpicyLyricsNPVCard #rooms-npv{ position:absolute; inset:0; z-index:1; margin:0; display:flex; flex-direction:column; }
#SpicyLyricsNPVCard #rooms-npv .words{ height:auto; flex:1; min-height:0; padding:40px 18px 200px; }
#rooms-npv .words p{ font-size:calc(var(--rooms-lyric, 1) * 25px); margin-bottom:.7em; }
#rooms-npv .sparks{ position:absolute; inset:0; width:100%; height:100%; pointer-events:none; }
/* Its heading: the word, and beside it a glass button for each thing it can do. */
#rooms-npv .where{ position:relative; z-index:2; display:flex; align-items:center; gap:8px; padding:14px 14px 6px 18px; }
#rooms-npv .where > span{ flex:1; min-width:0; font-size:15px; font-weight:700; }
#SpicyLyricsNPVCard #rooms-npv .where > span{ visibility:hidden; }
#rooms-npv .where button{ width:34px; height:34px; border-radius:12px; color:var(--lux-cream); background:var(--rooms-pane); box-shadow:var(--rooms-rim); transition:filter .2s; }
#rooms-npv .where button:hover{ filter:brightness(1.3); }
#rooms-npv .script{ width:auto; min-width:34px; padding:0 9px; font:700 12px/1 'Rooms Scripts', var(--encore-body-font-stack, sans-serif); }
:is(#rooms-npv, #rooms-mini) .script[hidden]{ display:none; }
#rooms-npv .fold svg{ transition:transform .25s; }
#rooms-npv.folded .fold svg{ transform:rotate(180deg); }
/* Folded, or open in the centre: only the heading stays, and nothing moves twice. */
#rooms-npv.folded :is(.words, .sparks, .script), html[data-rooms-page] #rooms-npv :is(.words, .sparks, .script, .fold){ display:none; }
#rooms-npv.folded .where, html[data-rooms-page] #rooms-npv .where{ padding-bottom:14px; }
#SpicyLyricsNPVCard .CardBody[data-rooms-card="on"]:has(> .folded), html[data-rooms-page] #SpicyLyricsNPVCard .CardBody[data-rooms-card="on"]{ height:62px !important; min-height:0 !important; flex:none !important; }
html[data-rooms-page] #rooms-npv .centre{ color:var(--lux-metal-high); }
/* The same lyrics in place of the page, between Spotify's panels (place() sets the box). */
html[data-rooms-page] [data-rooms-area="main-view"] > *{ visibility:hidden !important; }
#rooms-player.page{ inset:auto; z-index:50; padding:0; border-radius:26px; overflow:hidden; grid-template-columns:minmax(0, 1fr) !important; justify-items:stretch; text-align:left; }
#rooms-player.page :is(.side, .next){ display:none; }
#rooms-player.page .sparks{ position:fixed; width:100vw; height:100vh; }
#rooms-player.page .words{ height:var(--h); margin:0; padding:calc(var(--h) * .4) 6% calc(var(--h) * .5); }
#rooms-player.page .words p{ font-size:calc(var(--rooms-lyric, 1) * clamp(24px, min(var(--w) * .056, var(--h) * .085), 80px)); }
#rooms-player.page .words.plain{ padding-top:calc(var(--h) * .16); }
#rooms-player.page .words.plain p{ font-size:clamp(20px, calc(var(--w) * .034), 40px); }
/* ---- the pop-out: a small window of its own that stays on top ---- */
html[data-rooms-mini], html[data-rooms-mini] body{ height:100%; margin:0; overflow:hidden; background:var(--lux-ground) !important; }
/* The album with the song's name under it, and the lyrics beside it, or under it in a tall window. The text keeps its size:
   a larger window shows more of it. --s: the side of the album's part, --t: the album, --a and --b: the edges of the lyrics. */
#rooms-mini{ --s:min(100vh, 44vw, 380px); --t:min(var(--s) * .76, var(--s) - 58px); --a:calc(var(--s) * .95); --b:16px; position:fixed; inset:0; cursor:grab; color:var(--lux-cream); font-family:var(--encore-body-font-stack, 'Segoe UI', sans-serif); font-synthesis:weight; user-select:none; touch-action:none; }
html[data-rooms-cover="right"] #rooms-mini{ --a:16px; --b:calc(var(--s) * .95); }
#rooms-mini.dragged{ cursor:grabbing; }
#rooms-mini[data-native]{ -webkit-app-region:drag; }              /* only where the page may not move its window itself */
#rooms-mini[data-native] :is(.art, .next, .words.plain){ -webkit-app-region:no-drag; }
#rooms-mini .glass{ position:fixed; inset:0; width:100%; height:100%; z-index:-1; transform:scaleY(-1); }
#rooms-mini .art{ position:absolute; z-index:2; left:calc(var(--s) * .46 - var(--t) / 2); top:calc(50vh - var(--t) / 2 - 21px); width:var(--t); height:var(--t); transition:left .25s, right .25s, top .25s, width .25s, height .25s; }
#rooms-mini .cover{ display:block; width:100%; height:100%; object-fit:cover; border-radius:12px; background:var(--lux-deep); box-shadow:0 8px 24px -4px rgba(0,0,0,.6); }
#rooms-mini .name{ position:absolute; left:calc(var(--s) * .06); width:calc(var(--s) * .8); top:calc(50vh + var(--t) / 2 - 14px); text-align:center; transition:opacity .2s; }
html[data-rooms-cover="right"] #rooms-mini .art{ left:auto; right:calc(var(--s) * .46 - var(--t) / 2); }
html[data-rooms-cover="right"] #rooms-mini .name{ left:auto; right:calc(var(--s) * .06); }
#rooms-mini .name :is(h1, p){ margin:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
#rooms-mini .name h1{ font:700 14px/1.3 var(--encore-title-font-stack, sans-serif); }
#rooms-mini .name p{ font-size:12px; line-height:1.35; opacity:.75; }
#rooms-mini :is(.words, .next){ position:absolute; left:var(--a); right:var(--b); top:0; bottom:0; box-sizing:border-box; }
#rooms-mini .words{ overflow:hidden; -webkit-mask:linear-gradient(transparent, #000 7%, #000 93%, transparent); }
/* As many lines as there is room for around the sung one (arrange). */
#rooms-mini .words p{ font-size:calc(var(--rooms-lyric, 1) * 21px); line-height:1.25; margin:0; text-wrap:balance; cursor:inherit; }
#rooms-mini .words:not(.plain) p{ position:absolute; left:.3em; right:.3em; top:50%; opacity:0; pointer-events:none; transition:transform .45s cubic-bezier(.3, .9, .3, 1), opacity .35s; }
#rooms-mini .words:not(.plain) p.near{ opacity:max(.16, .56 - .13 * var(--far, 1)); pointer-events:auto; }
#rooms-mini .words:not(.plain) p.on{ opacity:1; }
#rooms-mini .words.plain{ overflow-y:auto; scrollbar-width:none; padding:24px .3em; }
#rooms-mini .words.plain p{ margin-bottom:.5em; }
#rooms-mini .sparks{ position:absolute; inset:0; width:100%; height:100%; pointer-events:none; }
#rooms-mini .next{ display:none; overflow-y:auto; scrollbar-width:none; padding-block:12px; cursor:default; }
#rooms-mini.queue .next{ display:block; }
#rooms-mini:is(.queue, .no-lyrics) .words{ display:none; }
#rooms-mini .next h2{ display:none; }
#rooms-mini .next button{ display:flex; align-items:center; gap:10px; width:100%; padding:5px 6px; border:0; border-radius:10px; background:none; color:inherit; font:inherit; font-size:14px; text-align:left; cursor:pointer; }
#rooms-mini .next button:hover{ background:color-mix(in srgb, var(--lux-cream) 12%, transparent); }
#rooms-mini .next img{ width:36px; height:36px; border-radius:7px; object-fit:cover; background:var(--lux-deep); }
#rooms-mini .next small{ display:block; font-size:12px; opacity:.7; }
/* A tall window: the name beside the album, the lyrics under both. */
@media (max-aspect-ratio:1/1){
  html #rooms-mini{ --s:min(52vw, 46vh, 300px); --t:calc(var(--s) * .76); --a:12px; --b:12px; }
  html #rooms-mini .art{ left:calc(var(--s) * .46 - var(--t) / 2); right:auto; top:calc(var(--s) * .46 - var(--t) / 2); }
  html #rooms-mini .name{ left:calc(var(--s) * .92); right:12px; width:auto; top:calc(var(--s) * .46); translate:0 -50%; text-align:left; }
  #rooms-mini .name h1{ white-space:normal; display:-webkit-box; -webkit-line-clamp:3; -webkit-box-orient:vertical; }
  #rooms-mini :is(.words, .next){ top:calc(var(--s) * .92); }
}
/* Without lyrics only the album and the name are left, and the window takes their shape (shape). */
@media (max-aspect-ratio:1/1){
  html #rooms-mini.no-lyrics:not(.queue){ --t:min(100vw - 24px, 100vh - 68px); }
  html #rooms-mini.no-lyrics:not(.queue) .art{ left:calc(50vw - var(--t) / 2); top:calc(50vh - var(--t) / 2 - 22px); }
  html #rooms-mini.no-lyrics:not(.queue) .name{ left:12px; right:12px; top:calc(50vh + var(--t) / 2 - 13px); translate:none; text-align:center; }
  #rooms-mini.no-lyrics:not(.queue) .name h1{ display:block; white-space:nowrap; }
}
@media (min-aspect-ratio:1/1){
  #rooms-mini.no-lyrics:not(.queue){ --t:calc(var(--s) * .84); }
  #rooms-mini.no-lyrics:not(.queue) .art{ top:calc(50vh - var(--t) / 2); }
  html #rooms-mini.no-lyrics:not(.queue) .name{ left:var(--a); right:var(--b); width:auto; top:50%; translate:0 -50%; text-align:left; }
}
@media (max-height:115px){ html #rooms-mini:not(.no-lyrics){ --t:calc(var(--s) * .84); } html #rooms-mini:not(.no-lyrics) .art{ top:calc(50vh - var(--t) / 2); } html #rooms-mini:not(.no-lyrics) .name{ display:none; } }
/* With the mouse in the window the album grows over the name and carries every button. */
#rooms-mini:is(:hover, .dragged, :has(:focus-visible)):is(.queue, :not(.no-lyrics)){ --t:calc(var(--s) * .86); }
@media (min-aspect-ratio:1/1){
  html #rooms-mini:is(:hover, .dragged, :has(:focus-visible)):is(.queue, :not(.no-lyrics)) .art{ top:calc(50vh - var(--t) / 2); }
  #rooms-mini:is(:hover, .dragged, :has(:focus-visible)):is(.queue, :not(.no-lyrics)) .name{ opacity:0; }
}
#rooms-mini .over{ position:absolute; inset:0; display:flex; flex-direction:column; justify-content:space-between; box-sizing:border-box; padding:4%; border-radius:12px; opacity:0; pointer-events:none; transition:opacity .22s; background:color-mix(in srgb, var(--lux-ground) 58%, transparent); }
#rooms-mini:is(:hover, .dragged, :has(:focus-visible)) .over{ opacity:1; pointer-events:auto; }
#rooms-mini .over > div{ display:flex; align-items:center; justify-content:space-between; }
#rooms-mini .over .controls{ justify-content:space-evenly; }
#rooms-mini .rooms-icon{ --i:clamp(16px, var(--t) * .17, 38px); flex:none; width:var(--i); height:var(--i); color:var(--lux-cream); }
#rooms-mini .rooms-icon svg{ width:52%; height:52%; }
#rooms-mini .controls .rooms-icon{ --i:clamp(20px, var(--t) * .2, 46px); }
#rooms-mini .controls .play{ --i:clamp(24px, var(--t) * .28, 62px); background:color-mix(in srgb, var(--lux-cream) 24%, transparent); }
#rooms-mini .rooms-icon:hover{ background:color-mix(in srgb, var(--lux-cream) 22%, transparent); }
#rooms-mini .rooms-icon:focus-visible{ outline:2px solid var(--lux-cream); outline-offset:1px; }
#rooms-mini .loud{ display:flex; }
#rooms-mini .loud input{ display:none; }                         /* the wheel over the album turns the volume */
#rooms-mini .script{ font:700 calc(var(--t) * .075)/1 'Rooms Scripts', 'Segoe UI', sans-serif; }
#rooms-mini [aria-pressed="false"]{ opacity:.7; }
#rooms-mini [aria-pressed="true"]{ color:var(--lux-metal-high); position:relative; }
#rooms-mini [aria-pressed="true"]::after{ content:''; position:absolute; bottom:4%; width:3px; height:3px; border-radius:50%; background:currentColor; }
#rooms-mini [data-one]::after{ content:'1'; width:auto; height:auto; bottom:0; background:none; font:700 9px/1 sans-serif; }
@media (max-width:860px){ #rooms-player{ grid-template-columns:minmax(0, 1fr); overflow:auto; } }

@media (prefers-reduced-motion: reduce){ #rooms-player .words :is(p, span){ transition:none !important; } }
`;

  /* Every colour comes from the cover. "Premium" only decides how deep and how
     strong it is, never which colour. Worked in OKLCH, where lightness moves
     without the hue drifting. */
  const Lux = (function () {
    let MODE = '', tint = null;
  const toLinear = c => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const toSrgb = c => {
    c = Math.max(0, Math.min(1, c));
    return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  };
  const cbrt = v => (v > 0 ? Math.cbrt(v) : -Math.cbrt(-v));

  function rgbToOklab(rgb) {
    const r = toLinear(rgb[0] / 255), g = toLinear(rgb[1] / 255), b = toLinear(rgb[2] / 255);
    const l = cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
      0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
    ];
  }

  function oklabToLinear(lab) {
    const l_ = lab[0] + 0.3963377774 * lab[1] + 0.2158037573 * lab[2];
    const m_ = lab[0] - 0.1055613458 * lab[1] - 0.0638541728 * lab[2];
    const s_ = lab[0] - 0.0894841775 * lab[1] - 1.2914855480 * lab[2];
    const l = l_ * l_ * l_, m = m_ * m_ * m_, s = s_ * s_ * s_;
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
    ];
  }
  const oklabToRgb = lab => oklabToLinear(lab).map(v => Math.max(0, Math.min(255, Math.round(toSrgb(v) * 255))));

  function toLch(rgb) {
    const [L, a, b] = rgbToOklab(rgb);
    return [L, Math.hypot(a, b), (Math.atan2(b, a) * 180 / Math.PI + 360) % 360];
  }

  function fromLch(L, C, h) {
    const rad = h * Math.PI / 180, at = () => [L, C * Math.cos(rad), C * Math.sin(rad)];
    // A dark colour can only be so strong. Cutting off the excess changes the hue (dark orange became red), so make it paler instead.
    while (C > 0.004 && oklabToLinear(at()).some(v => v < -0.002 || v > 1.002)) C *= 0.95;
    return oklabToRgb(at());
  }

    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const mixLab = (a, b, t) => {
      const A = rgbToOklab(a), B = rgbToOklab(b);
      return oklabToRgb(A.map((v, i) => v + (B[i] - v) * t));
    };
    const metal = (L, C, hue) => fromLch(L, C * 0.9, hue);

    /* The rose that suits an album: a red album keeps its own red, warm and green ones
       get a true red, blue ones a rose, purple ones a deep pink. Only for the petals. */
    const roseFor = h => (h === null ? 12 : h < 45 || h > 330 ? h : h < 150 ? 24 : h < 250 ? 10 : 352);
    /* A colour of the cover, made deep enough to carry light text. Black stays black,
       white becomes a light grey, and the hue is never touched. */
    function tone(rgb) {
      const [L, C, h] = toLch(rgb), t = choice('tone'), light = MODE === 'lighttones' ? 1.14 : MODE === 'darktones' ? 0.8 : 1;
      return fromLch((0.11 + L * 0.47 + 0.09 * amber(h) * clamp((C - 0.05) / 0.06, 0, 1)) * { dark: 0.72, premium: 1, bright: 1.07 }[t] * light, Math.min(0.2, C * (0.72 + 0.7 * clamp((C - 0.05) / 0.09, 0, 1)) * { dark: 0.9, premium: 1, bright: 1.4 }[t]), h);
    }
    /* Classic blend: every pixel keeps its own hue but is deepened, greys take the two
       leading hues, and a black-and-white cover shows its one colour in a corner. */
    let second = null, ash = 0, vivid = 0;            // ash: how black-and-white the cover is, 0 to 1
    const hueGap = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };
    /* Orange and gold are only orange and gold while they are light: dark ones turn brown, and moving them
       towards red shows a colour the cover does not have. So they keep their hue and get more light. */
    const amber = h => clamp((h - 34) / 9, 0, 1) * clamp((112 - h) / 18, 0, 1);
    const mixHue = (a, b, t) => (a + (((b - a + 540) % 360) - 180) * t + 360) % 360;
    function grade(rgb, gain = 1, dab = 0) {
      const [dim, faint, h] = toLch(rgb), bright = choice('tone') === 'bright', deep = choice('tone') === 'dark' ? 0.72 : 1;
      gain = Math.pow(gain, 1 - 0.6 * ash);
      const open = dim * gain, L = open < 0.55 ? open : 0.55 + (Math.min(1, open) - 0.55) * (0.45 + 0.4 * ash), C = faint * gain * clamp((dim - 0.05) / 0.08, 0, 1);
      const grey = fromLch((0.12 - 0.05 * ash + L * 0.72) * deep, (bright ? 0.085 : 0.06) * (1 - ash) + 0.008 * ash, mixHue(tint === null ? 262 : tint, second === null ? 335 : second, clamp((L - 0.3) / 0.25, 0, 1)));
      const own = mixLab(grey, fromLch((0.12 + L * 0.66) * deep, clamp(C * (bright ? 1.4 : 1.1), 0.06 - 0.03 * ash, bright ? 0.22 : 0.16), h), clamp((C - 0.018) / 0.03, 0, 1));
      // A black-and-white cover keeps its black, grey and white; its one colour, however small, gets a corner of its own.
      return dab && ash && tint !== null ? mixLab(own, fromLch((0.22 + L * 0.5) * deep, clamp(vivid * 1.3, 0.09, bright ? 0.19 : 0.15), tint), dab * ash) : own;
    }

    function blend(colours, meanL, grey = 0) {
      ash = clamp((grey - 0.6) / 0.3, 0, 1);
      const all = colours.map(toLch);
      const lead = all.find(c => c[1] >= 0.007), other = lead && all.find(c => c[1] >= 0.007 && hueGap(c[2], lead[2]) > 25), bright = choice('tone') === 'bright', dark = choice('tone') === 'dark';
      const light = MODE === 'lighttones', tier = clamp((meanL - 0.20) / 0.44, 0, 1) * ({ bright: 1, premium: 0.55, dark: 0 }[choice('tone')]) * (MODE === 'darktones' ? 0.15 : 1);
      const turn = clamp((0.42 - meanL) / 0.4, -1, 1) * (dark ? 0.03 : 0.07);       // never all black, never all white
      const lift = light ? 0.05 + tier * 0.11 : tier * 0.09;
      tint = lead ? lead[2] : null;
      vivid = lead ? lead[1] : 0;
      second = other ? other[2] : lead ? (lead[2] + 40) % 360 : null;
      if (!lead) {                                     // no colour at all: black, graphite, silver
        const at = (L, C, h) => fromLch(L, C * 0.7, h === undefined ? 265 : h);
        return names([at(0.13 + lift, 0.006), at(0.17 + lift, 0.014), at(0.15 + lift, 0.010), at(0.23 + lift, 0.022), at(0.40 + lift * 0.5 + turn * 0.6, 0.030),
          at(0.60, 0.006, 260), at(0.83, 0.006, 260), at(0.95, 0.004, 260), at(0.96, 0.006, 80), at(0.86 + tier * 0.03, 0.010, 265)]);
      }
      const hue = MODE === 'winter' ? mixHue(lead[2], 245, 0.7) : lead[2], gold = amber(hue) * clamp(lead[1] / 0.09, 0, 1);
      const chroma = (bright ? clamp(lead[1] * 1.2, 0.10, 0.20) : clamp(lead[1], 0.06, 0.15)) * (hue > 38 && hue < 75 ? 1.15 : 1), shine = 0.74 + tier * 0.10;
      const pale = chroma * (1 - 0.7 * ash);
      return names([
        fromLch((dark ? 0.095 : 0.140) + lift - 0.02 * ash, pale * (0.40 + tier * 0.25), hue), fromLch((dark ? 0.120 : 0.178) + lift, pale * 0.6, hue),
        fromLch((dark ? 0.110 : 0.162) + lift, pale * 0.55, hue), fromLch((dark ? 0.170 : 0.244) + lift, pale * 0.72, hue), fromLch((bright ? 0.43 + lift * 0.7 : dark ? 0.27 : 0.36 + lift * 0.4) + turn + gold * (dark ? 0.05 : 0.1), pale * (dark ? 0.8 : 1), hue),
        metal(shine - 0.20, 0.09, hue), metal(shine, 0.14, hue), metal(Math.min(0.96, shine + 0.15), 0.055, hue),
        metal(0.955, 0.018, hue), metal(0.86 + tier * 0.03, 0.014, hue)]);
    }
    /* Signature: ink, jewel, satin and, if the cover has one, a second jewel. Muddy
       browns become cognac and olives old gold; a cover without colour stays grey. */
    function jewels(leads) {
      const [first, ...rest] = leads.map(toLch), t = choice('tone'), k = { dark: 0.76, premium: 1, bright: 1.1 }[t] * (MODE === 'lighttones' ? 1.12 : MODE === 'darktones' ? 0.82 : 1);
      const fine = h => (h >= 90 && h < 122 ? 90 : h), rich = C => (C < 0.012 ? C : clamp(C * 1.5, 0.05, t === 'bright' ? 0.19 : 0.145));
      const other = first[1] < 0.012 ? null : rest.find(x => x[1] > 0.035 && hueGap(x[2], first[2]) > 35), h = fine(first[2]), C = rich(first[1]), glow = amber(h) * clamp(first[1] / 0.09, 0, 1) * 0.12;
      return [fromLch(0.17 * k, C * 0.32, h), fromLch((0.39 + glow) * k, C, h), fromLch((0.54 + glow * 0.6) * k, Math.min(C * 0.36, 0.045), h), ...(other ? [fromLch((0.36 + amber(fine(other[2])) * 0.1) * k, rich(other[1]) * 0.9, fine(other[2]))] : [])];
    }
    /* The window's own colours, all from one colour of the cover, as strong or as pale as it is there. */
    function palette(lead, meanL) {
      const [, raw, own] = toLch(lead), t = choice('tone'), dark = t === 'dark', strong = { dark: 0.9, premium: 1.1, bright: 1.45 }[t];
      tint = raw < 0.012 ? null : own;
      const h = own, C = raw * strong;
      const tier = clamp((meanL - 0.2) / 0.44, 0, 1), lift = (dark ? -0.045 : tier * (t === 'bright' ? 0.08 : 0.04)) + (MODE === 'lighttones' ? 0.06 : 0);
      const shine = 0.75 + 0.08 * clamp(1 - raw / 0.05, 0, 1) + tier * 0.04, at = (L, share, most) => fromLch(L, Math.min(C * share, most), h);
      return names([at(0.14 + lift, 0.36, 0.045), at(0.18 + lift, 0.45, 0.06), at(0.16 + lift, 0.42, 0.055), at(0.245 + lift, 0.6, 0.09), at((dark ? 0.32 : 0.40) + lift, 0.95, 0.16),
        at(shine - 0.2, 0.8, 0.12), at(shine, 1.1, 0.16), at(Math.min(0.96, shine + 0.14), 0.5, 0.08), at(0.955, 0.14, 0.018), at(0.87, 0.12, 0.016)]);
    }
    const NAMES = ['ground', 'ground-a', 'ground-b', 'deep', 'mid', 'metal-low', 'metal', 'metal-high', 'cream', 'muted'];
    const names = list => Object.fromEntries(list.map((rgb, i) => ['--lux-' + NAMES[i], rgb]));
    /* Three shades of a petal, light to dark: the rose, a deeper rose, a pale one, and the album's own colour. */
    const petals = () => {
      if (mood() === 'sunny') return { glow: [['rgba(255,247,214,.95)', 'rgba(255,214,120,.42)', 'rgba(255,190,80,.1)', 'rgba(255,190,80,0)']] };
      if (mood() === 'night') return { glow: [['rgba(255,250,214,1)', 'rgba(255,226,130,.5)', 'rgba(255,205,90,.12)', 'rgba(255,205,90,0)']] };
      if (mood() === 'ocean') return { bubble: [['rgba(255,255,255,.03)', 'rgba(220,244,255,.05)', 'rgba(215,242,255,.5)']] };
      const rose = roseFor(tint), h = clamp(rose > 180 ? rose - 360 : rose, 17, 27), of = (hue, C, ...Ls) => Ls.map(L => `rgb(${fromLch(L, C, hue)})`), album = of(tint === null ? h : tint, tint === null ? 0.01 : 0.12, 0.78, 0.62, 0.44);
      if (mood() === 'christmas') return { flake: [['#fff', '#fff']], star: [of(85, 0.16, 0.9, 0.8, 0.62)], cane: [['#fff', '#fff']], bauble: [of(25, 0.21, 0.66, 0.5, 0.3), of(150, 0.14, 0.62, 0.44, 0.26), of(85, 0.14, 0.88, 0.74, 0.5)] };
      if (mood() === 'autumn') return { maple: [of(30, 0.19, 0.66, 0.52, 0.36), of(48, 0.17, 0.76, 0.63, 0.45), of(78, 0.15, 0.86, 0.74, 0.55)], leaf: [of(62, 0.15, 0.8, 0.66, 0.48), of(38, 0.15, 0.62, 0.5, 0.34), album] };
      return { petal: [of(h, 0.2, 0.6, 0.48, 0.32), of(h, 0.18, 0.5, 0.4, 0.26), of(h - 4, 0.12, 0.78, 0.66, 0.5)], heart: [of(h, 0.22, 0.64, 0.52, 0.36), of(h - 3, 0.17, 0.72, 0.6, 0.44)], kiss: [of(h, 0.22, 0.58, 0.5, 0.4), of(h, 0.19, 0.48, 0.41, 0.32)] };
    };
    /* A mood is a filter over the album's colours, as in a film: every colour leans a little
       towards the mood and gets a breath of its light, but red stays a red and blue a blue.
       [hues, its light's strength, how much light, furthest lean in degrees, colour gain] */
    const AIR = { romantic: [[14], 0.17, 0.25, 34, 1.1], rain: [[250], 0.085, 0.2, 22, 0.88], snow: [[232], 0.06, 0.22, 18, 0.8], autumn: [[46, 72], 0.13, 0.25, 30, 1.04], ocean: [[212], 0.11, 0.22, 28, 0.95], night: [[280], 0.1, 0.22, 26, 0.94], christmas: [[26, 152], 0.15, 0.22, 28, 1.06], sunny: [[84, 62], 0.15, 0.25, 26, 1.06] };
    function wash(rgb) {
      const air = flag('tint') && AIR[mood()];
      if (!air) return rgb;
      const [hues, strong, share, lean, gain] = air, [L, C, h] = toLch(rgb), hue = hues.reduce((a, b) => (hueGap(h, b) < hueGap(h, a) ? b : a)), way = (hue - h + 540) % 360 - 180;
      const near = C < 0.03 ? 1 : 1 - Math.abs(way) / 180;                            // greys take the mood fully, opposite colours keep their own
      const room = clamp((1.02 - L) / 0.4, 0, 1) * clamp(L / 0.24, 0.25, 1);          // hardly any on the lightest and darkest
      return mixLab(fromLch(L, C * gain, h + clamp(way * 0.6, -lean, lean) * near), fromLch(L, strong * room, hue), share * (0.45 + 0.55 * near));
    }
    return { wash, petals, palette, blend, grade, jewels, tone, mixLab, toLch, rgbToOklab, oklabToRgb, setMode(m) { MODE = m; } };
  })();

  // -------------------------------------------------------- artwork colour --

  const SIZE = 44;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const l = (max + min) / 2;
    if (max === min) return [0, 0, l];
    const d = max - min;
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let h;
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
    return [h, s, l];
  }

  function hslToRgb(h, s, l) {
    if (s === 0) { const v = Math.round(l * 255); return [v, v, v]; }
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const hue = t => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    return [hue(h + 1 / 3), hue(h), hue(h - 1 / 3)].map(v => Math.round(v * 255));
  }

  /* The leading hues of the cover, for Classic blend. */
  function leading(data) {
    /* 24 hue buckets, weighted by how colourful each pixel is, so the colour one
       would name the cover by wins over large dull areas. Browns and skin count
       less: they are on most covers and say little about them. */
    const buckets = Array.from({ length: 24 }, () => [0, 0, 0, 0, 0]);
    let sumL = 0, counted = 0, light = 0, greys = 0;
    for (let i = 0; i < data.length; i += 4) light += Lux.toLch([data[i], data[i + 1], data[i + 2]])[0];
    const gain = Math.max(0.72, Math.min(2.4, 0.5 / (light / (SIZE * SIZE) + 0.01)));   // opens up a dark cover, tones down a white one
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 128) continue;
      const rgb = [data[i], data[i + 1], data[i + 2]], [dim, faint, h] = Lux.toLch(rgb), L = dim * gain, C = faint * Math.max(1, gain);
      sumL += rgbToHsl(...rgb)[2]; counted++; if (faint < 0.032) greys++;
      if (C < (gain > 1.2 ? 0.017 : 0.03) || dim < 0.12) continue;
      const dull = h > 20 && h < 85 && C < 0.115 ? 0.3 : 1, weight = Math.pow(C, 2.4) * dull * Math.min(1, L * 2.2);
      const b = buckets[Math.floor(h / 15) % 24];
      rgb.forEach((v, k) => { b[k] += v * weight; });
      b[3] += weight;
      b[4]++;
    }
    if (!counted) return null;
    const stats = { gain, grey: greys / counted, meanL: sumL / counted }, area = i => buckets[(i + 24) % 24][3];
    const ranked = buckets.map((b, i) => ({ i, rgb: b, share: area(i) + 0.6 * (area(i - 1) + area(i + 1)) })).filter(b => b.rgb[3] > 0).sort((a, b) => b.share - a.share);
    const picked = [];
    for (const b of ranked) {
      // Only colours the cover really has: far enough from the others, and not a speck.
      if (b.share < Math.max(ranked[0].share * 0.22, counted * 0.00006 / Math.max(1, gain) ** 5) || picked.length === 4) break;
      if (picked.every(p => { const gap = Math.abs(p.i - b.i); return Math.min(gap, 24 - gap) >= 3; })) picked.push(b);
    }
    if (!picked.length) picked.push(...ranked.filter(b => b.rgb[4] > 1).slice(0, 1));      // a speck of colour on a black-and-white cover still counts
    // Taking turns is for colours the cover is really made of, not for a patch of brown.
    const real = Math.max(1, picked.filter(b => b.share > ranked[0].share * 0.33).length);
    picked.splice(0, picked.length, ...picked.map(b => b.rgb.slice(0, 3).map(v => Math.round(v / b.rgb[3]))));
    if (!picked.length) picked.push(Array(3).fill(Math.round(stats.meanL * 255)));          // a grey cover
    // Thin source (a monochrome cover): fan out analogous hues instead of repeating.
    while (picked.length < 5) {
      const base = picked[0];
      const [h, s, l] = rgbToHsl(base[0], base[1], base[2]);
      picked.push(hslToRgb((h + 0.09 * picked.length) % 1, s, l));
    }
    picked.real = real;
    picked.stats = stats;   // ride along; callers that ignore it see a plain array
    return picked;
  }

  /* The cover's real colours. Its pixels are sorted into groups that look alike
     (k-means in OKLab, where distance is what the eye sees), so skin, hair and a
     red shirt each give their own colour, however small the shirt is. */
  const near = (a, b) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * 3.4, (a[2] - b[2]) * 3.4);
  function dominant(source) {
    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.drawImage(source, 0, 0, SIZE, SIZE);
    let data;
    try {
      data = ctx.getImageData(0, 0, SIZE, SIZE).data;
    } catch (_) {
      return null;   // cover served without CORS
    }
    const pixels = [];
    for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 127) pixels.push(Lux.rgbToOklab([data[i], data[i + 1], data[i + 2]]));
    if (!pixels.length) return null;
    const mean = list => [0, 1, 2].map(k => list.reduce((sum, x) => sum + x[k], 0) / list.length);
    // Start from the average, then always the pixel least like any start so far.
    let centres = [mean(pixels)], groups = [];
    const gaps = pixels.map(x => near(x, centres[0]));
    while (centres.length < 16) {
      const far = gaps.indexOf(Math.max(...gaps));
      centres.push(pixels[far]);
      pixels.forEach((x, i) => { gaps[i] = Math.min(gaps[i], near(x, pixels[far])); });
    }
    for (let round = 0; round < 8; round++) {
      groups = centres.map(() => []);
      for (const x of pixels) { let best = 0; centres.forEach((c, i) => { if (near(x, c) < near(x, centres[best])) best = i; }); groups[best].push(x); }
      groups = groups.filter(g => g.length);
      centres = groups.map(mean);
    }
    // Its liveliest pixels speak for a group; the plain average is always duller.
    let found = groups.map(g => {
      const weigh = x => 0.012 + 4 * (x[1] * x[1] + x[2] * x[2]), all = g.reduce((sum, x) => sum + weigh(x), 0), lab = [0, 1, 2].map(k => g.reduce((sum, x) => sum + x[k] * weigh(x), 0) / all);
      return { lab, C: Math.hypot(lab[1], lab[2]), share: g.length / pixels.length };
    }).filter(x => x.share > 0.012 || (x.C > 0.08 && x.share > 0.002)).sort((a, b) => b.share - a.share);
    found = found.reduce((kept, x) => { const twin = kept.find(k => near(k.lab, x.lab) < 0.1); if (twin) twin.share += x.share; else kept.push(x); return kept; }, []);
    /* Shades of one colour are one family: sky, royal and navy are all "the blue". Only among reds and
       browns does strength matter too, or skin and a red shirt would be the same. Greys: by lightness. */
    const hueOf = lab => (Math.atan2(lab[2], lab[1]) * 180 / Math.PI + 360) % 360, warm = h => h > 10 && h < 80;
    const kin = (a, b) => {
      if (a.C < 0.03 || b.C < 0.03) return a.C < 0.045 && b.C < 0.045 && Math.abs(a.lab[0] - b.lab[0]) < 0.28;
      const p = hueOf(a.lab), q = hueOf(b.lab), gap = Math.min(Math.abs(p - q), 360 - Math.abs(p - q));
      return warm(p) && warm(q) ? gap < 24 && Math.abs(a.C - b.C) < 0.06 : gap < 32;
    };
    const seen = x => x.C * Math.max(0.1, Math.min(1, (x.lab[0] - 0.14) / 0.2));     // a colour that is nearly black is hardly seen as one
    const say = x => Math.sqrt(x.share) * Math.pow(0.01 + seen(x), 1.3);             // the shade that speaks for its family: clear, and enough of it
    const families = [];
    for (const x of [...found].sort((a, b) => say(b) - say(a))) {
      const home = families.find(f => kin(f, x));
      if (home) { home.share += x.share; home.shades.push(x); } else families.push({ ...x, shades: [x] });
    }
    /* The main colour is what most of the cover is made of; strength helps, but a small bright patch
       does not beat it. Skin steps back only for another colour with a real part of the cover. */
    const skin = f => f.C < 0.12 && hueOf(f.lab) > 25 && hueOf(f.lab) < 95, plain = f => Math.max(0.04, Math.min(1, warm(hueOf(f.lab)) ? (seen(f) - 0.02) / 0.05 : (seen(f) - 0.012) / 0.04));
    const weight = f => Math.pow(f.share, 0.8) * Math.pow(Math.min(0.01 + seen(f), 0.16), 0.9) * plain(f) * (skin(f) && families.some(g => g !== f && seen(g) > 0.06 && !skin(g) && g.share > 0.05) ? 0.5 : 1);
    families.sort((a, b) => weight(b) - weight(a));
    const swatches = families.slice(0, 5);
    // A cover of one colour: one more shade of it, clearly lighter or darker, not five that look the same.
    if (swatches.length < 3) {
      const far = x => Math.abs(x.lab[0] - swatches[0].lab[0]), other = swatches[0].shades.filter(x => far(x) > 0.14).sort((a, b) => far(b) * b.share ** 0.3 - far(a) * a.share ** 0.3)[0];
      if (other) swatches.push(other);
    }
    for (const x of swatches) x.rgb = Lux.oklabToRgb(x.lab);
    const picked = swatches.map(x => x.rgb);
    // Those that take turns leading: only colours the cover is really made of.
    picked.real = Math.max(1, swatches.filter(x => families.includes(x) && x.C > 0.04 && x.share > 0.08 && weight(x) > weight(swatches[0]) * 0.4).length);
    picked.swatches = swatches;
    // Classic blend starts from the same main colour.
    const classic = picked.classic = leading(data);
    if (classic && swatches[0].C > 0.03) {
      const main = hueOf(swatches[0].lab), off = c => { const d = Math.abs(Lux.toLch(c)[2] - main); return Math.min(d, 360 - d); }, at = classic.findIndex((c, i) => i < classic.real && off(c) < 32);
      if (at < 0) { classic.unshift(picked[0]); classic.real = Math.min(4, classic.real + 1); } else classic.unshift(...classic.splice(at, 1));
    }
    picked.meanL = mean(pixels)[0];
    return picked;
  }

  // ---------------------------------------------------------- background --

  /* One small canvas drawn by the graphics card, 30 times a second: the cover,
     blurred and folded over itself. Each style is a branch of the shader. */
  const backdrop = document.createElement('canvas');
  backdrop.id = 'rooms-ambient';
  backdrop.setAttribute('aria-hidden', 'true');
  /* The colours that take turns leading, and those the window shows. */
  const leads = () => (choice('palette') === 'classic' && sample.classic) || sample;
  /* The five (or fewer) colours a palette makes of this album; the one in use as it stands now. */
  function inUse(way = choice('palette')) {
    if (way === 'signature') return Lux.jewels(sample).map(Lux.wash);
    if (way === 'album') return sample.swatches.slice(0, 5).map(x => Lux.wash(x.rgb));
    const list = sample.classic || sample, now = way === choice('palette') && shown, set = now || (list.stats ? Lux.blend(list, list.stats.meanL, list.stats.grey) : Lux.palette(list[0], sample.meanL || 0.4));
    return ['deep', 'mid', 'metal-low', 'metal', 'metal-high'].map(n => (now ? set['--lux-' + n] : Lux.wash(set['--lux-' + n])));
  }
  /* Vinyl's record: the album on the label, a black ring round it with the names. */
  const record = el('div', { id: 'rooms-record' }, el('div', { className: 'turning', innerHTML: '<div class="label"><img alt=""><svg viewBox="0 0 100 100"><path id="rooms-ring" fill="none" d="M50 10a40 40 0 1 1-.01 0"/><text><textPath href="#rooms-ring"></textPath></text></svg></div>' }));
  record.setAttribute('aria-hidden', 'true');
  /* A new middle for every song: the label keeps off the words and stays mostly in sight,
     the rest of the record reaches past every corner of the window. */
  function place(uri) {
    const page = player && player.page, main = !full() && document.getElementById('main-view'), W = innerWidth, H = innerHeight;
    const key = [uri, !!player, !!page, choice('cover'), W, H, player && player.lines.length, player && player.node.classList.contains('queue')].join();
    if (record.dataset.key === key) return;
    record.dataset.key = key;
    const box = e => e.getBoundingClientRect(), pad = (r, by) => ({ left: r.left - by, top: r.top - by, right: r.right + by, bottom: r.bottom + by }), within = (r, x, y) => x > r.left && x < r.right && y > r.top && y < r.bottom;
    const area = main ? box(main) : { left: 0, top: 0, right: W, bottom: H }, words = [], covers = [];
    if (player) {
      if (!page) { covers.push(box(player.cover)); words.push(...[player.title, player.artist].map(e => { const r = document.createRange(); r.selectNodeContents(e); return pad(box(r), 14); }), pad(box(player.seek.parentElement), 8)); }
      // The lyrics' column, wide enough for nearly every line of the song.
      const column = box(player.words), ends = [...player.words.querySelectorAll('p')].map(p => Math.max(0, ...[...p.querySelectorAll('span')].map(e => box(e).right))).filter(Boolean).sort((a, b) => a - b);
      if (ends.length) words.push({ left: column.left - 20, right: ends[Math.floor((ends.length - 1) * 0.85)] + 20, top: Math.max(column.top, H * 0.1), bottom: Math.min(column.bottom, H * 0.9) });
    } else for (const e of document.querySelectorAll('#main-view :is(h1, [data-testid="entityTitle"])')) words.push(pad(box(e), 16));
    if (main) words.push({ left: area.left, right: area.left + area.width * 0.5, top: area.top, bottom: area.bottom });      // titles and lists start on the left
    const tries = Array.from({ length: 700 }, () => {
      const size = H * (0.3 + Math.random() * 0.26), x = area.left + Math.random() * (area.right - area.left), y = area.top + Math.random() * (area.bottom - area.top);
      let free = 0, lost = 0, seen = 0;
      for (let i = 0; i < 120; i++) {                // points spread evenly over the disc
        const far = Math.sqrt((i + 0.5) / 120) * size / 2, a = i * 2.39996, u = x + far * Math.cos(a), v = y + far * Math.sin(a);
        if (words.some(r => within(r, u, v))) lost++; else if (within(area, u, v) && !covers.some(r => within(r, u, v))) { free++; if (i < 30) seen++; }      // the first 30 are its middle
      }
      // Big and in sight is good, words underneath are bad, and most of the label has to show.
      return { x, y, size, lost, free, worth: (free - lost * 4) * (0.4 + size / H) - (30 - seen) * 4 };
    }).sort((a, b) => b.worth - a.worth);
    const spot = tries[Math.floor(Math.random() * 14)];  // any of the best few, so it is never the same
    for (const [name, v] of [['x', spot.x], ['y', spot.y], ['label', spot.size], ['disc', Math.ceil(Math.hypot(W, H) * 2.02)]]) record.style.setProperty('--' + name, Math.round(v) + 'px');
    record.animate([{ opacity: 0 }, {}], 900);
    record.dataset.over = (spot.lost / 120).toFixed(2);
    record.dataset.seen = (spot.free / 120).toFixed(2);
  }
  /* Melted granules pressed into rings: the album's colours in marbled acrylic, drawn once
     for each set of colours; after that it is only turned. */
  const WAX = `precision highp float; uniform vec3 C[5]; uniform float E;
    float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
    float fb(vec2 p){ return n(p) * .5 + n(p * 2.1 + 7.) * .28 + n(p * 4.3 + 3.) * .15 + n(p * 9. + 5.) * .07; }
    vec3 pick(float k){ k = mod(k, 5.); float i = floor(k), f = smoothstep(.62, .98, k - i); vec3 a, b; for (int j = 0; j < 5; j++) { float m = float(j); if (m == i) a = C[j]; if (m == mod(i + 1., 5.)) b = C[j]; } return mix(a, b, f); }
    void main(){
      vec2 p = gl_FragCoord.xy / 1000. - 1.; float r = length(p), t = r * 2.6 + E; mat2 m = mat2(cos(t), -sin(t), sin(t), cos(t));
      vec2 q = m * p * 5. + E; q += 1.5 * vec2(fb(q), fb(q + 5.2));
      float v = fb(q), w = fb(q * 1.9 + 11.);
      float k = r * 15. + v * 7. + E;                                       // rings, pulled about by the marbling
      vec3 c = pick(k);
      c = mix(c, pick(k * .6 + w * 4. + 2.), smoothstep(.5, .72, w) * .85);                    // a second colour smoked through
      float g = floor(r * 330.); c = mix(c, pick(h(vec2(g, 3.)) * 5.), .22 * step(.55, h(vec2(g, 8.))));      // single grooves in another colour
      c *= .62 + .75 * w; c *= .9 + .2 * h(vec2(g, 1.));
      c += c * .7 * smoothstep(.035, 0., abs(v - .5)) * smoothstep(.3, .6, w);                 // bright veins where two colours met
      vec2 o = q * 4.; c = mix(c, pick(h(floor(o)) * 5.) * 1.25, step(.9, h(floor(o) + 4.)) * smoothstep(.34, .2, length(fract(o) - .5)));      // splatter
      c *= 1. - .45 * smoothstep(.006, .003, abs(fract(r * 5.2) - .5) / 5.2);                  // the gaps between songs
      gl_FragColor = vec4(c, 1.);
    }`;
  let mould = colours => {
    const press = el('canvas', { width: 2000, height: 2000 }), gl = press.getContext('webgl', { antialias: false, depth: false, preserveDrawingBuffer: true });
    if (!gl) return;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, 'attribute vec2 v; void main(){ gl_Position = vec4(v, 0, 1); }'], [gl.FRAGMENT_SHADER, WAX]]) { const shader = gl.createShader(type); gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader); }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.error('[Rooms]', gl.getProgramInfoLog(program)); return; }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(gl.getAttribLocation(program, 'v'), 2, gl.FLOAT, false, 0, 0);
    mould = list => {
      gl.uniform3fv(gl.getUniformLocation(program, 'C'), Array.from({ length: 5 }, (_, i) => list[i % list.length].map(v => v / 255 * (i < list.length ? 1 : 0.6))).flat());
      gl.uniform1f(gl.getUniformLocation(program, 'E'), Math.random() * 40);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const disc = el('canvas', { width: 2000, height: 2000 }), old = record.firstChild.querySelectorAll('canvas');
      disc.getContext('2d').drawImage(press, 0, 0);
      record.firstChild.lastChild.before(disc);
      disc.animate([{ opacity: 0 }, {}], 1200);
      setTimeout(() => old.forEach(c => c.remove()), 1200);
    };
    mould(colours);
  };
  function press() {
    const item = Spicetify.Player.data && Spicetify.Player.data.item, meta = (item && item.metadata) || {}, url = coverUrl(), pic = record.querySelector('img'), ring = record.querySelector('textPath');
    if (room !== 'vinyl' || !item) return;
    place(item.uri);
    // The wax: the colours in use, without the near-black ones unless there is nothing else.
    const used = inUse().map(c => (choice('palette') === 'album' ? Lux.tone(c) : c)), some = used.filter(c => Lux.toLch(c)[0] > 0.22), most = { dark: 0.23, premium: 0.31, bright: 0.41 }[choice('tone')];     // how light the wax may be
    const pour = (some.length ? some : used).map(c => Lux.mixLab(c, [0, 0, 0], Math.max(0, 1 - most / Lux.toLch(c)[0])));
    record.style.setProperty('--show', { subtle: 0.5, medium: 0.75, high: 1 }[choice('visible')]);
    const wax = pour.map(c => c.map(Math.round).join()).join('|');
    if (record.dataset.wax !== wax) { record.dataset.wax = wax; mould(pour); }
    if (url && pic.src !== url) pic.src = url;
    const name = [meta.album_title || meta.title || item.name, meta.artist_name].filter(Boolean).join('  ·  ') + '  ·  ';
    if (ring.dataset.name === name) return;
    ring.dataset.name = name;
    ring.textContent = name.repeat(Math.max(1, Math.round(88 / name.length)));     // once round, evenly spread
    ring.setAttribute('textLength', 249);
  }
  const SHADER = `precision highp float;
uniform vec2 R; uniform float T, M, K, V; uniform vec4 X; uniform vec3 O; uniform sampler2D A, B; uniform vec4 Q[5];
// One look: style, picture, place and turn, three colours. W = 1 while it spreads over the one before.
uniform int S; uniform float F, W, U, Y, Z; uniform vec4 N; uniform vec3 G, D, H; uniform float J;
float side; vec4 turn;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float fbm(vec2 p){ return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 + 3.) * .15; }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float lum(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
vec3 art(vec2 p){ return mix(texture2D(A, p).rgb, texture2D(B, p).rgb, side); }
vec3 flow(vec2 p){
  float t = T * .16; vec2 q = mat2(turn.x, -turn.y, turn.y, turn.x) * p + turn.zw * 2.;
  q += .42 * vec2(sin(q.y * 2.3 + t * 1.3), cos(q.x * 2.1 - t * 1.1));
  q += .27 * vec2(sin(q.y * 3.7 - t * 1.7 + 1.3), cos(q.x * 3.3 + t * 1.5));
  q += .12 * vec2(sin(q.y * 6.1 + t * 2.1), cos(q.x * 5.3 - t * 1.9));
  vec3 a = art(rot(t * .5) * q * .42 + .5), b = art(rot(-t * .37) * q.yx * .6 + .3);
  vec3 c = pow(mix(a, b, smoothstep(-.35, .35, sin(q.x * 1.9 + q.y * 1.4 + t))), vec3(2.2));
  return max(vec3(0), mix(vec3(lum(c)), c, 1.1 + .3 * Z));
}
float fold(vec2 q, float z){ float a = (q.x + .35 * q.y) * 6. * z; return .5 * sin(a + 2.6 * noise(q * 1.7)) + .24 * sin(a * 2.1 + q.y * 2.4 + 1.7) + .3 * noise(q * vec2(6.5, 1.5) * z); }
// Hung velvet: round shoulders, narrow creases.
float drape(vec2 q){ float a = q.x * 4.6 + 1.1 * sin(q.y * 1.7 + T * .09) + 1.9 * noise(q * vec2(1.6, .9) + T * .03);
  return abs(sin(a)) + .34 * abs(sin(a * 2.3 + 2.2 * noise(q * 2.3 + 4.))) + .1 * noise(q * vec2(9., 3.)); }
// One set of fluted ribs across n: x, y = bend, z = brightness, w = shine. Each rib shows its own squeezed, mirrored strip of what is behind.
vec4 ribs(float x, float y, vec2 n){ float r = fract(x) - .5, l = fbm(vec2(floor(x) * .31, y * 1.1 + T * .05));
  return vec4(n * -r * (.34 + 1.5 * r * r), (1.22 - 1.9 * r * r) * (1. - .62 * smoothstep(.4, .5, abs(r))) * (.8 + .4 * l),
    .2 * smoothstep(.09, 0., abs(r + .31)) * (.25 + l) + .07 * smoothstep(.05, 0., abs(r - .4))); }
vec3 scene(){
  side = F; turn = N;
  vec3 c; vec2 uv = gl_FragCoord.xy / R, at = (gl_FragCoord.xy - .5 * R) / R.y, p = at * J; float t = T, glow = 0.;
  // Every song sits differently: rings and rays get another centre, the rest another angle.
  if (S == 12 || S == 16) p -= N.zw * (S == 16 ? 1.5 : 1.);
  else if (S == 5 || S == 18) p.x *= sign(N.x);
  else if (S != 0 && S != 7) p = mat2(N.x, -N.y, N.y, N.x) * p;
  float d = length(p), s = 1., e = 0.; vec2 px = gl_FragCoord.xy; vec3 light = normalize(vec3(-.5, .7, .55)); vec2 lens = vec2(0); float rim = 0.;
  // s: how bright the surface is here. e: a highlight in the metal's colour on top.
  if (S == 0) {                                   // fluted glass, in one of six patterns (U)
    vec2 n = U == 1. ? vec2(0, 1) : U == 2. ? vec2(.8, .6) : U == 3. ? vec2(.7071) : vec2(1, 0), o = p - N.zw * .7;
    float x = dot(p, n), y = dot(p, vec2(-n.y, n.x));
    if (U == 4.) { x += .075 * sin(y * 5.5); n = normalize(vec2(1., .41 * cos(y * 5.5))); }
    vec4 g = ribs(x * (U == 3. ? 11. : 17.), y, n);
    if (U == 3.) { vec4 k = ribs(y * 11., x, vec2(-n.y, n.x)); g = vec4(g.xy + k.xy, g.z * k.z, (g.w + k.w) * .6); }
    lens = g.xy; s = g.z; e = g.w;
  } else if (S == 1) {                            // liquid glass: still, clear sheets (Q) that bend what is behind them at the edge
    for (int i = 0; i < 5; i++) if (Q[i].z > Q[i].x) {
      vec2 h = (Q[i].zw - Q[i].xy) * .5 * R, o = px - (Q[i].xy + Q[i].zw) * .5 * R, k = abs(o) - h + 13.;
      float e = 13. - length(max(k, 0.)) - min(max(k.x, k.y), 0.);              // canvas pixels in from the edge
      if (e > 0.) {
        vec2 n = sign(o) * (k.x > 0. && k.y > 0. ? normalize(k) : k.x > k.y ? vec2(1, 0) : vec2(0, 1));
        float b = pow(1. - min(e / min(26., .35 * min(h.x, h.y)), 1.), 2.2), l = dot(n, normalize(vec2(-.6, .8)));
        lens = -n * b * .62; s = 1.12 + .5 * b; rim = (.12 + .5 * l * l) * smoothstep(3.2, 0., e) + .07 * b * max(l, 0.);
      } else s = min(s, .72 + .28 * smoothstep(0., 26., -e));                   // the sheet's soft shadow
    }
    e = rim;
  } else if (S == 2) {                            // frosted glass: soft shapes behind an icy grain
    float a = smoothstep(.55, .0, length(p - vec2(.5 * sin(t * .13), .25 * cos(t * .17)))), b = smoothstep(.5, .0, length(p - vec2(-.6 * cos(t * .11), -.2 + .2 * sin(t * .15))));
    s = (.55 + .8 * a + .6 * b + .25 * fbm(p * 2.)) * (.9 + .2 * hash(px));
  } else if (S == 3) {                            // light through water
    vec2 q = p * 3.2 + .5 * vec2(sin(p.y * 4. + t * .4), cos(p.x * 4. - t * .36));
    float a = 1. - abs(2. * noise(q + t * .12) - 1.), b = 1. - abs(2. * noise(q * 1.4 - t * .15 + 5.) - 1.), n = pow(a, 9.) + pow(b, 11.) + 2. * pow(a * b, 5.);
    s = .6 + n * .7; e = n * .1;
  } else if (S == 4) {                            // silk: smooth, with a sliding shine and a watered pattern
    vec2 q = p + .3 * vec2(fbm(p * 1.1 + t * .06), fbm(p * 1.1 + 4. - t * .05)); float h = fold(q, 1.25);
    vec3 n = normalize(vec3((h - fold(q + vec2(.012, 0), 1.25)) * 34., (h - fold(q + vec2(0, .012), 1.25)) * 34., 1.));
    float a = max(0., dot(n, light)); s = .2 + 2.3 * a * a * a; e = .34 * pow(max(0., dot(n, normalize(light + vec3(0, 0, 1)))), 34.);
    s *= 1. + .09 * sin(q.y * 95. + 26. * fbm(q * 2.6));
  } else if (S == 6) {                            // velvet: the face is dark, the pile shines where it turns away from you
    vec2 q = p + .16 * vec2(fbm(p * 1.4), fbm(p * 1.4 + 7.)); float h = drape(q);
    vec3 n = normalize(vec3((h - drape(q + vec2(.01, 0))) * 30., (h - drape(q + vec2(0, .01))) * 30., 1.));
    float g = 1. - n.z, l = .5 + .5 * dot(normalize(n.xy + 1e-4), normalize(light.xy)), brushed = smoothstep(.42, .6, fbm(q * vec2(2.2, 1.1) + 9.));
    s = .1 + .22 * h + g * g * (.35 + 3.4 * l * l) + .3 * brushed * (.3 + g);
    s *= (.8 + .4 * hash(px)) * (.86 + .28 * noise(px * vec2(.8, .22)));
  } else if (S == 5) {                            // curtains of light
    float x = p.x + .22 * sin(p.y * 2.2 + t * .5) + .12 * sin(p.y * 5. - t * .7);
    float a = pow(noise(vec2(x * 3.4 + t * .12, t * .2)), 2.) + .7 * pow(noise(vec2(x * 8. - t * .2, t * .3 + 9.)), 3.);
    a *= smoothstep(-.1, .5, uv.y) * smoothstep(1.25, .7, uv.y); s = .4 + 3.2 * a; e = .12 * a;
  } else if (S == 7) {                            // old film: grain, a light leak, scratches
    float f = floor(t * 12.); s = (.75 + .08 * hash(vec2(f, 1)) + .9 * smoothstep(1., 0., distance(uv, vec2(1. + .15 * sin(t * .4), .7)))) * (.69 + .62 * hash(px + f)); e = .12 * smoothstep(.0012, 0., abs(uv.x - hash(vec2(floor(t * 1.5), 4))));
  } else if (S == 8) {                            // ink in water: plumes that curl into fine threads
    vec2 q = p * 1.25 + vec2(0, t * .03), w = vec2(fbm(q + t * .05), fbm(q + vec2(4.7, 1.9) - t * .04)); w = vec2(fbm(q + 2.6 * w), fbm(q + 2.6 * w + vec2(8.3, 2.8)));
    float n = fbm(q + 2.4 * w), v = 1. - abs(2. * fbm(q * 2. + 3.4 * w) - 1.); lens = (w - .5) * .9;
    s = .3 + 1.5 * smoothstep(.28, .72, n) + .35 * pow(v, 7.); e = .07 * pow(v, 12.);
  } else if (S == 9) { s = .42 + .3 * fbm(p * 1.4 + t * .05);
  } else if (S == 10) { s = 1.7 + .9 * fbm(p * 1.4 + t * .05);
  } else if (S == 11) { s = .5 + .55 * fbm(p * 1.1 + t * .06);         // a calm room; the record itself is #rooms-record
  } else if (S == 12) {                           // rings on water
    float w = 0.; for (int i = 0; i < 3; i++) { float k = float(i), a = fract(t * .1 + k / 3.); vec2 o = p - .45 * vec2(sin(k * 2.3 + 1.), cos(k * 3.1)); w += sin((length(o) - a * 1.5) * 42.) * exp(-pow((length(o) - a * 1.5) * 7., 2.)) * (1. - a); }
    s = .8 + .35 * fbm(p * 1.5) + w * .8; e = max(0., w) * .1;
  } else if (S == 13) {                           // stars over a dark sky
    s = .35 + .8 * pow(fbm(p * 1.6 + t * .03), 2.); for (int i = 0; i < 2; i++) { float k = 9. + 8. * float(i); vec2 q = p * k + t * .05 * (1. + float(i)), id = floor(q); float h = hash(id);
      vec2 o = fract(q) - .5 - .6 * (vec2(h, hash(id + 3.)) - .5); glow += step(.45, h) * (.35 + .65 * sin(t * (1. + h * 2.) + h * 40.)) * smoothstep(.09, .0, length(o)); } e = max(0., glow) * .55;
  } else if (S == 14) {                           // frost growing in from the window's edges
    float f = smoothstep(.3, .75, fbm(p * 9.) + .75 * max(abs(uv.x - .5), abs(uv.y - .5)) - .2); s = .75 + .4 * fbm(p * 1.5 + t * .04) + .5 * f; e = .13 * f * (.6 + .8 * hash(px));
  } else if (S == 15) {
    vec2 q = p * 1.5; q += 1.3 * vec2(fbm(q + t * .036), fbm(q + vec2(5.2, 1.3) - t * .032)); float n = fbm(q * 1.5 + t * .022); s = .3 + 8. * n * n * n;
  } else if (S == 16) {
    vec2 u = p / (d + .001); float r = .6 * noise(u * 5. + t * .16) + .4 * noise(u * 13. - t * .22); s = .4 + 5. * r * r * smoothstep(2.1, .1, d); e = .2 * r * r * smoothstep(.9, 0., d);
  } else if (S == 17) {
    float m = 0.; for (int i = 0; i < 10; i++) { float k = float(i), z = .05 + .11 * hash(vec2(k, 2.)); vec2 o = p - vec2(.95 * sin(k * 2.4 + t * (.03 + .012 * k)), .5 * cos(k * 1.7 - t * .05));
      float l = length(o); m += smoothstep(z, z - .015, l) * (.45 + .55 * smoothstep(z * .6, z, l)); } s = .6 + 1.2 * m; e = .05 * m;
  } else if (S == 18) {
    s = 1.3; for (int i = 0; i < 4; i++) { float k = float(i), y = .3 - .2 * k + .1 * sin(p.x * (1.6 + k * .7) + t * (.12 + .06 * k) + k * 2.) - p.y;
      s = mix(s, (1.75 - .22 * k) * (1. - .75 * smoothstep(0., .42, y)) * (.92 + .16 * noise(vec2(p.x * 3., y * 60.))), smoothstep(-.004, .004, y)); }
  }
  // The colours: the cover itself, flowing. Its light and dark parts keep their order, within what text can bear.
  vec3 dye = flow(p + lens);
  if (Z > .5) {                                   // Classic blend: the window's two colours soak through the picture
    float l = lum(dye); dye *= mix(lum(G) * .8, lum(D) * .95, smoothstep(0., .16, l)) / (l + .003);
    dye = mix(mix(G, D, .4) * .7, mix(vec3(lum(dye)), dye, .9), .86);
  }
  c = dye * mix(1., max(s, 0.), S == 1 ? 1. : K) + H * e * (S == 1 ? .8 : K);
  c *= 1.06 - .2 * dot(at, at);
  if (X.z > X.x) {
    vec2 o = abs(gl_FragCoord.xy - (X.xy + X.zw) * .5 * R) - (X.zw - X.xy) * .5 * R + 13., q = at * 1.5 + N.zw * 3.;
    float a = smoothstep(.3, .72, fbm(q + vec2(t * .07, -t * .05))), b = smoothstep(.42, .8, fbm(q * 1.2 + vec2(9. - t * .06, t * .08)));
    vec3 room2 = mix(mix(G, D, .12), D * mix(1.1, 1.9, V), a) + H * mix(.05, .16, V) * b;
    c = mix(c, room2 + H * rim, (S == 1 ? .4 : 1.) * (1. - smoothstep(-.5, .5, length(max(o, 0.)) - 13.)));
  }
  return c;
}
void main(){
  // A new look spreads from O like a soft wave, crossing the window as M goes from 0 to 1.
  vec2 p = (gl_FragCoord.xy - .5 * R) / R.y; vec3 c;
  float m = smoothstep(0., 1., (M * 1.5 - distance(p, O.xy) / O.z - .16 * M * (fbm(p * 2.5) - 1.)) / .5);
  c = scene() + H * .16 * (.3 + V) * m * (1. - m) * W;
  c *= pow(1. + pow(lum(c) / Y, 4.), -.25);          // a soft ceiling, so grey text stays readable
  gl_FragColor = vec4(pow(c, vec3(1. / 2.2)) + (hash(gl_FragCoord.xy + fract(T)) - .5) / 255., mix(1., m, W));
}
`;

  /* Fallback until the first cover arrives. */
  let sample = [[92, 94, 100]];   // graphite until the first cover has loaded
  sample.swatches = [{ rgb: sample[0], lab: Lux.rgbToOklab(sample[0]), share: 1 }];

  const Flow = (function () {
    const soft = document.createElement('canvas');
    soft.width = soft.height = 128;
    const pen = soft.getContext('2d');
    const small = Object.assign(document.createElement('canvas'), { width: 40, height: 40 }).getContext('2d', { willReadFrequently: true });
    let gl = null, at = {}, textures = [], cover = null, clock = 40, last = 0, look = null, old = null, beside = null, wave = 1, pace = 1, origin = [0, 0, 1], spot = -1, want = {}, bare = true;

    const PACE = { slow: 0.8, medium: 1.8, fast: 2.7 }, LEVEL = { subtle: 0, medium: 0.5, high: 1 };

    /* The sidebar's place on the canvas, 0 to 1 from the bottom left. */
    function sidebar() {
      const node = !full() && flag('side') && document.querySelector('[data-rooms-area="right-sidebar"], aside.NowPlayingView');
      const box = node && node.getBoundingClientRect();
      return box && box.width > 120 ? [box.left / innerWidth, 1 - box.bottom / innerHeight, box.right / innerWidth, 1 - box.top / innerHeight] : [0, 0, 0, 0];
    }

    /* The sheets of glass: the window's panels, or one big sheet in the full-screen player. */
    function sheets() {
      const boxes = full() ? [{ left: 10, top: 10, right: innerWidth - 10, bottom: innerHeight - 10, width: 999 }]
        : AREAS.filter(a => a !== 'global-nav').map(a => document.querySelector(`[data-rooms-area="${a}"]`)).filter(Boolean).map(n => n.getBoundingClientRect());
      const flat = boxes.filter(b => b.width > 40).flatMap(b => [b.left / innerWidth, 1 - b.bottom / innerHeight, b.right / innerWidth, 1 - b.top / innerHeight]);
      return [...flat, ...Array(20).fill(0)].slice(0, 20);
    }

    function start() {
      gl = backdrop.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: stored('power') === 'light' ? 'low-power' : 'high-performance' });
      if (!gl) return;                                 // no graphics card: the plain ground colour stays
      const program = gl.createProgram();
      for (const [type, source] of [[gl.VERTEX_SHADER, 'attribute vec2 v; void main(){ gl_Position = vec4(v, 0, 1); }'], [gl.FRAGMENT_SHADER, SHADER]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.error('[Rooms]', gl.getProgramInfoLog(program)); gl = null; return; }
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(gl.getAttribLocation(program, 'v'), 2, gl.FLOAT, false, 0, 0);
      for (const name of 'RTMKVXOABSFNGDHWQUYZJ') at[name] = gl.getUniformLocation(program, name);
      textures = [gl.createTexture(), gl.createTexture()];
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE);
      gl.uniform1i(at.A, 0);
      gl.uniform1i(at.B, 1);
      beside = null;
      if (!cover) setCover(null);
      upload(0);
      upload(1);
    }

    function upload(slot) {
      gl.activeTexture(gl.TEXTURE0 + slot);
      gl.bindTexture(gl.TEXTURE_2D, textures[slot]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, soft);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, axis, gl.MIRRORED_REPEAT);
    }

    /* Brings in what was asked for since the last time, from a new random place:
       a corner, the middle of an edge, the centre, or anywhere. */
    let rolledFor = null, rolled = Math.floor(Math.random() * 5);        // "Surprise me": another pattern with every cover
    const pattern = () => (choice('ribs') === 'surprise' ? rolled : CHOICES.ribs[1].findIndex(c => c[0] === choice('ribs')));
    function change() {
      if (want.cover && cover !== rolledFor) { rolled = (rolled + 1 + Math.floor(Math.random() * 4)) % 5; rolledFor = cover; }
      const w = innerWidth / innerHeight / 2, fresh = !look || (bare && !!cover), moved = fresh || want.cover || look.style !== room;
      if (cover) bare = false;                         // the first cover appears at once; later ones spread
      old = look;
      let slot = look ? look.slot : 0;
      if (want.cover && !fresh) slot = 1 - slot;
      if (want.cover) upload(slot);
      const angle = Math.random() * 6.283;
      look = { style: room, blend: leads().stats ? 1 : 0, ribs: pattern(), slot, tone: want.tone || look.tone,
        turn: moved ? [Math.cos(angle), Math.sin(angle), (Math.random() - 0.5) * w * 1.7, (Math.random() - 0.5) * 0.8] : look.turn };
      const places = [[-w, .5], [w, .5], [-w, -.5], [w, -.5], [0, .5], [0, -.5], [-w, 0], [w, 0], [0, 0], [(Math.random() - .5) * 2 * w, Math.random() - .5]];
      spot = (spot + 1 + Math.floor(Math.random() * (places.length - 1))) % places.length;     // never the same place twice running
      const [x, y] = places[spot];
      origin = [x, y, Math.hypot(Math.abs(x) + w, Math.abs(y) + 0.5)];
      wave = fresh ? 1 : 0;
      pace = 1 / (want.slow ? 7 : want.cover || want.tone ? 3.4 : 1.8);
      backdrop.dataset.from = [x, y].map(v => v.toFixed(2));
      if (fresh) old = look;
      want = {};
    }

    const COLOURS = { velvet: 3, silk: 3, smoke: 3, vinyl: 3, winter: 3, darktones: 2, lighttones: 3, dunes: 4, rays: 3, starlight: 3 };   // the others use five
    function setCover(img = cover) {
      cover = img;
      pen.filter = 'none';
      if (img) {
        // 1,600 pixels are recoloured by the chosen palette, then blurred up to size.
        small.drawImage(img, 0, 0, 40, 40);
        const picture = small.getImageData(0, 0, 40, 40), d = picture.data, way = choice('palette'), old = leads().stats, map = [], labs = [];
        for (let i = 0; i < 1600; i++) labs.push(Lux.rgbToOklab([d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]));
        const jewels = way === 'signature' && Lux.jewels(sample), use = (jewels || sample.swatches.slice(0, COLOURS[room] || 5)).map(x => ({ ...(jewels ? { tone: x } : { ...x, tone: Lux.tone(x.rgb) }), n: 0, x: 0, y: 0 }));
        // Signature: always the same balance, by how light each pixel is beside the others; the second jewel where its hue is.
        const rank = [];
        if (jewels) labs.map((x, i) => [x[0], i]).sort((a, b) => a[0] - b[0]).forEach(([, i], place) => { rank[i] = place < 640 ? 0 : place < 1340 ? 1 : 2; });
        const two = jewels && jewels[3] && Lux.toLch(jewels[3])[2], turned = x => Math.abs((Math.atan2(x[2], x[1]) * 180 / Math.PI - two + 540) % 360 - 180);
        for (let i = 0; i < 1600; i++) {
          const lab = labs[i], best = jewels ? use[jewels[3] && Math.hypot(lab[1], lab[2]) > 0.03 && turned(lab) < 25 ? 3 : rank[i]] : use.reduce((a, b) => (near(lab, b.lab) < near(lab, a.lab) ? b : a));
          map.push(best); best.n++; best.x += i % 40; best.y += Math.floor(i / 40);
        }
        // A small colour still gets a tenth of the picture (a fifth in Signature), around where it was.
        for (const c of use) if (c.n < (jewels ? 320 : 160)) { const x = c.n ? c.x / c.n : 10 + use.indexOf(c) * 5, y = c.n ? c.y / c.n : 20; for (let i = 0; i < 1600; i++) if (Math.hypot(i % 40 - x, Math.floor(i / 40) - y) < (jewels ? 10.5 : 7.2)) map[i] = c; }
        for (let i = 0; i < 1600; i++) {
          const part = Math.max(0, Math.min(1, (14 - Math.hypot(i % 40 - 27, Math.floor(i / 40) - 13)) / 7));      // a corner for a lone colour
          [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]] = Lux.wash(old ? Lux.grade([d[i * 4], d[i * 4 + 1], d[i * 4 + 2]], old.gain, part) : map[i].tone);
        }
        small.putImageData(picture, 0, 0);
        pen.filter = old || jewels ? 'blur(7px)' : 'blur(5px)';
        pen.drawImage(small.canvas, -10, -10, 148, 148);
      }
      else sample.slice(0, 3).forEach((rgb, i) => { pen.fillStyle = `rgb(${rgb})`; pen.fillRect(i * 43, 0, 43, 128); });
      want.cover = true;
    }

    let going = 1;
    function draw(now) {
      if ((going < 0.14 && wave >= 1 && now - last < 95) || !gl || !(look || want.tone) || suspended || room === 'off') return;
      const dt = Math.min(0.1, (now - last) / 1000), side = sidebar();
      last = now;
      // Reduced motion: draw only when something changed.
      const still = calm.matches, state = [room, side, choice('visible'), full(), innerWidth, innerHeight, mini && mini.size()].join();
      if (!look || want.tone || want.cover || look.style !== room || (room === 'fluted' && look.ribs !== pattern())) {
        if (wave >= 1 || calm.matches) change(); else pace = Math.max(pace, 1.6);       // hurry the running one along
      } else if (still && wave >= 1 && draw.state === state) return;
      draw.state = state;
      // A tenth of the speed while paused, never frozen.
      const speed = PACE[choice('speed')];
      going += ((root.hasAttribute('data-room-playing') ? 1 : 0.1) - going) * Math.min(1, dt * 1.6);
      clock += calm.matches ? 0 : dt * speed * going;
      wave = calm.matches ? 1 : Math.min(1, wave + dt * pace * (speed + 1.8) / 3.6);
      const [most, part] = { light: [640, 0.34], balanced: [960, 0.5], boost: [1920, 0.8] }[choice('power')], w = Math.min(most, Math.round(innerWidth * part)), h = Math.round(w * innerHeight / innerWidth);
      if (backdrop.width !== w || backdrop.height !== h) { backdrop.width = w; backdrop.height = h; }
      gl.uniform1f(at.T, clock);
      gl.uniform1f(at.M, wave);
      gl.uniform3f(at.O, ...origin);
      const level = LEVEL[choice('visible')];
      if (mini) {
        const [a, b] = mini.size(), fit = Math.min(1, w / a, h / b), small = [Math.max(1, Math.round(a * fit)), Math.max(1, Math.round(b * fit))];
        apart(...small);
        picture(...small, level * (room === 'fluted' ? 0.42 : 0.6), 0.1, [0, 0, 0, 0], [0.012, 0.03, 0.988, 0.97, ...Array(16).fill(0)], 0.5);
        gl.readPixels(0, 0, ...small, gl.RGBA, gl.UNSIGNED_BYTE, beside.bytes);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        mini.show(...small, beside.bytes);
      }
      if (!nap) picture(w, h, level * (full() ? 0.5 : 1), full() ? 0.13 : 0.078, side, room === 'liquid' && sheets());   // full screen stays softer, as in Reelist
    }

    /* The pop-out is drawn beside the canvas, never on it: while Spotify's own window rests it would stay there. */
    function apart(w, h) {
      if (!beside) beside = { frame: gl.createFramebuffer(), sheet: gl.createTexture() };
      gl.bindFramebuffer(gl.FRAMEBUFFER, beside.frame);
      if (beside.w === w && beside.h === h) return;
      Object.assign(beside, { w, h, bytes: new Uint8Array(w * h * 4) });
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, beside.sheet);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, beside.sheet, 0);
    }

    /* One picture, w by h, from the lower left corner. most: the brightest a surface may be, more where the text is large. */
    function picture(w, h, level, most, side, glass, zoom = 1) {
      gl.viewport(0, 0, w, h);
      gl.uniform2f(at.R, w, h);
      gl.uniform1f(at.K, 0.3 + level * 0.8);
      gl.uniform1f(at.V, level);
      gl.uniform1f(at.Y, most);
      gl.uniform1f(at.J, zoom);                          // a small window gets larger, calmer shapes
      gl.uniform4f(at.X, ...side);
      if (room === 'liquid') gl.uniform4fv(at.Q, glass);
      for (const [l, spreading] of wave < 1 ? [[old, 0], [look, 1]] : [[look, 0]]) {
        gl.uniform1i(at.S, ROOMS.findIndex(r => r[0] === l.style) - 1);
        gl.uniform1f(at.F, l.slot);
        gl.uniform1f(at.U, l.ribs);
        gl.uniform1f(at.Z, l.blend);
        gl.uniform4f(at.N, ...l.turn);
        ['G', 'D', 'H'].forEach((name, i) => gl.uniform3fv(at[name], l.tone.slice(i * 3, i * 3 + 3)));
        gl.uniform1f(at.W, spreading);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    }

    backdrop.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; });
    backdrop.addEventListener('webglcontextrestored', start);
    start();
    animate(draw, 'back', true);
    const linear = v => Math.pow(v / 255, 2.2);
    return { setCover, setTone(next, slow) { want.tone = [...next['--lux-ground'], ...next['--lux-mid'], ...next['--lux-metal']].map(linear); want.slow = slow && !want.cover; } };
  })();

  /* Spotify's own colours. Every change restyles the whole app, so they walk to
     the next palette in six steps, a second apart, rather than every frame. */
  let lead = 0, shown = null, walk = 0, falling = null;
  function paint(slowly) {
    const list = leads(), real = list.real || list.length, turn = lead % 2 && real > 1 ? 1 + (lead >> 1) % (real - 1) : 0;     // every second turn is the main colour's
    const next = list.stats ? Lux.blend(list.map((c, i) => (i < real ? list[(i + turn) % real] : c)), list.stats.meanL, list.stats.grey) : Lux.palette(choice('palette') === 'signature' ? Lux.jewels([...list.slice(turn), ...list.slice(0, turn)])[1] : list[turn], sample.meanL || 0.4);
    for (const name in next) next[name] = Lux.wash(next[name]);
    const from = shown, STEPS = slowly && from ? 6 : 1;
    Flow.setTone(next, slowly);
    if (falling && falling.kind === mood()) falling.dye();
    clearInterval(walk);
    let step = 0;
    const move = () => {
      step++;
      shown = {};
      for (const name in next) {
        const rgb = shown[name] = step === STEPS ? next[name] : Lux.mixLab(from[name], next[name], step / STEPS);
        root.style.setProperty(name, `rgb(${rgb.join(' ')})`);
        root.style.setProperty(name + '-rgb', rgb.join(','));
      }
      if (step === STEPS) { clearInterval(walk); setCursor(); }
    };
    if (STEPS > 1) walk = setInterval(move, 1000);
    move();
  }

  /* Now and then the next colour of the cover takes the lead. */
  let waited = 0;
  setInterval(() => {
    if (!flag('drift') || nap || suspended || room === 'off' || calm.matches) return;
    if ((leads().real || leads().length) < 2 || ++waited < { slow: 40, medium: 22, fast: 10 }[choice('speed')]) return;
    waited = 0;
    lead++;
    paint(true);
  }, 1000);

  function coverUrl() {
    const item = Spicetify.Player.data && Spicetify.Player.data.item;
    const meta = (item && item.metadata) || {};
    const shown = document.querySelector('[data-testid="now-playing-bar"] img');
    const url = meta.image_xlarge_url || meta.image_url || (item && item.images && item.images[0] && item.images[0].url) || (shown && shown.src);
    if (!url) return null;
    if (url.startsWith('spotify:image:')) return 'https://i.scdn.co/image/' + url.slice(14);
    return url.startsWith('https://') ? url : null;    // local files have no readable cover
  }

  let wanted = null;
  function sampleCover() {
    const url = coverUrl();
    if (!url || url === wanted) return;
    wanted = url;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (url !== wanted) return;                      // skipped on before it loaded
      const found = dominant(img);
      if (found) { const first = !sample.real; sample = found; lead = 0; if (first) shown = null; paint(); Flow.setCover(img); markPressed(); press(); }
    };
    img.onerror = () => { if (url === wanted) wanted = null; };
    img.src = url;
  }

  // --------------------------------------------------------------- layout --

  /* Spotify's class names are hashed and change between releases; its CSS grid
     area names have not. So panels are recognised by the area they fill. */
  const AREAS = ['main-view', 'left-sidebar', 'right-sidebar', 'global-nav', 'now-playing-bar'];
  let grid = null;
  const gridWatcher = new MutationObserver(tagPanels);

  /* Read again every time: Spotify may finish its top bar later than we start, and
     gives it another place when a banner comes or goes. */
  function tagPanels() {
    if (!grid) return;
    const rows = [...grid.children].map(node => [node, getComputedStyle(node)]);
    for (const [node, cs] of rows) {
      const area = cs.gridRowEnd, nav = area === 'global-nav';
      // Overlays such as cinema mode span several areas; leave those opaque. The top bar may take the banner's row too.
      const tall = nav && cs.gridRowStart !== area;
      if (!AREAS.includes(area) || !(tall || (cs.gridRowStart === area && cs.gridColumnStart === area))) continue;
      if (node.dataset.roomsArea !== area) node.dataset.roomsArea = area;
      if (!nav) continue;
      node.toggleAttribute('data-rooms-tall', tall);
      // Under an empty banner row there are two gaps to close, not one.
      const empty = !tall && getComputedStyle(grid).gridTemplateAreas.includes('top-banner') && !rows.some(([n, c]) => c.gridRowStart === 'top-banner' && n.offsetHeight);
      node.style.setProperty('--rooms-lift', empty ? 2 : 1);
      gridWatcher.observe(node, { attributes: true, attributeFilter: ['class'] });
    }
  }

  function findGrid() {
    const main = document.querySelector('#main-view, .Root__main-view');
    let node = main && main.parentElement;
    while (node && getComputedStyle(node).display !== 'grid') node = node.parentElement;
    if (!node || node === grid) return;
    grid = node;
    grid.dataset.roomsArea = 'root';
    gridWatcher.disconnect();
    gridWatcher.observe(grid, { childList: true });
    tagPanels();
  }

  // ------------------------------------------------------------- settings --

  function el(tag, props, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  }
  const icon = path => `<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="${path}"/></svg>`;
  const iconButton = (label, path, onclick, extra = '') =>
    el('button', { type: 'button', className: 'rooms-icon ' + extra, title: label, ariaLabel: label, innerHTML: icon(path), onclick });

  /* The logo: ROOM, and in softer lines what makes ALONE of the same letters: the bar of A in the leg of R, L before the O, an O of its own, N inside M, E on its side. */
  const logo = () => el('div', { className: 'rooms-logo', role: 'img', ariaLabel: 'Room Alone', innerHTML: `<svg viewBox="-2 -2 531 194" fill="#fff" fill-rule="evenodd"><path d="M0 0h18v190h-18z"/><path d="M17 0H52a42 47.5 0 0 1 0 95H17zM17 4V91H43a32 43.5 0 0 0 0-87z"/><path d="M15 94H35C54 133 62 176.7 104 187.15C105 190 100 190 94 190C58 192 44 157.7 15 94z"/><g transform="translate(116)"><path d="M50 0a50 95 0 0 1 0 190a50 95 0 0 1 0-190zM50 4a32 91 0 0 0 0 182a32 91 0 0 0 0-182z"/></g><g transform="translate(344)"><path d="M0 0h4.5v190h-4.5z"/><path d="M0 0h20L75 190h-20z"/><path d="M126.5 0h4.5L69.5 190h-4.5z"/><path d="M114 0h18v190h-18z"/></g><g opacity=".62"><path d="M17 143h30v4h-30zM108 0h4v190h-4zM112 186h84v4h-84zM409 0h4v182h-4zM475 0h52v4h-52zM475 92h40v4h-40zM475 186h52v4h-52z"/><g transform="translate(230)"><path d="M50 0a50 95 0 0 1 0 190a50 95 0 0 1 0-190zM50 4a46 91 0 0 0 0 182a46 91 0 0 0 0-182z"/></g></g></svg>` });

  const current = kind => (kind === 'font' || kind === 'room' ? localStorage.getItem(kind === 'font' ? FONT_KEY : KEY) : stored(kind));
  function markPressed() {
    document.querySelectorAll('.rooms-row button[data-kind]').forEach(b =>
      b.setAttribute('aria-pressed', String(b.dataset.id === current(b.dataset.kind))));
    document.querySelectorAll('[data-only]').forEach(e => { e.hidden = current('room') !== e.dataset.only; });
    document.querySelectorAll('.rooms-swatches').forEach(e => e.replaceChildren(...inUse(e.dataset.way).map(rgb => { const dot = el('i'); dot.style.background = `rgb(${rgb})`; return dot; })));
  }

  function setChoice(name, id, save = true) {
    delete trial[name];
    if (save) localStorage.setItem('rooms:' + name, id); else if (id !== stored(name)) trial[name] = id;
    if (name === 'tone' || name === 'palette' || (name === 'fall' && flag('tint'))) { paint(); Flow.setCover(); }
    show();
    press();
    markPressed();
  }

  /* "Surprise me" for the style and the font: another one with every song. */
  const SURPRISE = ['surprise', 'Surprise me'], rolled = {};
  function roll(kind, list, again) {
    if (again || !rolled[kind]) { const others = list.slice(1).filter(x => x[0] !== rolled[kind]); rolled[kind] = others[Math.floor(Math.random() * others.length)][0]; }
    return rolled[kind];
  }
  function surprise() {
    if (current('room') === 'surprise' && !putBack) { roll('room', ROOMS, true); setRoom('surprise', false); }
    if (current('font') === 'surprise' && !putBack) { roll('font', FONTS, true); setFont('surprise', false); }
  }

  function setRoom(id, save = true) {
    if (id !== 'surprise' && !ROOMS.some(r => r[0] === id)) id = 'fluted';
    room = id === 'surprise' ? roll('room', ROOMS, save) : id;
    if (save) localStorage.setItem(KEY, id);
    Lux.setMode(room);
    paint();
    Flow.setCover();
    show();
    markPressed();
  }

  /* Style and font are attributes on <html>. All of them come off while
     another extension, or Spotify, has its own full screen up. */
  function show() {
    root.dataset.room = room;
    root.dataset.roomsFont = font;
    root.toggleAttribute('data-rooms-hand', ['couture', 'signature', 'parisian', 'romance', 'notebook', 'tempting'].includes(font));
    root.dataset.roomsButtons = choice('buttons');
    root.dataset.roomsCover = choice('cover');
    root.dataset.roomsVisible = choice('visible');
    root.toggleAttribute('data-rooms-side', flag('side'));
    setCursor();
    if (suspended || room === 'off') delete root.dataset.room;
    if (suspended || font === 'default') delete root.dataset.roomsFont;
    fall();
    press();
  }

  const SHAPES = {
    heart: 'M12 20.5C5 15 3 11.5 3.6 8.3 4.4 4.6 9.7 4 12 8c2.3-4 7.6-3.4 8.4.3C21 11.5 19 15 12 20.5z',
    petal: 'M12 21.5C5.5 17 4 10.5 7 5.5c1.5-2.5 3.6-2.5 5-.5 1.6-2.4 4-1.5 5 .8 2.6 5.6.8 11.7-5 15.7z',
    round: ''
  };
  function setCursor() {
    const shape = mood() === 'romantic' ? 'heart' : choice('words') === 'petals' ? 'petal' : 'round', colour = root.style.getPropertyValue('--lux-metal-high');
    const body = shape === 'round'                     // a small light inside a thin ring
      ? `<circle cx="12" cy="12" r="9" fill="${colour}" fill-opacity=".14" stroke="${colour}" stroke-opacity=".75" stroke-width="1.2"/><circle cx="12" cy="12" r="3" fill="${colour}"/>`
      : `<path d="${SHAPES[shape]}" fill="${colour}" fill-opacity=".9" stroke="#000" stroke-opacity=".45" stroke-linejoin="round"/>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24">${body}</svg>`;
    root.style.setProperty('--rooms-cursor', `url("data:image/svg+xml,${encodeURIComponent(svg)}") 12 12, auto`);
  }

  function checkOthers() {
    const other = !full() && !!(document.fullscreenElement ||
      document.querySelector('#lyrics-fullscreen-container, #fad-main, body.fad-activated, body.fsd-activated, #SpicyLyricsPage.Fullscreen'));
    if (other !== suspended) { suspended = other; show(); }
  }

  // ---------------------------------------------------------------- snow and petals --

  /* Every shape is drawn once and then only moved. */
  function petalShapes() {
    const round = g => { g.beginPath(); g.arc(50, 50, 48, 0, 6.29); g.fill(); };
    const bubble = g => { round(g); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.arc(50, 50, 36, 3.5, 4.5); g.stroke(); };
    const arms = (g, n, draw) => { for (let i = 0; i < n; i++) { g.save(); g.translate(50, 50); g.rotate(i * 6.2832 / n); draw(); g.restore(); } };
    const flake = g => { g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineCap = 'round'; arms(g, 6, () => g.stroke(new Path2D('M0 0V-44M0 -20L-11 -31M0 -20L11 -31M0 -33L-8 -41M0 -33L8 -41'))); };
    const star = g => { g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 20 : 47, a = i * 0.6283 - 1.5708; g.lineTo(50 + r * Math.cos(a), 52 + r * Math.sin(a)); } g.lineJoin = 'round'; g.fill(); };
    const bauble = g => { g.beginPath(); g.arc(50, 56, 38, 0, 6.29); g.fill(); g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(36, 42, 6, 11, 0.6, 0, 6.29); g.fill(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 4; g.beginPath(); g.ellipse(50, 56, 37, 9, 0, 0, 3.14); g.stroke(); g.fillStyle = '#e8c56a'; g.fillRect(42, 10, 16, 10); g.strokeStyle = '#e8c56a'; g.lineWidth = 3; g.beginPath(); g.arc(50, 7, 5, 0, 6.29); g.stroke(); };
    const cane = g => { const hook = new Path2D('M36 92V34A17 17 0 0 1 70 34V42'); g.lineCap = 'round'; g.lineWidth = 17; g.strokeStyle = '#f7f1ec'; g.stroke(hook); g.lineCap = 'butt'; g.setLineDash([10, 10]); g.strokeStyle = '#d3222f'; g.stroke(hook); };
    // Lips: a bowed upper one, a full lower one, and the fine creases of a print.
    const kiss = g => {
      g.fill(new Path2D('M4 45C18 30 31 18 41 20C46 21 48 24 50 27C52 24 54 21 59 20C69 18 82 30 96 45C80 43 65 41 50 46C35 41 20 43 4 45z')); g.fill(new Path2D('M9 51C24 49 38 49 50 53C62 49 76 49 91 51C82 70 67 82 50 82C33 82 18 70 9 51z'));
      g.globalCompositeOperation = 'destination-out'; g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1.6;
      g.stroke(new Path2D('M24 33L27 42M34 25L36 42M44 23L45 42M56 23L55 42M66 25L64 42M76 33L73 42M22 55L27 64M32 54L36 74M43 55L45 79M57 55L55 79M68 54L64 74M78 55L73 64'));
    };
    const shape = (size, colours, path) => {
      const c = el('canvas', { width: size, height: size }), g = c.getContext('2d'), paint = g.createRadialGradient(...(path === round ? [size / 2, size / 2] : [size * .42, size * .3]), 1, size / 2, size / 2, size * .6);
      colours.forEach((colour, i) => paint.addColorStop(i / (colours.length - 1), colour));
      g.fillStyle = paint;
      g.scale(size / 100, size / 100);
      path(g);
      return c;
    };
    const petal = g => { g.fill(new Path2D('M50 96C18 78 6 44 22 18C30 6 42 6 50 16C60 4 74 8 80 22C92 48 80 80 50 96z')); g.strokeStyle = 'rgba(255,235,240,.28)'; g.lineWidth = 2; g.stroke(new Path2D('M50 90C44 66 46 42 50 22')); };
    const heart = g => g.fill(new Path2D('M50 90C14 62 6 44 10 28C15 8 40 6 50 28C60 6 85 8 90 28C94 44 86 62 50 90z'));
    const maple = g => g.fill(new Path2D('M50 97L48.5 73C38 77 28 78 20 76L25 68L6 52L14 48L10 34L24 37L28 30L38 44L34 18L43 23L50 5L57 23L66 18L62 44L72 30L76 37L90 34L86 48L94 52L75 68L80 76C72 78 62 77 51.5 73L51.5 97z'));
    const leaf = g => { g.fill(new Path2D('M50 98L49 85C22 75 16 40 50 4C84 40 78 75 51 85z')); g.strokeStyle = 'rgba(60,25,5,.3)'; g.lineWidth = 2; g.stroke(new Path2D('M50 88V20M50 66L33 50M50 66L67 50M50 48L38 36M50 48L62 36')); };
    const paths = { petal, heart, kiss, maple, leaf, bubble, flake, star, bauble, cane, glow: round }, sets = Lux.petals();
    return Object.fromEntries(Object.keys(sets).map(k => [k, sets[k].map(c => shape(k === 'heart' ? 56 : 72, c, paths[k]))]));
  }

  /* What falls. up: it rises instead. fine: drawn at a half or full size. */
  const FALLS = {
    snow: { n: 130, fine: 2 }, rain: { n: 90 },
    romantic: { n: 34, types: ['petal', 'heart', 'petal', 'kiss', 'petal', 'heart', 'petal'] }, autumn: { n: 32, types: ['maple', 'leaf'] },
    christmas: { n: 50, types: ['flake', 'bauble', 'flake', 'cane', 'flake', 'star'] },
    ocean: { n: 34, types: ['bubble'], up: 0.03 }, night: { n: 40, types: ['glow'], up: 0.008 }, sunny: { n: 26, types: ['glow'], up: 0.012 }
  };
  const SIZES = { heart: 12, kiss: 15, petal: 13, maple: 13, leaf: 13, flake: 7, bauble: 11, cane: 14, star: 9, bubble: 5, glow: 6 };
  const UPRIGHT = ['heart', 'kiss', 'bauble', 'cane'];   // these only rock a little

  /* The song's own pace: 1 is ordinary, a quiet ballad about 0.5, a loud fast song 1.6, a paused one 0.1.
     From Spotify's analysis, or else from how quickly the words are sung. */
  let song = {};
  const playing = () => !!Spicetify.Player.data && Spicetify.Player.isPlaying();
  async function study() {
    const item = Spicetify.Player.data && Spicetify.Player.data.item;
    if (!falling || !item || song.uri === item.uri) return;
    const mine = song = { uri: item.uri };
    try {
      const data = await Spicetify.getAudioData(item.uri), track = data.track || {};
      if (song !== mine || !(track.tempo > 0)) return;
      Object.assign(mine, { tempo: track.tempo, loud: Number(track.loudness) || -9, parts: data.sections || [] });
    } catch (_) { /* no analysis for this song */ }
  }
  function songPace() {
    if (!playing()) return 0.1;
    if (!flag('pace')) return 1;
    if (song.tempo) {
      const t = Spicetify.Player.getProgress() / 1000, part = song.parts.filter(p => p.start <= t).pop() || {};
      return Math.max(0.4, Math.min(1.7, (part.tempo || song.tempo) / 112 * 10 ** (((part.loudness || song.loud) + 9) / 28)));
    }
    const lines = player ? player.lines.filter(l => l.text && l.at >= 0) : [], long = lines.length > 3 && (lines[lines.length - 1].at - lines[0].at) / 1000;
    return long > 20 ? Math.max(0.5, Math.min(1.5, lines.reduce((n, l) => n + l.text.split(/\s+/).length, 0) / long / 2)) : 1;
  }
  /* Water on the cover, the way it looks in life: it has no colour, it only bends the picture
     behind it. Drops are drawn as heights into a small map, and the shader reads the picture through them. */
  const WATER = `precision highp float; uniform sampler2D P, M; uniform vec2 R; uniform float K; uniform vec4 C;
    void main(){
      vec2 p = vec2(gl_FragCoord.x, K * R.y - gl_FragCoord.y) / K, e = vec2(1, 0);
      float d = texture2D(M, p / R).r;
      vec2 g = vec2(texture2D(M, (p + e) / R).r - texture2D(M, (p - e) / R).r, texture2D(M, (p + e.yx) / R).r - texture2D(M, (p - e.yx) / R).r);
      float in_ = smoothstep(.12, .4, d);
      vec2 q = clamp((p + g * 46. * in_) / R, .002, .998);
      vec3 c = texture2D(P, C.xy + q * C.zw).rgb;
      vec3 n = normalize(vec3(-g * 4. * in_, 1.));
      float l = dot(n, normalize(vec3(-.45, -.75, .55))) - .53;                       // light from above, on the slopes
      c *= 1. + clamp(l * .75, -.3, .3);
      c *= 1. - .3 * smoothstep(.02, .3, texture2D(M, (p - vec2(1, 3)) / R).r) * (1. - in_);      // a drop's own shadow
      c += (pow(max(dot(n, normalize(vec3(-.32, -.62, .72))), 0.), 70.) * .75 * in_) * vec3(.95, .98, 1.);
      gl_FragColor = vec4(c, 1.);
    }`;
  function waterGlass() {
    const node = el('canvas', { id: 'rooms-water' }), gl = node.getContext('webgl', { antialias: false, depth: false, powerPreference: stored('power') === 'light' ? 'low-power' : 'high-performance' }), map = el('canvas'), g = map.getContext('2d'), at = {};
    const stop = () => { node.remove(); const end = gl && gl.getExtension('WEBGL_lose_context'); if (end) end.loseContext(); };
    if (!gl) return { draw() {}, stop };
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, 'attribute vec2 v; void main(){ gl_Position = vec4(v, 0, 1); }'], [gl.FRAGMENT_SHADER, WATER]]) { const shader = gl.createShader(type); gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader); }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.error('[Rooms]', gl.getProgramInfoLog(program)); return { draw() {}, stop }; }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(gl.getAttribLocation(program, 'v'), 2, gl.FLOAT, false, 0, 0);
    for (const name of 'PMRKC') at[name] = gl.getUniformLocation(program, name);
    const load = (slot, source) => {
      gl.activeTexture(gl.TEXTURE0 + slot);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
    };
    for (const slot of [0, 1]) {
      gl.activeTexture(gl.TEXTURE0 + slot);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.uniform1i(at['PM'[slot]], slot);
    }
    const dome = stops => { const k = el('canvas', { width: 64, height: 64 }), c = k.getContext('2d'), p = c.createRadialGradient(32, 32, 0, 32, 32, 32); stops.forEach(([u, v]) => p.addColorStop(u, `rgba(255,0,0,${v})`)); c.fillStyle = p; c.fillRect(0, 0, 64, 64); return k; };
    const drop = dome([[0, 1], [0.3, 0.95], [0.55, 0.81], [0.75, 0.6], [0.9, 0.33], [1, 0]]);
    let src = '', ready = false;
    return { stop, draw(box, { runs, beads }) {
      const w = Math.round(box.width), h = Math.round(box.height), k = Math.min(devicePixelRatio || 1, 1.5);
      if (node.previousElementSibling !== player.cover) player.cover.after(node);
      if (player.cover.src !== src) {
        src = player.cover.src; ready = false; node.style.opacity = 0;
        const img = new Image(), mine = src;
        img.crossOrigin = 'anonymous';
        img.onload = () => { if (mine !== src) return; load(0, img); const a = img.naturalWidth, b = img.naturalHeight, z = Math.min(a, b); gl.uniform4f(at.C, (a - z) / 2 / a, (b - z) / 2 / b, z / a, z / b); ready = true; node.style.opacity = 1; };
        img.src = src;
      }
      if (!ready) return;
      if (map.width !== w || map.height !== h) { map.width = w; map.height = h; node.width = Math.round(w * k); node.height = Math.round(h * k); gl.viewport(0, 0, node.width, node.height); }
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'screen';
      const put = (x, y, rx, ry) => g.drawImage(drop, x - box.left - rx, y - box.top - ry, rx * 2, ry * 2);
      for (const b of beads) put(b.x, b.y, b.r * 1.35 * b.wide, b.r * 1.4 / b.wide);
      g.lineCap = 'round';
      for (const r of runs) {
        const fade = r.done ? Math.max(0, 1 - r.done) : 1, all = r.path;
        // The tail thins out behind the drop.
        for (let i = 1; i < all.length; i++) { const u = i / all.length; g.globalAlpha = 0.5 * u * fade; put(all[i][0], all[i][1], r.w * (0.35 + 0.65 * u), r.w * 1.3 + 3); }
        g.globalAlpha = fade;
        if (!r.done) { put(r.x, r.y, r.w * 1.35, r.w * 1.8); put(r.x, r.y - r.w, r.w * 0.95, r.w * 2.2); }
      }
      g.globalAlpha = 1;
      load(1, map);
      gl.uniform2f(at.R, w, h); gl.uniform1f(at.K, k);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } };
  }

  /* A mood over the whole window. In full screen things settle on the album and on the
     filled part of the progress bar, until the mouse sweeps them off, the bar is pulled
     back, or the song ends; then they simply drop. Rain gathers and runs down the cover. */
  function fall() {
    const kind = suspended ? 'none' : mood();
    if (kind === (falling ? falling.kind : 'none')) return;
    if (falling) { falling.stop(); falling = null; }
    if (kind === 'none') return;
    const { n, types, up = 0, fine = 1 } = FALLS[kind], drawn = !!types, rain = kind === 'rain', any = Math.random;
    let shapes = drawn && petalShapes(), loose = [], splashes = [], runs = [], beads = [], drips = [], flow = 1, looked = 0, last = 0, time = 0, hand = null;
    const canvas = el('canvas', { id: 'rooms-snow' }), pen = canvas.getContext('2d');
    canvas.setAttribute('aria-hidden', 'true');
    // heap: how high the pile is along the top; base: how far each letter's top lies below the tallest (null: a gap);
    // most: how high it may get; till: how much of the top can hold anything; size: of the pieces lying there.
    const ledge = (node, most, size, more) => ({ node, most, size, till: () => 1, heap: new Float32Array(48), base: Array(48).fill(0), pile: [], water: 0, held: 1, box: null, ...more });
    const ledges = [ledge(() => player.cover, 24, 1), ledge(() => player.seek, 11, 0.7, { till: () => player.seek.value / (player.seek.max || 1) }),
      ledge(() => player.title, 6, 0.5, { text: true }), ledge(() => player.artist, 4, 0.4, { text: true })], [album] = ledges;
    const ruler = el('canvas').getContext('2d');
    /* The outline of a name: every letter as tall as it is drawn (its first line only). */
    const outline = l => {
      const e = l.node(), all = e.getBoundingClientRect(), text = e.firstChild, font = getComputedStyle(e).font, key = [e.textContent, font, Math.round(all.left), Math.round(all.top), Math.round(all.width)].join();
      if (key === l.key) return l.box;
      l.key = key;
      if (!text || !text.length) return null;
      ruler.font = font;
      const range = document.createRange(), letters = [];
      for (let i = 0; i < text.length; i++) {
        range.setStart(text, i); range.setEnd(text, i + 1);
        const r = range.getBoundingClientRect(), size = ruler.measureText(text.data[i]);
        if (letters.length && r.top > letters[0].r.top + 6) break;
        letters.push({ r, top: text.data[i].trim() ? r.top + (r.height - size.fontBoundingBoxAscent - size.fontBoundingBoxDescent) / 2 + size.fontBoundingBoxAscent - size.actualBoundingBoxAscent : null });
      }
      const drawnOnes = letters.filter(x => x.top !== null);
      if (!drawnOnes.length) return null;
      const left = drawnOnes[0].r.left, right = drawnOnes[drawnOnes.length - 1].r.right, top = Math.min(...drawnOnes.map(x => x.top));
      l.base = Array.from({ length: 48 }, (_, i) => { const x = left + (i + 0.5) / 48 * (right - left), on = letters.find(c => x >= c.r.left && x <= c.r.right); return on && on.top !== null ? on.top - top : null; });
      return { left, right, top, bottom: drawnOnes[0].r.bottom - 4, width: right - left, height: drawnOnes[0].r.bottom - 4 - top };
    };
    const low = l => Math.max(...l.base);                 // the shortest letter
    /* The stretches of a ledge between two gaps, as [first, last]. */
    const stretches = l => l.base.reduce((list, b, i) => { if (b !== null && i < 48 * l.held) { if (i && l.base[i - 1] !== null && list.length) list[list.length - 1][1] = i; else list.push([i, i]); } return list; }, []);
    const bin = u => Math.max(0, Math.min(47, Math.floor(u * 48)));
    const flakes = Array.from({ length: n / (calm.matches ? 3 : 1) }, (_, i) => {
      const depth = any(), type = types && types[i % types.length];
      return { x: any(), y: any(), sway: any() * 6.28, turn: any() * 6.28, spin: (any() - 0.5) * 0.9, type, pick: Math.floor(any() * 60),
        fall: up ? -up - depth * 0.03 : rain ? 0.2 + depth * 0.22 : 0.03 + depth * (drawn ? 0.035 : 0.07),
        r: drawn ? SIZES[type] + depth * SIZES[type] * 0.95 : 1 + depth * 2.8, alpha: rain ? 0.07 + depth * 0.16 : (drawn ? 0.5 : 0.35) + depth * (drawn ? 0.4 : 0.5) };
    });
    const tell = () => Object.assign(canvas.dataset, { pile: Math.round(ledges.reduce((sum, l) => sum + (drawn ? l.pile.length : l.heap.reduce((a, b) => a + b)), 0)), water: album.water.toFixed(1), loose: loose.length + drips.length, runs: runs.length, beads: beads.length, slide: Math.round(Math.max(0, ...runs.filter(r => !r.done).map(r => r.v * (r.on === album ? { slow: 2.5, medium: 5, fast: 10 }[choice('speed')] : 2) * Math.min(1.25, flow)))), pace: flow.toFixed(2) });
    const sum = l => l.heap.reduce((a, b) => a + b);
    /* Let go of everything between two places on a ledge: it drops where it is. push: the mouse's way. */
    const drop = (l, from, to, push = 0, wait = 0) => {
      const { box, heap } = l;
      if (!box) return;
      const let1 = (u, high, more) => loose.push({ x: box.left + u * box.width, y: box.top + (l.base[bin(u)] || 0) - high, vx: push * (0.5 + any()), vy: 0, most: 45 + any() * 55, wait: any() * wait, spin: (any() - 0.5) * 1.6, turn: any() * 6.28, sway: any() * 6.28, alpha: 0.9, ...more });
      l.pile = l.pile.filter(f => f.u < from || f.u > to || let1(f.u, f.up, { type: f.type, pick: f.pick, r: f.r * l.size, turn: f.turn }) < 0);
      for (let i = Math.max(0, Math.floor(from * 48)); i <= Math.min(47, Math.floor(to * 48)); i++) {
        if (!drawn) for (let k = Math.min(3, Math.ceil(heap[i] / 4)); k > 0; k--) let1((i + any()) / 48, any() * heap[i], { r: (1.6 + any() * 3) * Math.max(0.6, l.size) });
        heap[i] = 0;
      }
      if (rain && l.water > 0.5) {
        for (let k = Math.ceil(l.water * (to - from) * 5); k > 0; k--) drips.push({ x: box.left + (from + any() * (to - from)) * box.width, y: box.top, vx: push, vy: 0, r: 1.5 + any() * 2, on: l });
        l.water *= 1 - (to - from);
      }
    };
    /* True if the flake came to rest. Near the ends a pile cannot get as high. */
    const settle = (l, f, x, y, step) => {
      const { box, heap } = l, u = (x - box.left) / box.width, at = Math.floor(u * 48), end = l.held, r = f.r * l.size;
      // Low letters take more, until all are level; then no more stays.
      if (u < 0.01 || u > end - 0.01 || l.base[at] === null || heap[at] >= Math.min(l.base[at] + l.most * (drawn ? 1 : 0.7), l.text ? 99 : Math.min(u, end - u) * 420)) return false;
      const top = box.top + l.base[at] - heap[at];
      if (y < top || y - step > top) return false;
      if (rain) { splashes.push({ x, y: top, age: 0, size: l.text ? 0.35 : 0.7 }); l.water = Math.min(9, l.water + f.r * (l === album ? 0.02 : 0.05)); return true; }
      if (drawn) l.pile.push({ u, up: heap[at] + r * 0.3, type: f.type, pick: f.pick, r: f.r, turn: UPRIGHT.includes(f.type) ? (any() - 0.5) * 1.6 : f.turn });
      const wide = drawn ? r / box.width * 48 : 2.5;
      for (let i = Math.max(0, Math.ceil(at - wide)); i <= Math.min(47, at + wide); i++) if (l.base[i] !== null) heap[i] += drawn ? r * 0.42 * (1 - Math.abs(i - at) / (wide + 1)) : r * 0.55 * (1 - Math.abs(i - at) / 3.5);
      return true;
    };
    const stamp = (f, x, y, thin = 1) => {
      pen.setTransform(Math.cos(f.turn) * thin, Math.sin(f.turn) * thin, -Math.sin(f.turn), Math.cos(f.turn), x, y);
      pen.drawImage(shapes[f.type][f.pick % shapes[f.type].length], -f.r, -f.r, f.r * 2, f.r * 2);
    };
    const plain = () => pen.setTransform(1 / fine, 0, 0, 1 / fine, 0, 0);
    const dot = (x, y, r) => { pen.beginPath(); pen.arc(x, y, r, 0, 6.29); pen.fill(); };

    /* The hand: whatever it touches on a ledge comes off, and it wipes the wet cover. */
    const sweep = e => {
      const from = hand || { x: e.clientX, y: e.clientY }, x = e.clientX, y = e.clientY, push = Math.max(-160, Math.min(160, (x - from.x) * 6));
      hand = { x, y };
      for (const l of ledges) {
        if (!l.box) continue;
        const reach = 26 / l.box.width, a = (Math.min(x, from.x) - l.box.left) / l.box.width, b = (Math.max(x, from.x) - l.box.left) / l.box.width;
        if (b < -reach || a > 1 + reach || y < l.box.top - l.most - 24 || y > l.box.top + (l === album ? 60 : 30)) continue;
        drop(l, Math.max(0, a - reach), Math.min(1, b + reach), push);
      }
      if (rain) {
        const hit = p => Math.hypot(p.x - x, p.y - y) < 34;
        for (const p of [...beads, ...runs]) if (hit(p) && !p.done) drips.push({ x: p.x, y: p.y, vx: push, vy: 0, r: 2, on: album });
        beads = beads.filter(p => !hit(p));
        runs = runs.filter(p => !hit(p));
        for (const p of runs) p.path = p.path.filter(q => Math.hypot(q[0] - x, q[1] - y) > 26);
      }
    };
    addEventListener('pointermove', sweep, { passive: true });
    const mine = falling = { kind, canvas, dye() { if (drawn) shapes = petalShapes(); },
      stop() { mine.halt(); removeEventListener('pointermove', sweep); canvas.remove(); if (glass) glass.stop(); },
      /* The song is over: everything lets go, piece by piece. */
      release() { for (const l of ledges) drop(l, 0, 1, 0, 2.4); tell(); } };
    document.body.append(canvas);

    // ------ water on the cover
    const WET = 'rgba(222,236,250,';
    const glass = rain && waterGlass();
    /* Rain on a window: drops land and sit still, join when they touch, and only a heavy one
       slides, with short rests, taking others along and leaving a little of itself behind. */
    const pour = (x, y, w, on) => runs.push({ on, x, y, w, v: 0, want: 14, path: [[x, y]], bend: any() * 6.28 });
    const land = (x, y, r) => beads.push({ x, y, r: r * 0.4, most: r, wide: 0.86 + any() * 0.26 });
    function water(dt) {
      const box = album.box, slow = dt * Math.min(1.25, flow), quick = { slow: 2.5, medium: 5, fast: 10 }[choice('speed')];
      // What stands on top spills over now and then.
      for (const l of ledges) if (l.box && l.water > 2 && runs.filter(r => r.on === l).length < (l === album ? 5 : 2) && any() < slow * 0.8) {
        const u = (0.03 + any() * 0.94) * l.held;
        if (l.base[bin(u)] === null) continue;
        pour(l.box.left + u * l.box.width, l.box.top + l.base[bin(u)], l === album ? 3.4 + any() * 1.6 : 1.3 + any(), l);
        l.water -= 1;
      }
      if (box && beads.length < 190 && any() < slow * 30) land(box.left + any() * box.width, box.top + any() * box.height, 1.1 + any() ** 3 * 4);
      for (const b of beads) b.r = Math.min(b.most, b.r + slow * 5);
      for (let i = 0; i < beads.length; i++) for (let k = i + 1; k < beads.length; k++) {
        const a = beads[i], b = beads[k], far = a.r + b.r;
        if (a.gone || b.gone || Math.abs(a.x - b.x) > far || Math.abs(a.y - b.y) > far || Math.hypot(a.x - b.x, a.y - b.y) > far * 0.95) continue;
        const A = a.r ** 3, B = b.r ** 3;                                // two drops become one
        a.x = (a.x * A + b.x * B) / (A + B); a.y = (a.y * A + b.y * B) / (A + B); a.most = Math.cbrt(a.most ** 3 + b.most ** 3); a.r = Math.max(a.r, b.r); b.gone = true;
      }
      for (const b of beads) if (b.r > 5.6 && !b.gone && runs.length < 14) { b.gone = true; pour(b.x, b.y, b.r, album); }
      beads = beads.filter(b => !b.gone && box);
      for (const r of runs) {
        if (r.done) { r.done += slow; continue; }
        if (any() < slow * 2.5) r.want = any() < 0.3 ? 0 : 8 + any() * 34;       // it rests, then goes on
        r.v += (r.want * (0.4 + r.w * 0.13) - r.v) * Math.min(1, slow * 6);
        const step = r.v * slow * (r.on === album ? quick : 2);
        r.y += step;
        r.x += Math.sin(r.y * 0.05 + r.bend) * step * 0.22;
        if (r.y - r.path[r.path.length - 1][1] > 4) { r.path.push([r.x, r.y]); if (r.path.length > 14) r.path.shift(); }
        if (r.on === album) {
          for (const b of beads) if (!b.gone && Math.hypot(b.x - r.x, Math.max(0, Math.abs(b.y - r.y) - step) * 0.8) < b.r + r.w) { b.gone = true; r.w = Math.min(8, Math.cbrt(r.w ** 3 + b.r ** 3)); r.want = Math.max(r.want, 16); }
          r.w -= step * 0.007;
          if (any() < step / 22) land(r.x + (any() - 0.5) * r.w * 0.6, r.y - r.w * 2.4, 0.9 + any() * 1.1);
          if (r.w < 3.1) { r.done = 1; land(r.x, r.y, r.w); }                   // too light to go on: a still drop again
        }
        const end = r.on.box;
        if (end && !r.done && r.y >= end.bottom) { r.done = 0.01; drips.push({ x: r.x, y: end.bottom, vx: 0, vy: 0, r: Math.min(3, r.w * 0.6), on: r.on }); }
      }
      beads = beads.filter(b => !b.gone);
      runs = runs.filter(r => r.on.box && !(r.done > 1));
      const rate = Math.max(flow, 0.35);
      for (const d of drips) {
        const y = d.y;
        d.vy = Math.min(230, d.vy + 260 * dt * rate); d.x += d.vx * dt; d.y += d.vy * dt * rate;
        for (const l of ledges) {                       // it may land on what is below
          const b = l.box, u = b && (d.x - b.left) / b.width;
          if (b && l !== d.on && y < b.top && d.y >= b.top && u > 0 && u < l.held && l.base[bin(u)] !== null) { l.water = Math.min(6, l.water + 0.3); splashes.push({ x: d.x, y: b.top, age: 0, size: 0.4 }); d.y = 1e5; }
        }
      }
      drips = drips.filter(d => d.y < innerHeight + 20);
    }
    /* A drop in the air: no colour of its own, a dark edge below and a small light above. */
    const clear = (x, y, r, long) => {
      pen.globalAlpha = 1;
      pen.fillStyle = 'rgba(210,228,245,.16)'; pen.beginPath(); pen.ellipse(x, y, r * 0.8, r * long, 0, 0, 6.29); pen.fill();
      pen.lineWidth = 0.7; pen.strokeStyle = 'rgba(0,8,20,.35)'; pen.beginPath(); pen.ellipse(x, y, r * 0.8, r * long, 0, 0.2, 2.9); pen.stroke();
      pen.fillStyle = 'rgba(255,255,255,.75)'; dot(x - r * 0.25, y - r * long * 0.45, Math.max(0.5, r * 0.22));
    };
    function wet() {
      if (album.box) glass.draw(album.box, { runs: runs.filter(r => r.on === album), beads });
      for (const r of runs) if (r.on !== album && !r.done) clear(r.x, r.y, r.w, 1.5);
      for (const l of ledges) {                          // the water lying on top
        if (!l.box || l.water < 0.3) continue;
        const { left, top, width } = l.box, short = low(l), full = Math.min(1, l.water / 6), level = l.text ? short * (1 - full) : -3 * full;
        for (const [a, z] of stretches(l)) {
          // Level over the letters: it stands on the short ones first, and rounds off at the ends.
          const from = left + a / 48 * width, to = left + Math.min(l.held, (z + 1) / 48) * width, n = Math.max(6, Math.round((to - from) / 4));
          const brim = () => { for (let i = 0; i <= n; i++) { const x = from + (to - from) * i / n, floor = l.base[bin((x - left) / width)] || 0, edge = Math.min(1, Math.sqrt(Math.min(i, n - i) * 4 / 5)); pen.lineTo(x, top + 0.5 + Math.min(floor, floor + (level - floor) * edge + 0.3 * Math.sin(x * 0.12 + time * 2.4))); } };
          pen.globalAlpha = 1; pen.fillStyle = WET + '.16)'; pen.beginPath(); brim();
          for (let i = z; i >= a; i--) pen.lineTo(Math.min(to, left + (i + 0.5) / 48 * width), top + 1.5 + l.base[i]);
          pen.fill();
          pen.strokeStyle = `rgba(255,255,255,${l.text ? 0.2 : 0.38})`; pen.lineWidth = 0.8; pen.beginPath(); brim(); pen.stroke();
        }
      }
      for (const d of drips) clear(d.x, d.y, d.r, 1.1 + Math.min(1.4, d.vy / 260));
    }

    /* Candlelight: large soft lights out of focus that breathe slowly, gold dust rising, and
       a few petals so near that they are only a blur. */
    const love = kind === 'romantic' && (() => {
      const soft = (colour, heart) => { const k = el('canvas', { width: 160, height: 160 }), g = k.getContext('2d'); g.filter = heart ? 'blur(7px)' : 'blur(9px)'; g.fillStyle = colour; g.beginPath(); if (heart) { g.translate(26, 26); g.scale(1.08, 1.08); g.fill(new Path2D('M50 90C14 62 6 44 10 28C15 8 40 6 50 28C60 6 85 8 90 28C94 44 86 62 50 90z')); } else { g.arc(80, 80, 58, 0, 6.29); g.fill(); } return k; };
      const near = colour => { const k = el('canvas', { width: 160, height: 160 }), g = k.getContext('2d'); g.filter = 'blur(6px)'; g.translate(26, 26); g.scale(1.08, 1.08); const p = g.createLinearGradient(20, 10, 70, 95); p.addColorStop(0, colour[0]); p.addColorStop(1, colour[1]); g.fillStyle = p; g.fill(new Path2D('M50 96C18 78 6 44 22 18C30 6 42 6 50 16C60 4 74 8 80 22C92 48 80 80 50 96z')); return k; };
      const lamps = [soft('#ff5a5f', true), soft('#ffb27a'), soft('#ff7a70'), soft('#ffcf8f'), soft('#ff4d5a', true)], petals = [near(['#e0404c', '#7a0d1c']), near(['#f08a86', '#a52a3a'])];
      return {
        lights: Array.from({ length: 16 }, (_, i) => ({ img: lamps[i % 5], x: any(), y: any(), r: 26 + any() * 74, own: any() * 6.28, up: 0.006 + any() * 0.01 })),
        dust: Array.from({ length: 34 }, () => ({ x: any(), y: any(), r: 0.7 + any() * 1.3, own: any() * 6.28, up: 0.012 + any() * 0.02 })),
        near: Array.from({ length: 5 }, (_, i) => ({ img: petals[i % 2], x: any(), y: any(), r: 44 + any() * 40, own: any() * 6.28, fall: 0.05 + any() * 0.03 }))
      };
    })();
    function candles(dt, W, H) {
      const go = dt * flow;
      pen.globalCompositeOperation = 'lighter';
      for (const l of love.lights) {
        l.y -= l.up * go; if (l.y < -0.15) { l.y = 1.15; l.x = any(); }
        pen.globalAlpha = 0.05 + 0.13 * (0.5 + 0.5 * Math.sin(time * 0.45 + l.own)) ** 1.5;
        pen.drawImage(l.img, l.x * W + Math.sin(time * 0.16 + l.own) * 40 - l.r, l.y * H - l.r, l.r * 2, l.r * 2);
      }
      pen.fillStyle = '#ffd9a0';
      for (const d of love.dust) {
        d.y -= d.up * go; if (d.y < -0.02) { d.y = 1.02; d.x = any(); }
        pen.globalAlpha = 0.75 * Math.max(0, Math.sin(time * 0.9 + d.own)) ** 3;
        dot(d.x * W + Math.sin(time * 0.4 + d.own) * 22, d.y * H, d.r);
      }
      pen.globalCompositeOperation = 'source-over';
    }
    function closeBy(dt, W, H) {
      for (const p of love.near) {
        p.y += p.fall * dt * flow; if (p.y > 1.15) { p.y = -0.15; p.x = any(); }
        const a = time * 0.35 + p.own;
        pen.setTransform(Math.cos(a) * (0.55 + 0.45 * Math.abs(Math.cos(a * 0.8))), Math.sin(a) * 0.8, -Math.sin(a), Math.cos(a), p.x * W + Math.sin(a) * 60, p.y * H);
        pen.globalAlpha = 0.4; pen.drawImage(p.img, -p.r, -p.r, p.r * 2, p.r * 2);
      }
      plain();
    }
    /* A string of lights along the top, in full screen. */
    function lights(W) {
      const COLOURS = ['255,70,60', '255,190,70', '70,210,110', '80,160,255'], spans = Math.max(4, Math.round(W / 260)), wide = W / spans;
      pen.strokeStyle = 'rgba(20,40,25,.8)'; pen.lineWidth = 2; pen.globalAlpha = 1; pen.beginPath();
      for (let i = 0; i < spans; i++) { pen.moveTo(i * wide, -2); pen.quadraticCurveTo((i + 0.5) * wide, 44, (i + 1) * wide, -2); }
      pen.stroke();
      for (let i = 0; i < spans * 5; i++) {
        const u = (i % 5 + 0.5) / 5, x = (Math.floor(i / 5) + u) * wide, y = -2 + 92 * u * (1 - u) + 5, c = COLOURS[i % 4], on = 0.45 + 0.55 * Math.sin(time * 1.2 + i * 1.7) ** 2, halo = pen.createRadialGradient(x, y, 1, x, y, 20);
        halo.addColorStop(0, `rgba(${c},${0.6 * on})`); halo.addColorStop(1, `rgba(${c},0)`);
        pen.fillStyle = halo; dot(x, y, 20);
        pen.fillStyle = `rgba(${c},${0.55 + 0.45 * on})`; pen.beginPath(); pen.ellipse(x, y, 4, 6, 0, 0, 6.29); pen.fill();
      }
    }

    /* The sun just outside the top right corner: a warm glow and two sets of soft rays that pass each other. */
    let sun = null;
    function sunshine(W, H) {
      if (!sun) {
        const make = rays => {
          const c = el('canvas', { width: 512, height: 512 }), g = c.getContext('2d'), light = g.createRadialGradient(256, 256, 0, 256, 256, 256);
          for (const [at, a] of rays ? [[0, 0.5], [0.3, 0.3], [0.7, 0.1], [1, 0]] : [[0, 0.75], [0.16, 0.36], [0.42, 0.13], [1, 0]]) light.addColorStop(at, `rgba(255,${rays ? 224 : 206},${rays ? 150 : 120},${a})`);
          g.fillStyle = light;
          if (!rays) { g.fillRect(0, 0, 512, 512); return c; }
          g.filter = 'blur(5px)';
          for (let i = 0; i < 11; i++) { const a = (i + any() * 0.5) * 0.571, w = 0.05 + any() * 0.09; g.beginPath(); g.moveTo(256, 256); g.arc(256, 256, 256, a - w, a + w); g.fill(); }
          return c;
        };
        sun = [make(0), make(1), make(1)];
      }
      const size = Math.max(W, H) * 1.15;
      sun.forEach((c, i) => {
        pen.globalAlpha = i ? 0.46 + 0.12 * Math.sin(time * 0.35 + i * 2) : 0.8;
        plain(); pen.translate(W * 0.9, -H * 0.04); pen.rotate((i === 1 ? 1 : -1) * time * 0.018 * (i && 1));
        pen.drawImage(c, -size / 2, -size / 2, size, size);
      });
      plain();
    }

    const draw = now => {
      const busy = loose.length || drips.length;
      if (flow < 0.14 && !busy && now - last < 95) return;      // 10 pictures a second while paused
      const real = Math.min(0.1, (now - last) / 1000), dt = calm.matches ? 0 : real, W = innerWidth, H = innerHeight, w = Math.round(W / fine), h = Math.round(H / fine);
      last = now;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      if (now - looked > 400) {
        looked = now;
        mine.pace = songPace() * (love ? 0.8 : 1);           // love takes its time
        for (const l of ledges) {
          l.box = !(full() && player.cover.src) ? null : l.text ? outline(l) : l.node().getBoundingClientRect();
          if (!l.box) { l.pile = []; l.heap.fill(0); l.water = 0; l.key = ''; }
          if (kind === 'snow') for (let k = 0; k < 2; k++) for (let i = 1; i < 47; i++) if (l.base[i - 1] === l.base[i] && l.base[i] === l.base[i + 1]) l.heap[i] += (l.heap[i - 1] + l.heap[i + 1] - 2 * l.heap[i]) * 0.2;   // hills slump
          // Full up: a part of it slides off.
          if (l.box && !rain && any() < 0.12 * flow) { const at = Math.floor(any() * 48); if (l.heap[at] > (l.base[at] || 0) + l.most * 0.5) drop(l, at / 48 - 0.05, at / 48 + 0.05); }
        }
        tell();
      }
      flow += (mine.pace - flow) * Math.min(1, real * 1.6);   // never a jerk
      time += dt * flow;
      // The bar holds things only where it is filled: pulled back, the rest falls.
      if (!player) for (const l of ledges) l.box = null;       // full screen was just closed
      for (const l of ledges) if (l.box) { const held = l.till(); if (held < l.held - 0.004) drop(l, held, 1); l.held = held; }
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.clearRect(0, 0, w, h);
      plain();
      if (kind === 'christmas' && full()) lights(W);
      if (kind === 'sunny') sunshine(W, H);
      if (love) candles(dt, W, H);
      pen.fillStyle = pen.strokeStyle = rain ? '#dfeaf6' : '#fff';
      pen.lineCap = pen.lineJoin = 'round';
      const shown = flakes.length * (rain ? Math.min(1, 0.3 + flow * 0.5) : 1) * (choice('power') === 'light' ? 0.6 : 1);      // a calm song: a light rain
      for (let i = 0; i < shown; i++) {
        const f = flakes[i], step = f.fall * dt * flow;
        f.y += step;
        f.sway += dt * flow;
        f.turn = UPRIGHT.includes(f.type) ? Math.sin(f.sway) * 0.3 : f.turn + f.spin * dt * flow;
        const x = f.x * W + (rain ? 0 : Math.sin(f.sway * (drawn ? 0.7 : 1)) * (drawn ? 34 : 14)), y = f.y * H;
        if (f.y < -0.05) { f.y = 1.04; f.x = any(); continue; }
        if (f.y > 1.04 || (!up && dt && ledges.some(l => l.box && (!f.goal || f.goal === l) && settle(l, f, x, y, step * H)))) {
          // Many are meant for one ledge, so the names below the album get their share.
          const goal = !up && album.box && any() < 0.42 && ledges[[0, 0, 0, 1, 1, 2, 2, 3][Math.floor(any() * 8)]];
          f.goal = goal && goal.box ? goal : null;
          f.y = -0.04; f.x = f.goal ? (goal.box.left + any() * goal.held * goal.box.width) / W : any(); continue;
        }
        pen.globalAlpha = f.type === 'glow' ? f.alpha * (0.25 + 0.75 * Math.sin(f.sway * 1.1) ** 2) : f.alpha;
        // Petals and leaves tumble: one side narrows as they turn over.
        if (drawn) stamp(f, x, y, UPRIGHT.includes(f.type) || f.type === 'flake' || up ? 1 : 0.45 + 0.55 * Math.abs(Math.cos(f.sway * 0.8)));
        else if (rain) { pen.lineWidth = 0.5 + f.r * 0.22; pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + 1.5, y - f.fall * H * (0.05 + 0.04 * flow)); pen.stroke(); }
        else dot(x, y, f.r);
      }
      plain();
      if (rain) { water(dt); wet(); pen.strokeStyle = pen.fillStyle = '#dfeaf6'; }
      if (rain && any() < 0.6 * flow) splashes.push({ x: any() * W, y: H - 4 - any() * H * 0.06, age: 0 });
      splashes = splashes.filter(p => (p.age += dt * Math.max(flow, 0.3)) < 0.32);
      pen.lineWidth = 1;
      for (const p of splashes) {
        const t = p.age / 0.32;
        const z = p.size || 1;
        pen.globalAlpha = 0.3 * (1 - t);
        pen.beginPath(); pen.ellipse(p.x, p.y, (2 + 9 * t) * z, (1 + 2.5 * t) * z, 0, 0, 6.29); pen.stroke();
        for (const way of [-1, 1]) dot(p.x + way * 10 * t * z, p.y - (22 * t * (1 - t) + 2) * z, 0.4 + 0.6 * z);
      }
      for (const l of ledges) {
        if (!l.box || rain) continue;
        const { left, top, width } = l.box, { heap } = l;
        pen.globalAlpha = 0.95;
        if (drawn) { for (const f of l.pile) stamp({ ...f, r: f.r * l.size }, left + f.u * width, top + (l.base[bin(f.u)] || 0) - f.up, 0.9); plain(); continue; }
        if (sum(l) < 1) continue;
        // Each stretch between two gaps: along the top of the snow, back along what it lies on.
        const x = i => left + (i + 0.5) * width / 48, y = i => top + 2 + l.base[i] - (heap[i] * 2 + (l.base[i - 1] == null ? heap[i] : heap[i - 1]) + (l.base[i + 1] == null ? heap[i] : heap[i + 1])) / 4;
        for (const [i, end] of stretches(l)) {
          pen.beginPath(); pen.moveTo(x(i) - width / 110, top + 3 + l.base[i]);
          for (let k = i; k < end; k++) pen.quadraticCurveTo(x(k), y(k), (x(k) + x(k + 1)) / 2, (y(k) + y(k + 1)) / 2);
          pen.lineTo(x(end), y(end)); pen.lineTo(x(end) + width / 110, top + 3 + l.base[end]);
          for (let k = end; k >= i; k--) pen.lineTo(x(k), top + 3 + l.base[k]);
          pen.fill();
        }
      }
      loose = loose.filter(f => f.y < H + 40);
      const rate = Math.max(flow, 0.35);
      for (const f of loose) {
        if ((f.wait -= dt) <= 0) {
          f.vy = Math.min(f.vy + 90 * dt, f.most);        // it sinks, it is not thrown
          f.vx *= 1 - 1.3 * dt;
          f.x += (f.vx + Math.sin(f.sway += dt * 1.4) * 16) * dt * rate;
          f.y += f.vy * dt * rate;
          f.turn += f.spin * dt * rate;
        }
        pen.globalAlpha = f.alpha;
        if (drawn) stamp(f, f.x, f.y, UPRIGHT.includes(f.type) ? 1 : 0.6 + 0.4 * Math.abs(Math.cos(f.sway)));
        else { plain(); dot(f.x, f.y, f.r); }
      }
      if (love) closeBy(dt, W, H);
    };
    mine.pace = 1;
    study();
    mine.halt = animate(draw, 'mood');
  }

  function setFlag(name, on) {
    localStorage.setItem('rooms:' + name, on ? 'on' : 'off');
    if (name === 'hinglish' || name === 'lyrics' || name === 'popwords') for (const ui of places()) if (ui.names) { nameSong(ui); bare(ui); ui.stars = []; if (ui.found) { drawLyrics(ui); tick(ui); } }
    if (name === 'npv') mountSide();
    if (name === 'strip' || name === 'stripline') tellStrip(true);
    if (name === 'tint') { paint(); Flow.setCover(); press(); }
    show();
    document.querySelectorAll(`[data-flag="${name}"]`).forEach(b => b.setAttribute('aria-pressed', String(on)));
  }

  /* A plain stylesheet link, tried again if the internet was not up yet. Once it
     is in, its rules are copied with the FIT sizes; until then it works as it is. */
  const ownFonts = [];                                 // those of this PC, for the pop-out too
  let fontLink = null, fontTry = 0;
  function loadFonts() {
    if (fontLink && (fontLink.ready || Date.now() - fontTry < 8000)) return;
    if (fontLink) fontLink.remove();
    fontTry = Date.now();
    const link = fontLink = el('link', { rel: 'stylesheet', crossOrigin: 'anonymous', href: FONT_CSS });
    link.onload = () => {
      link.ready = true;
      try {
        const css = [...link.sheet.cssRules].map(rule => rule.cssText).join('\n').replace(/font-family: ["']?([^;"']+)["']?;/g, (all, name) => (FIT[name]
          ? `${all} size-adjust:${FIT[name][0]}%; ascent-override:${FIT[name][1]}%; descent-override:${FIT[name][2]}%; line-gap-override:0%;` : all));
        document.head.append(el('style', { id: 'rooms-fonts', textContent: css }));
        link.disabled = true;
        levelNames();
      } catch (_) { /* rules not readable: the link itself still gives the fonts */ }
    };
    document.head.append(link);
  }

  /* For lyrics in their own script: one matching family for the nine Indian scripts, and a clear
     Urdu. It takes only those letters (never the Latin ones), sized to sit beside our fonts,
     and is not in the list of fonts. The browser fetches just the script it needs. */
  let scripts = null;
  function loadScripts() {
    if (scripts) return;
    const family = ['Devanagari', 'Gurmukhi', 'Gujarati', 'Bangla', 'Tamil', 'Telugu', 'Kannada', 'Malayalam', 'Odia'].map(n => `family=Anek+${n}:wght@400..800`).join('&');
    scripts = fetch(`https://fonts.googleapis.com/css2?${family}&family=Noto+Naskh+Arabic:wght@400..700&display=swap`).then(r => (r.ok ? r.text() : Promise.reject())).then(css => {
      const faces = (css.match(/@font-face\s*{[^}]*}/g) || []).filter(f => !/unicode-range:\s*U\+0(000|100)/i.test(f));
      document.head.append(el('style', { id: 'rooms-scripts', textContent: faces.map(f => f.replace(/font-family:[^;]*;/, "font-family:'Rooms Scripts'; size-adjust:88%;")).join('\n') }));
    }).catch(() => { scripts = null; });                   // offline: tried again with the next song
  }

  /* One size of type looks small in one font and large in another. The height of the small letters
     and the width of a line, against Spotify's own font (0.515 and 0.449), say by how much. */
  const ruler = document.createElement('canvas').getContext('2d');
  async function levelNames() {
    const id = font, set = (name, adjust) => { root.style.setProperty('--rooms-name', name); root.style.setProperty('--rooms-adjust', adjust); };
    if (id === 'default') return set(1, 'none');
    const family = root.style.getPropertyValue('--rooms-display');
    try { await document.fonts.load('700 100px ' + family, 'Night'); } catch (_) { /* not there yet: fontLink calls again */ }
    if (font !== id) return;
    ruler.font = `700 100px ${family}, sans-serif`;
    const tall = [...'xoen'].reduce((sum, c) => sum + ruler.measureText(c).actualBoundingBoxAscent, 0) / 400, wide = ruler.measureText('Night Drive forever').width / 1900;
    const name = Math.max(0.78, Math.min(1.6, Math.sqrt(0.515 * 0.449 / (tall * wide))));
    const probe = document.body.appendChild(el('i'));
    probe.style.cssText = `position:fixed;visibility:hidden;width:10ex;font:700 100px ${family}, sans-serif`;
    const ex = probe.getBoundingClientRect().width / 1000;
    probe.remove();
    set(name.toFixed(3), (Math.min(1.35, name) * ex).toFixed(3));
  }

  function setFont(id, save = true) {
    const wanted = id === 'surprise' ? roll('font', FONTS, save) : id, pick = FONTS.find(f => f[0] === wanted) || FONTS[0];
    font = pick[0];
    if (save) localStorage.setItem(FONT_KEY, id === 'surprise' ? id : font);
    if (font !== 'default') {
      loadFonts();
      root.style.setProperty('--rooms-display', `"${pick[2]}"` + (SIGNS[pick[2]] ? `, "${SIGNS[pick[2]]}"` : ''));
      root.style.setProperty('--rooms-body', `"${pick[3]}"`);
      root.style.setProperty('--rooms-lyric', ['couture', 'signature', 'parisian', 'tempting'].includes(font) ? 1.3 : 1);   // small letters
    }
    show();
    levelNames();
    markPressed();
  }

  const syncOffset = () => Number(localStorage.getItem('rooms:sync')) || 0;      // ms, more = earlier
  /* Resting on an option shows it on the whole app; leaving puts the old one back. */
  let resting = 0, putBack = null;
  function endTrial() {
    clearTimeout(resting);
    if (putBack) putBack();
    putBack = null;
    if (popup) popup.classList.remove('trying');
  }
  function settings() {
    loadFonts();
    const row = (kind, list, set) => el('div', { className: 'rooms-row', onpointerleave: endTrial }, ...list.map(([id, label, face]) => {
      const button = el('button', { type: 'button', textContent: label,
        onclick() { clearTimeout(resting); putBack = null; if (popup) popup.classList.remove('trying'); set(id); },
        onpointerenter() {
          clearTimeout(resting);
          resting = setTimeout(() => { set(id, false); putBack = () => set(current(kind), false); if (popup) popup.classList.add('trying'); }, 280);
        } });
      button.dataset.kind = kind;
      button.dataset.id = id;
      button.setAttribute('aria-pressed', String(id === current(kind)));
      if (kind === 'font' && face) button.style.fontFamily = `"${face}", sans-serif`;
      return button;
    }));
    const toggle = (name, on) => {
      const button = el('button', { type: 'button', className: 'rooms-switch', onclick() { setFlag(name, this.getAttribute('aria-pressed') !== 'true'); } });
      button.dataset.flag = name;
      button.setAttribute('aria-pressed', String(on));
      return button;
    };
    /* One setting: its name, a line about it, and its options (below, if there are many). */
    const moving = on => { stripMoves = on; moveButton.textContent = on ? 'Fix it here' : 'Move'; moveButton.setAttribute('aria-pressed', String(on)); tellStrip(true); };
    const moveButton = el('button', { type: 'button', textContent: stripMoves ? 'Fix it here' : 'Move', onclick() { if (!stripMoves && !stripOn()) setFlag('strip', true); moving(!stripMoves); } });
    moveButton.setAttribute('aria-pressed', String(stripMoves));
    const item = (title, about, control, wide) => {
      control.setAttribute('aria-label', title);
      const box = el('div', { className: 'rooms-item' + (wide ? ' wide' : '') }, el('div', {}, el('b', { textContent: title }), el('p', { textContent: about })), control);
      box.dataset.item = title;
      return box;
    };
    const pick = (name, about, wide) => item(CHOICES[name][0], about, row(name, CHOICES[name][1], (id, save) => setChoice(name, id, save)), wide);
    const card = (title, ...items) => el('section', {}, el('h3', { textContent: title }), el('div', { className: 'rooms-card' }, ...items));
    const said = el('span'), sync = el('input', { type: 'range', min: -1000, max: 1000, step: 50, value: syncOffset(), ariaLabel: 'Lyrics timing' });
    const say = () => { const v = Number(sync.value); said.textContent = v ? `${Math.abs(v) / 1000} s ${v > 0 ? 'earlier' : 'later'}` : 'normal'; };
    sync.oninput = () => { localStorage.setItem('rooms:sync', sync.value); say(); };
    say();
    // Three ways to use the cover, each shown with the colours it makes of this very album.
    const WAYS = { classic: 'One colour leads: the album\'s main colour in five soft shades, from dark to light. Calm, all in one tone.',
      album: 'The picture\'s own five colours, unchanged: skin stays skin, sky stays sky. The most faithful, often the most colourful.',
      signature: 'A designer\'s set made from the album: a deep ink, one or two jewel colours and a satin light. The richest contrast.' };
    const palette = pick('palette', 'Three ways to use the colours of the cover. The dots are what each one makes of this album.', true);
    palette.lastChild.classList.add('ways');
    for (const b of palette.lastChild.children) {
      const dots = el('span', { className: 'rooms-swatches' });
      dots.dataset.way = b.dataset.id;
      b.replaceChildren(dots, el('b', { textContent: b.textContent }), el('span', { textContent: WAYS[b.dataset.id] }));
    }
    const ribs = pick('ribs', 'Which way the ribs of the glass run.', true);
    ribs.dataset.only = 'fluted';
    const pages = {
      Style: ['M2 2h5v5H2zM9 2h5v5H9zM2 9h5v5H2zM9 9h5v5H9z',
        card('Background', item('Style', 'What the whole window is made of. Shift + B: next style.', row('room', [...ROOMS, SURPRISE], setRoom), true), ribs),
        card('Colour from the album', palette, pick('tone', 'Deep: dark and quiet. Balanced: in between. Vivid: bright and strong.')),
        card('Buttons', pick('buttons', 'What the selected and main buttons are made of.'))],
      Mood: ['M8 14.5 2.3 8.8a3.7 3.7 0 0 1 5.2-5.2l.5.5.5-.5a3.7 3.7 0 0 1 5.2 5.2z', card('Falling around you', pick('fall', `In full screen it gathers on the album, the progress bar and the names; sweep it off with the mouse. By the season changes with the months: now it is ${CHOICES.fall[1].find(c => c[0] === season())[1]}.`, true), item('Blend mood into colours', 'A soft filter of the mood over the album\'s own colours. Off: the album\'s colours just as they are.', toggle('tint', flag('tint'))), item('Follow the song', 'Slow and light in quiet songs, faster in loud ones.', toggle('pace', flag('pace'))))],
      Motion: ['M1 5c2.500-3 4.500-3 7 0s4.500 3 7 0v2.600c-2.500 3-4.500 3-7 0s-4.500-3-7 0zM1 10c2.500-3 4.500-3 7 0s4.500 3 7 0v2.600c-2.500 3-4.500 3-7 0s-4.500-3-7 0z',
        card('Movement', pick('visible', 'How strong the background is, and how clear the glass of the panels over it.'), pick('speed', 'How fast it moves.'), item('Keep colours changing', 'The album\'s colours take turns during a song.', toggle('drift', flag('drift')))), card('Your computer', pick('power', 'Your graphics card draws the background. Light: fewer, simpler pictures, for a cool and quiet laptop. Boost: twice as many and sharper, for a strong graphics card.'), item('Rest when nobody is watching', 'Every animation stops while Spotify is minimised or hidden, and after two minutes with the music paused. On another monitor it keeps going.', toggle('rest', flag('rest'))))],
      Font: ['M7 2h2l5 12h-2.300l-1.200-3h-5l-1.200 3H2zm1 2.800L6.300 9h3.400z', card('Font', item('Font', 'For titles and lyrics. Shift + F: next font.', row('font', [...FONTS, SURPRISE], setFont), true))],
      Lyrics: ['M1 3h14v2H1zM1 7h10v2H1zM1 11h12v2H1z', card('Language', item('Hinglish lyrics', 'Hindi, Punjabi, Haryanvi, Tamil and other scripts in English letters, to sing along. Off: the original script.', toggle('hinglish', flag('hinglish')))), card('Look', item('Lyrics in full screen', 'Off: only the album, large in the middle.', toggle('lyrics', flag('lyrics'))), pick('words', 'What the sung word, and the mouse in full screen, leave behind.', true), pick('cover', 'Where the album sits in full screen.')),
        card('Timing', item('Lyrics timing', 'If the light is behind the singer, move this to the right.', el('div', { className: 'rooms-sync' }, 'Later', sync, 'Earlier', said), true))],
      Extras: ['M7 1h2v6h6v2H9v6H7V9H1V7h6z', card('Extras', item('Room Alone lyrics in the sidebar', 'Our font, effect and Hinglish there. Off: the lyrics of Spotify or Spicy Lyrics.', toggle('npv', flag('npv'))), item('Glowing sidebar', 'Our moving background in the song panel on the right.', toggle('side', flag('side'))), item('Lyrics on the taskbar', 'The album and three lines on a pane of glass, always in sight. Needs the small program from the folder “taskbar” on GitHub.', toggle('strip', stripOn())), item('Place on the taskbar', 'Press Move, drag the lyrics to where you want them, then press Fix it here.', el('div', { className: 'rooms-row' }, moveButton, el('button', { type: 'button', textContent: 'Back to the left', onclick() { moving(false); post('/home', {}).catch(stripMissing); } }))), item('Progress line on the taskbar', 'The thin line that shows how much of the song has played.', toggle('stripline', flag('stripline'))), item('Walkthrough', 'Every window and every setting, shown on the real thing.', el('div', { className: 'rooms-row' }, el('button', { type: 'button', textContent: 'Show again', onclick(e) { e.stopPropagation(); showTour(); } }))))]
    };
    const box = el('div', { className: 'rooms-settings' }), tabs = el('div', { className: 'rooms-tabs', role: 'tablist' }, logo(), el('h2', { textContent: 'Settings' }));
    const body = el('div', { className: 'rooms-body' }), title = el('h2');
    const open = name => {
      settings.tab = title.textContent = name;
      for (const t of tabs.querySelectorAll('button')) t.setAttribute('aria-selected', String(t.textContent === name));
      for (const page of body.children) page.hidden = page.dataset.page !== name;
      body.scrollTop = 0;
    };
    for (const name in pages) {
      const [path, ...cards] = pages[name], page = el('div', {}, ...cards);
      tabs.append(el('button', { type: 'button', role: 'tab', innerHTML: icon(path) + name, onclick: () => open(name) }));
      page.dataset.page = name;
      body.append(page);
    }
    box.append(tabs, el('div', { className: 'rooms-main' }, el('header', {}, title,
      iconButton('Hover to see the app', 'M8 3c3.600 0 6.200 2.400 7.500 5-1.300 2.600-3.900 5-7.500 5S1.800 10.600.5 8C1.800 5.400 4.400 3 8 3zm0 1.800a3.200 3.200 0 1 0 0 6.400 3.200 3.200 0 0 0 0-6.400zm0 1.700a1.500 1.500 0 1 1 0 3 1.500 1.500 0 0 1 0-3z', () => {}, 'rooms-peek'), iconButton('Close', CROSS, togglePopup)), body));
    settings.open = open;
    open(pages[settings.tab] ? settings.tab : 'Style');
    return box;
  }

  const CENTRE = 'M1 2h3v12H1zM12 2h3v12h-3zM5.500 4h5v1.700h-5zM5.500 7.200h5v1.700h-5zM5.500 10.400h3.500v1.700h-3.500z', CORNERS = 'M1 1h5v2H3v3H1zM10 1h5v5h-2V3h-3zM1 10h2v3h3v2H1zM13 10h2v5h-5v-2h3z';
  const CROSS = 'M2.5 1.1 8 6.6l5.5-5.5 1.4 1.4L9.4 8l5.5 5.5-1.4 1.4L8 9.4l-5.5 5.5-1.4-1.4L6.6 8 1.1 2.5z';
  let popup = null;
  function togglePopup(e) {
    if (e) e.stopPropagation();
    if (popup) { endTrial(); popup.remove(); popup = null; return; }
    popup = el('div', { id: 'rooms-popup' },
      settings());
    popup.setAttribute('role', 'dialog');
    popup.setAttribute('aria-label', 'Style and font');
    document.body.append(popup);
    markPressed();
  }

  /* A new install is shown round once; Extras has a button to see it again. Every step opens the
     real window and points at the real control, which works while it is shown.
     [title, where to go: a settings tab, 'page', 'full' or nothing, the thing itself, lines] */
  const setting = name => () => popup && popup.querySelector(`[data-item="${name}"]`), inPlayer = what => () => player && player.node.querySelector(what);
  const STEPS = [
    ['Welcome to Room Alone', '', null, ['Spotify now takes its colours from the album that is playing.', 'Everything starts on Surprise me, so each song looks different. The mood follows the season.', 'This tour opens every window. Try things as you go: they really change.']],
    ['Settings', '', () => styleButton, ['This button opens the settings, from anywhere in Spotify.']],
    ['Style', 'Style', setting('Style'), ['What the window is made of: fluted glass, velvet, vinyl and 16 more.', 'Rest the mouse on one to see it, click to keep it. Surprise me picks another with every song.', 'With Fluted glass you can also choose which way its ribs run.']],
    ['Colour from the album', 'Style', setting('Palette'), ['Classic: one colour in soft shades. True album: the picture\'s own colours. Premium: a rich designer\'s set.', 'The dots show what each makes of the album you are playing.']],
    ['Strength', 'Style', setting('Strength'), ['Too dark or too bright? Deep, Balanced or Vivid. Below it: what the buttons are made of.']],
    ['Mood', 'Mood', setting('Mood'), ['Sun, snow, rain, leaves, hearts or Christmas over the whole window. None switches it off.', 'By the season chooses for you as the months change.']],
    ['Mood and colour', 'Mood', setting('Blend mood into colours'), ['On: the mood tints the album\'s colours a little. Off: it only falls.', 'Follow the song makes it gentle in quiet songs and quicker in loud ones.']],
    ['Movement', 'Motion', setting('Visibility'), ['How clearly the background shows, and under it how fast it moves.']],
    ['Power', 'Motion', setting('Power'), ['Laptop hot or slow? Choose Light. Strong graphics card? Boost is smoother and sharper.']],
    ['Easy on your computer', 'Motion', setting('Rest when nobody is watching'), ['All animation stops while Spotify is minimised or you use another program, and slows down when you pause.', 'With two screens it goes on, because you may still see it.']],
    ['Font', 'Font', setting('Font'), ['One font for titles and lyrics together. Shift + F: next font. “Spotify” is the normal one.']],
    ['Hinglish', 'Lyrics', setting('Hinglish lyrics'), ['Hindi, Punjabi and other scripts in English letters, to sing along. Off: the original script.']],
    ['Lyrics effect', 'Lyrics', setting('Lyrics effect'), ['What the word being sung leaves behind: sparkles, a comet, petals and more. The mouse does the same in full screen.']],
    ['Lyrics timing', 'Lyrics', setting('Lyrics timing'), ['If the words light up too late, move this towards Earlier.']],
    ['Song panel on the right', 'Extras', setting('Room Alone lyrics in the sidebar'), ['Our lyrics and glow in the right bar, each with its own switch. This tour is here too, to see again.']],
    ['Lyrics in the centre', 'page', () => pageButton, ['The Lyrics button puts them in place of the page; press it again to go back.', 'Click a line to jump to it.', 'Songs without lyrics on Spotify are looked up at LRCLIB; some scripts are spelled by Google Translate.']],
    ['Lyrics on the right', '', () => side && side.node.offsetHeight ? side.node.querySelector('.where') : null, ['The same lyrics beside your music. These two buttons move them to the centre or to full screen.']],
    ['Full screen', '', () => barButtons.querySelector('.rooms-open:not([aria-label])'), ['This button opens the album and its lyrics over the whole screen. Next: let\'s go in.']],
    ['Inside full screen', 'full', inPlayer('.over .tune'), ['Move the mouse and the controls appear on the album; leave it and they go.', 'From left: lyrics on or off, next songs, album on the other side, settings, close.']],
    ['Play and volume', 'full', inPlayer('.controls'), ['Shuffle, previous, play, next, repeat. Scroll the wheel over the album for the volume.', 'Snow, petals and leaves gather on the album: sweep them off with the mouse. Esc closes.']],
    ['Pop-out player', '', () => popButton, ['The album and three lines of lyrics in a small window that stays on top while you do other things.', 'Move the mouse over it for the buttons. Drag it anywhere to move it.']],
    ['That is all', '', () => styleButton, ['Shift + B: next style. Shift + F: next font.', 'Style “Off” and font “Spotify” bring the normal look back.', 'See this again in Settings, Extras.']]
  ];
  let tour = null;
  function endTour(done = true) {
    localStorage.setItem('rooms:tour', 'seen');
    document.querySelectorAll('.rooms-here').forEach(e => e.classList.remove('rooms-here'));
    if (tour) tour.remove();
    tour = null;
    if (done) stage('');
  }
  /* Opens what a step is about, and closes what it is not. */
  function stage(where) {
    const view = !player ? '' : player.page ? 'page' : 'full', tab = /^[A-Z]/.test(where);
    if (popup && !tab) togglePopup();
    if (view && view !== where) closePlayer();
    if (tab) { if (!popup) togglePopup(); settings.open(where); }
    else if (where && view !== where) openPlayer(null, where === 'page');
  }
  function showTour(n = 0, way = 1) {
    endTour(false);
    const [title, where, what, lines] = STEPS[n], last = n === STEPS.length - 1;
    stage(where);
    const target = what && what();
    if (what && !target) return showTour(n + way, way);       // not on this screen, such as lyrics on the right without a song panel
    const button = (textContent, onclick, main = false) => { const b = el('button', { type: 'button', textContent, onclick }); b.setAttribute('aria-pressed', String(main)); return b; };
    const next = button(last ? 'Start listening' : 'Next', () => (last ? endTour() : showTour(n + 1)), true), done = el('i');
    done.style.width = (n + 1) / STEPS.length * 100 + '%';
    tour = el('div', { id: 'rooms-tour', onclick: e => e.stopPropagation() }, el('small', { textContent: `${n + 1} of ${STEPS.length}` }), el('div', { className: 'done' }, done), n ? '' : logo(), el('h2', { textContent: title }),
      el('ul', {}, ...lines.map(textContent => el('li', { textContent }))),
      el('div', { className: 'rooms-row' }, last ? el('span') : button('Skip', () => endTour()), ...(n ? [button('Back', () => showTour(n - 1, -1))] : []), next));
    tour.setAttribute('role', 'dialog');
    tour.setAttribute('aria-label', 'Room Alone walkthrough');
    /* Beside the thing it speaks of: the first side with room, or else where it covers least. */
    const mine = tour;
    tour.place = () => {
      const W = innerWidth, H = innerHeight, w = mine.offsetWidth, h = mine.offsetHeight, into = (v, size, all) => Math.max(12, Math.min(all - size - 12, v));
      let [x, y] = [(W - w) / 2, (H - h) / 2];
      if (target) {
        const t = target.getBoundingClientRect(), midX = t.left + (t.width - w) / 2, midY = t.top + (t.height - h) / 2;
        const over = ([a, b]) => Math.max(0, Math.min(a + w, t.right + 8) - Math.max(a, t.left - 8)) * Math.max(0, Math.min(b + h, t.bottom + 8) - Math.max(b, t.top - 8));
        [x, y] = [[midX, t.bottom + 18], [midX, t.top - h - 18], [t.right + 18, midY], [t.left - w - 18, midY], [midX, H], [midX, 0]].map(([a, b]) => [into(a, w, W), into(b, h, H)]).reduce((a, b) => (over(b) < over(a) ? b : a));
      }
      mine.style.left = x + 'px';
      mine.style.top = y + 'px';
    };
    document.body.append(tour);
    if (target) { target.classList.add('rooms-here'); if (popup && popup.contains(target)) target.scrollIntoView({ block: 'center' }); else if (side && side.node.contains(target)) target.scrollIntoView({ block: 'nearest' }); }
    tour.place();
    setTimeout(() => { if (tour === mine) mine.place(); }, 450);       // once the window has its new size
    next.focus({ preventScroll: true });
    localStorage.setItem('rooms:tour', 'new');            // until it is finished or skipped
  }

  // --------------------------------------------------------------- lyrics --

  /* -> { synced, lines: [{ at: ms, text }] }. Spotify first, then LRCLIB. */
  let got = {};                                            // the last song's lyrics, for every place that shows them
  async function fetchLyrics(item) {
    if (got.uri !== item.uri) got = { uri: item.uri, lyrics: findLyrics(item) };
    const mine = got, found = await mine.lyrics;
    if (!found.lines.length && got === mine) got = {};      // maybe offline: ask again next time
    return found;
  }
  async function findLyrics(item) {
    const id = item.uri.split(':')[2];
    if (item.uri.startsWith('spotify:track:')) {
      try {
        const body = await Spicetify.CosmosAsync.get(
          `https://spclient.wg.spotify.com/color-lyrics/v2/track/${id}?format=json&vocalRemoval=false&market=from_token`);
        if (body.lyrics.lines.length) return {
          synced: /^(LINE|SYLLABLE)_SYNCED$/.test(body.lyrics.syncType),
          lines: body.lyrics.lines.map(l => ({ at: Number(l.startTimeMs), text: l.words,
            // Real word times, on the songs that have them.
            parts: (l.syllables || []).map(x => ({ at: Number(x.startTimeMs ?? x.startMs), size: Number(x.numChars) })).filter(x => x.at >= 0 && x.size > 0) }))
        };
      } catch (_) { /* no lyrics on Spotify */ }
    }
    try {
      const m = item.metadata || {};
      const query = new URLSearchParams({ track_name: m.title || item.name, artist_name: m.artist_name || '',
        album_name: m.album_title || '', duration: Math.round(Spicetify.Player.getDuration() / 1000) });
      const res = await fetch('https://lrclib.net/api/get?' + query);
      if (res.ok) {
        const data = await res.json();
        if (data.syncedLyrics) return { synced: true, lines: parseLrc(data.syncedLyrics) };
        if (data.plainLyrics) return { synced: false, lines: data.plainLyrics.split('\n').map(text => ({ at: 0, text })) };
      }
    } catch (_) { /* offline */ }
    return { synced: false, lines: [] };
  }

  function parseLrc(text) {
    const lines = [];
    for (const row of text.split('\n')) {
      const m = /^\[(\d+):(\d+(?:\.\d+)?)\](.*)$/.exec(row.trim());
      if (m) lines.push({ at: (Number(m[1]) * 60 + Number(m[2])) * 1000, text: m[3].trim() });
    }
    return lines;
  }

  // ------------------------------------------------------------ hinglish --

  /* Indian scripts written the way people type them: "तेरे बिना" becomes "tere bina". The nine
     scripts lie in blocks of 128 with the same letter at the same place, so one table serves all. */
  const hinglish = (() => {
    const VOWELS = { 5: 'a', 6: 'aa', 7: 'i', 8: 'ee', 9: 'u', 10: 'oo', 11: 'ri', 13: 'e', 14: 'e', 15: 'e', 16: 'ai', 17: 'o', 18: 'o', 19: 'o', 20: 'au', 96: 'ri', 114: 'e' };
    const SIGNS = { 62: 'aa', 63: 'i', 64: 'ee', 65: 'u', 66: 'oo', 67: 'ri', 69: 'e', 70: 'e', 71: 'e', 72: 'ai', 73: 'o', 74: 'o', 75: 'o', 76: 'au', 87: 'au' };
    const LETTERS = { 21: 'k', 22: 'kh', 23: 'g', 24: 'gh', 25: 'n', 26: 'ch', 27: 'chh', 28: 'j', 29: 'jh', 30: 'n', 31: 't', 32: 'th', 33: 'd', 34: 'dh', 35: 'n', 36: 't', 37: 'th', 38: 'd', 39: 'dh', 40: 'n', 41: 'n',
      42: 'p', 43: 'ph', 44: 'b', 45: 'bh', 46: 'm', 47: 'y', 48: 'r', 49: 'r', 50: 'l', 51: 'l', 52: 'zh', 53: 'v', 54: 'sh', 55: 'sh', 56: 's', 57: 'h', 88: 'q', 89: 'kh', 90: 'gh', 91: 'z', 92: 'd', 93: 'dh', 94: 'f', 95: 'y' };
    const DOTTED = { k: 'q', j: 'z', ph: 'f', g: 'gh' };
    const NORTH = [0, 2, 3], SOUTH = [5, 6, 7, 8];         // Devanagari, Gurmukhi, Gujarati; Tamil, Telugu, Kannada, Malayalam
    const KNOWN = Object.fromEntries(('मैं main|में mein|यह yeh|वह woh|वो wo|क्यों kyun|क्यूं kyun|तरह tarah|जगह jagah|सुबह subah|सिंह Singh|भाई bhai|वक़्त waqt|वक्त waqt|वफ़ा wafa|वफा wafa|वाला wala|वाले wale|वाली wali|वहां wahaan|वही wahi|वहीं wahin|वैसे waise|वापस waapas|कृष्ण Krishna|राधा Radha|इंतज़ार intezaar|इंतजार intezaar|हमसफ़र hamsafar|हमसफर hamsafar|इश्क़ ishq|इश्क ishq|ज़िंदगी zindagi|जिंदगी zindagi|ज़िन्दगी zindagi|जिन्दगी zindagi|फिर phir|नज़र nazar|नजर nazar|रोज़ roz|सज़ा saza|मज़ा maza|हज़ार hazaar|आवाज़ aawaaz|हां haan|दुआ dua|बहुत bahut|पहचान pehchaan|गुरु guru|प्रभु prabhu|शिव Shiv|राम Ram|श्याम Shyam|श्री Shri|ॐ Om|' +
      'ਪਿਆਰ pyaar|ਵਾਂਗ waang|ਵਾਂਗੂੰ waangu|ਵਾਲਾ wala|ਵਾਲੇ wale|ਵਾਲੀ wali|ਉਹ oh|ਇਹ eh|ਕਿਉਂ kyun|ਕਿਓਂ kyun|ਕਿਹੜਾ kehda|ਜਿਹੜਾ jehda|ਸਿੰਘ Singh|ਸਰਦਾਰ sardaar|ਵਾਹਿਗੁਰੂ Waheguru|ਗੱਲ gall|ਗੱਲਾਂ gallaan|ਅੱਜ ajj|ਹੁਣ hun|ਇੱਕ ikk|ਇਸ਼ਕ ishq|ਜ਼ਿੰਦਗੀ zindagi|ਰੱਬ rabb|ਰੱਬਾ rabba').split('|').map(x => x.split(' ')).map(([a, b]) => [a.normalize('NFC'), b]));

    /* One word to a row of sounds: consonants, vowels, and vowels that were not written (soft). */
    function sounds(word, block) {
      const out = [], tamil = block === 5, north = NORTH.includes(block);
      let nasal = false, twice = false;
      const vowel = (s, soft) => out.push({ v: s, soft });
      for (let i = 0; i < word.length; i++) {
        const at = word.charCodeAt(i) - 0x900 - block * 128, next = word.charCodeAt(i + 1) - 0x900 - block * 128, last = out[out.length - 1];
        if (at === 77) { if (last && last.soft) out.pop(); }                                        // no vowel here
        else if (at === 60) { const c = out[out.length - 2]; if (c && c.c) c.c = block === 1 && c.c === 'y' ? 'y' : DOTTED[c.c] || (c.c === 's' ? 'sh' : c.c === 'l' ? 'l' : c.c); }
        else if (SIGNS[at]) { if (last && last.soft) out.pop(); vowel(SIGNS[at]); }
        else if (at === 1 || at === 2 || (at === 112 && block === 2)) out.push({ n: true });
        else if (at === 113 && block === 2) twice = true;                                             // addak doubles what follows
        else if (at === 3) out.push({ c: 'h' });
        else if (VOWELS[at] && !(block === 1 && at === 114)) vowel(VOWELS[at]);
        else if (block === 7 + 1 && at >= 122 && at <= 127) out.push({ c: 'nnrllk'[at - 122] });      // Malayalam finals
        else if (at === 78 && block === 1) out.push({ c: 't' });
        else if (LETTERS[at] || (block === 1 && (at === 112 || at === 113))) {
          let c = block === 1 && at === 112 ? 'r' : block === 1 && at === 113 ? 'w' : LETTERS[at];
          if (block === 1) c = { 47: 'j', 53: 'b', 95: 'y' }[at] || c;
          if (SOUTH.includes(block) && at === 36) c = 'th';
          if (block === 8 && at === 30 && !out.length) c = 'nj';
          if (block === 8 && at === 49 && last && last.c === 'n') c = 't';
          if (tamil) {                                     // one Tamil letter, several sounds
            const before = out[out.length - 1], own = at === next || (next === 77 && word.charCodeAt(i + 2) === word.charCodeAt(i)), doubled = before && before.t === at, afterN = before && before.c === 'n' || before && before.c === 'm', between = before && before.v;
            if (at === 21) c = doubled || own ? 'k' : afterN || between ? 'g' : 'k';
            if (at === 26) c = doubled || own ? 'ch' : afterN ? 'j' : 's';
            if (at === 31) c = doubled || own ? 't' : 'd';
            if (at === 36) c = doubled || own ? 'th' : afterN || between ? 'dh' : 'th';
            if (at === 42) c = doubled || own ? 'p' : afterN || between ? 'b' : 'p';
            if (at === 49) c = doubled || own ? 't' : afterN ? 'dr' : 'r';
          }
          if (twice) { out.push({ c: c.length > 1 && c[1] === 'h' ? c[0] : c, twin: true }); twice = false; }
          out.push({ c, t: at });
          vowel(block === 1 ? 'o' : 'a', true);
        }
      }
      return out;
    }

    /* The vowel nobody sings: at the end of a word, and between two open syllables. */
    function drop(list, block) {
      const north = NORTH.includes(block) || block === 1, last = list.length - 1, voiced = list.filter(x => x.v).length;
      if (!north) return list;
      if (list[last] && list[last].soft && voiced > 1) {
        const a = list[last - 1], b = list[last - 2];
        const keep = b && b.c && !b.twin && b.c !== a.c && (a.c === 'y' || (a.c === 'v' && b.c !== 'r') || (a.c === 'r' && (b.c === 't' || (b.c === 'd' && list[last - 3] && (list[last - 3].n || list[last - 3].c === 'n')))));
        if (!keep) list.pop();
      }
      if (block !== 1) for (let i = list.length - 3; i > 1; i--) {
        const x = list[i];
        if (x && x.soft && list[i - 1].c && (list[i - 2].v || list[i - 2].twin) && list[i + 1].c && list[i + 2] && list[i + 2].v) list.splice(i, 1);
      }
      return list;
    }

    function spell(word, block) {
      const north = NORTH.includes(block), list = drop(sounds(word, block), block), many = list.filter(x => x.v).length > 1;
      let out = '';
      list.forEach((x, i) => {
        const a = list[i - 1], b = list[i + 1], ends = !b || (b.n && i === list.length - 2);
        if (x.n) {
          if (block === 2 && !b && a && a.v === 'oo') { out = out.replace(/oo$/, 'u'); return; }       // Punjabi: mainu, tu
          out += (b && /^[pbm]/.test(b.c || '')) || (!b && SOUTH.includes(block)) ? 'm' : 'n';
        } else if (x.c) {
          if (x.twin && i === list.length - 2) return;           // sach, not sacch
          const wide = x.c === 'v' && block !== 1 && !SOUTH.includes(block) && b && b.v === 'aa' && i > 0 && !(list[i + 2] && list[i + 2].c && !list[i + 3] && list[i + 2].c === 'n');
          out += wide ? 'w' : x.c;
        } else {
          let v = x.v;
          const joins = a && a.v;
          if (block === 1) v = { aa: 'a', ee: 'i', oo: 'u' }[v] || v;
          else if (ends && v === 'aa' && !(b && b.n)) v = many || (north && a) ? 'a' : 'aa';
          else if (ends && v === 'ee') v = many || north ? 'i' : 'ee';
          else if (ends && v === 'oo' && !(b && b.n)) v = many || north ? 'u' : 'oo';
          else if (north && ends && v === 'e' && b && b.n) v = 'ei';
          if (joins && north) {                                // a glide where two vowels meet: gaye, aayi, liye
            const before = a.v;
            if (/^(a|aa)$/.test(before) && /^(e|ei|i)$/.test(v)) v = 'y' + v;
            else if (/^(i|ee)$/.test(before) && /^[aeo]/.test(v)) { v = 'y' + v; out = out.replace(/ee$/, 'i'); }
          }
          // kahna is said kehna, but jahaan stays.
          if (north && x.soft && i < 2 && b && b.c === 'h' && (!list[i + 2] || list[i + 2].c || (list[i + 2].soft && list[i + 3]))) v = 'e';
          if (north && x.soft && i > 1 && list[i - 1].c === 'h' && list[i - 2].soft && i < 4 && b && b.c) v = 'e';
          out += v;
        }
      });
      return out.replace(/chchh/g, 'chh').replace(/chch/g, 'cch').replace(/(kh|gh|th|dh|ph|bh|sh|jh)\1/g, (all, x) => x[0] + x).replace(/jn(?=a|e|i|o|u)/g, 'gy').replace(/cchh/g, 'chh');
    }

    // Urdu leaves its short vowels out, so its common words are listed.
    const URDU = Object.fromEntries('میں main|ہوں hoon|ہے hai|ہیں hain|تو tu|تم tum|ہم hum|کا ka|کی ki|کے ke|کو ko|سے se|نے ne|پر par|پہ pe|اور aur|یہ yeh|وہ woh|کیا kya|کیوں kyun|نہیں nahin|نہ na|جو jo|بھی bhi|ہی hi|میرا mera|میری meri|میرے mere|تیرا tera|تیری teri|تیرے tere|مجھے mujhe|تجھے tujhe|مجھ mujh|تجھ tujh|دل dil|پیار pyaar|عشق ishq|محبت mohabbat|جان jaan|زندگی zindagi|دنیا duniya|رات raat|دن din|آنکھوں aankhon|آنکھیں aankhein|خدا khuda|یار yaar|بن bin|بنا bina|ساتھ saath|بات baat|باتیں baatein|یاد yaad|کوئی koi|کچھ kuch|اب ab|جب jab|تب tab|کب kab|کہاں kahaan|یہاں yahaan|وہاں wahaan|ہو ho|گیا gaya|گئی gayi|گئے gaye|تھا tha|تھی thi|تھے the|گا ga|گی gi|گے ge|کر kar|آ aa|جا ja|دے de|لے le|انتظار intezaar|کروں karoon|سجن sajan|صنم sanam|خواب khwaab|چاند chaand|راہ raah|درد dard|غم gham|ہر har|ایک ek|اپنا apna|اپنی apni|اپنے apne|رہا raha|رہی rahi|رہے rahe|سا sa|لیے liye'.split('|').map(x => x.split(' ')));

    const INDIAN = /[\u0900-\u0963\u0970-\u0d7f\u200c\u200d]+/g;
    const local = text => text.normalize('NFC').replace(/[\u0966-\u096f\u0a66-\u0a6f\u0ae6-\u0aef\u09e6-\u09ef]/g, d => (d.charCodeAt(0) - 0x966) % 128).replace(/[।॥]/g, '').replace(INDIAN, word => {
      const bare = word.replace(/[\u200c\u200d\u093d]/g, '');
      return KNOWN[bare] || KNOWN[bare.replace(/ँ/g, 'ं')] || spell(bare, (bare.charCodeAt(0) - 0x900) >> 7);
    }).replace(/(?<=\S\s)میں/g, 'mein').replace(/[\u0600-\u06ff]+/g, word => URDU[word.replace(/ي/g, 'ی').replace(/ك/g, 'ک')] || word);
    const start = text => text.replace(/^([^a-z]*)([a-z])/, (all, a, b) => (/[A-Za-z]/.test(a) ? all : a + b.toUpperCase()));
    return text => start(local(text));
  })();
  /* Anything still not in Latin letters. */
  const FOREIGN = /[\u0370-\u1fff\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\u0600-\u06ff]/;

  /* Korean, Japanese, Chinese, Russian, Arabic and the like: Google's own spelling of them
     (only the lines of the lyrics are sent). Null when it is not available. */
  async function romanised(texts) {
    try {
      const res = await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=en&dt=rm', { method: 'POST', body: new URLSearchParams({ q: texts.join(' | ') }) });
      const out = (await res.json())[0].map(part => part[3] || '').join('').split('|').map(t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/[a-z]/, c => c.toUpperCase()));
      return out.length === texts.length ? out : null;
    } catch (_) { return null; }
  }

  // --------------------------------------------------------------- player --

  const PLAY = 'M3 1.7v12.6a.7.7 0 0 0 1.05.6l10.9-6.3a.7.7 0 0 0 0-1.2L4.05 1.1A.7.7 0 0 0 3 1.7z';
  const PAUSE = 'M2.7 1h3.6v14H2.7zM9.7 1h3.6v14H9.7z';
  const clock = ms => Math.floor(ms / 60000) + ':' + String(Math.floor(ms / 1000) % 60).padStart(2, '0');

  /* Script and display faces are unreadable in capitals. */
  const calmCase = text => (text.length > 3 && text === text.toUpperCase() && text !== text.toLowerCase() ? text[0] + text.slice(1).toLowerCase().replace(/\bi\b/g, 'I') : text);

  const togglePage = () => (player ? closePlayer() : openPlayer(null, true));
  const full = () => !!player && !player.page;          // our full screen, not the lyrics page
  const fill = bar => bar.style.setProperty('--v', bar.value / (bar.max || 1) * 100 + '%');
  const quotes = text => text.replace(/(^|[\s(\[])"/g, '$1“').replace(/"/g, '”').replace(/(^|[\s(\[“])'(?=\S)(?!(?:cause|til|em|bout|round|cuz|n)\b|\d)/gi, '$1‘').replace(/['`´]/g, '’').replace(/\.{3}/g, '…');
  /* What the full screen and the pop-out have in common: the song bar, repeat and the volume. */
  function addKnobs(ui) {
    ui.seek.onchange = () => { Spicetify.Player.seek(Number(ui.seek.value)); ui.dragging = false; };
    ui.seek.oninput = () => { ui.dragging = true; ui.now.textContent = clock(ui.seek.value); fill(ui.seek); };
    ui.repeat = iconButton('Repeat', 'M4 3h7V.8L15 4l-4 3.2V5H4a2 2 0 0 0-2 2v1H0V7a4 4 0 0 1 4-4zM12 13H5v2.2L1 12l4-3.2V11h7a2 2 0 0 0 2-2V8h2v1a4 4 0 0 1-4 4z', () => { Spicetify.Player.toggleRepeat(); setTimeout(() => showState(ui), 150); });
    ui.volume = el('input', { type: 'range', min: 0, max: 100, ariaLabel: 'Volume' });
    ui.volume.oninput = () => { ui.turning = Date.now(); fill(ui.volume); Spicetify.Player.setVolume(ui.volume.value / 100); };
    ui.loudness = el('div', { className: 'loud' }, ui.volume, iconButton('Mute', 'M8 1v14L3.8 11H1V5h2.8zM10 4.6a4 4 0 0 1 0 6.8zM10 1.2a7 7 0 0 1 0 13.6v-1.9a5.2 5.2 0 0 0 0-9.8z', () => {
            const now = Spicetify.Player.getVolume();
            if (now) ui.loud = now;
            Spicetify.Player.setVolume(now ? 0 : ui.loud || 0.5);
            setTimeout(() => showState(ui), 150);
          }));
  }
  /* Scrolling over the cover turns the volume. */
  function wheelVolume(ui) {
    ui.art.addEventListener('wheel', e => {
      e.preventDefault();
      ui.volume.value = Number(ui.volume.value) - Math.sign(e.deltaY) * 4;
      ui.volume.oninput();
    }, { passive: false });
  }

  /* What both can do besides playing. words: the name of the switch for its lyrics. */
  function extras(its, words) {
    const hush = iconButton('Show or hide the lyrics', 'M1 2h14v9H8l-4 3.500V11H1zM4 4.800v1.400h8V4.800zM4 7.300v1.400h5V7.300z', () => setFlag(words, !flag(words)));
    hush.dataset.flag = words;
    hush.setAttribute('aria-pressed', String(flag(words)));
    return { hush, next: el('div', { className: 'next' }),
      shuffle: iconButton('Shuffle', 'M11 .8 15 4l-4 3.2V5H9.9L4.6 12.2H1v-2h2.6L8.9 3H11zM1 3.8h3.6l1.7 2.3-1.2 1.7L3.6 5.8H1zM11 8.8l4 3.2-4 3.2V13H8.9l-1.8-2.4 1.2-1.7L9.9 11H11z', () => { Spicetify.Player.toggleShuffle(); setTimeout(() => showState(its()), 150); }),
      list: iconButton('Next songs', 'M1 2h14v2H1zM1 7h14v2H1zM1 12h9v2H1z', () => { its().node.classList.toggle('queue'); its().coming = null; showState(its()); }),
      swap: iconButton('Album on the other side', 'M5 1.5 1 5l4 3.5V6h8V4H5zM11 7.5V10H3v2h8v2.5l4-3.5z', () => setChoice('cover', choice('cover') === 'left' ? 'right' : 'left')) };
  }

  /* page: only the lyrics, in the middle of the normal window. */
  function openPlayer(e, page = false) {
    if (player && player.page && !page) closePlayer();
    if (player) return;
    if (popup) togglePopup();
    const ui = {
      cover: el('img', { className: 'cover', alt: '' }), title: el('h1'), artist: el('p', { className: 'artist' }),
      seek: el('input', { type: 'range', min: 0, ariaLabel: 'Position in song' }),
      now: el('span'), total: el('span'), words: el('div', { className: 'words' }),
      play: iconButton('Play or pause', PLAY, () => Spicetify.Player.togglePlay(), 'play'), 
      ...extras(() => ui, 'lyrics'),
      script: iconButton('Hinglish or the original script', '', () => setFlag('hinglish', !flag('hinglish')), 'script'),
      lines: [], active: -1, stars: [], sparks: el('canvas', { className: 'sparks' })
    };
    addKnobs(ui);
    ui.node = el('div', { id: 'rooms-player' },
      el('div', { className: 'side' },
        ui.art = el('div', { className: 'art' }, ui.cover, el('div', { className: 'over' },
          el('div', { className: 'tune' }, ui.script, ui.hush, ui.list,
            ui.swap,
            iconButton('Style and font', 'M1 3h7.2a2.5 2.5 0 0 1 4.6 0H15v2h-2.2a2.5 2.5 0 0 1-4.6 0H1zM1 11h2.2a2.5 2.5 0 0 1 4.6 0H15v2H7.8a2.5 2.5 0 0 1-4.6 0H1z', togglePopup),
            iconButton('Close', CROSS, closePlayer, 'close')),
          ui.loudness,
          el('div', { className: 'controls' }, ui.shuffle,
            iconButton('Previous', 'M3 1h2v6L13.5 1.5v13L5 9v6H3z', () => Spicetify.Player.back()), ui.play,
            iconButton('Next', 'M13 1h-2v6L2.5 1.5v13L11 9v6h2z', () => Spicetify.Player.next()), ui.repeat))),
        el('div', { className: 'times' }, ui.now, ui.seek, ui.total), ui.title, ui.artist),
      ui.words, ui.next, ui.sparks);
    wheelVolume(ui);
    ui.page = page;
    ui.script.hidden = true;
    if (page) { ui.node.append(ui.script); return openPage(ui); }
    // The controls and the pointer show while the mouse moves, and go two seconds after.
    const wake = ui.wake = () => {
      root.removeAttribute('data-rooms-idle');
      clearTimeout(ui.sleep);
      ui.sleep = setTimeout(() => { if (popup || tour) wake(); else root.setAttribute('data-rooms-idle', ''); }, 2200);
    };
    for (const kind of ['pointermove', 'pointerdown', 'wheel']) ui.node.addEventListener(kind, wake, { passive: true });
    wake();
    // How far the mouse has travelled decides how much of the effect it leaves behind.
    ui.node.addEventListener('pointermove', e => {
      if (ui.mouse) ui.walked = (ui.walked || 0) + Math.hypot(e.clientX - ui.mouse.x, e.clientY - ui.mouse.y);
      ui.mouse = { x: e.clientX, y: e.clientY };
    });
    ui.node.setAttribute('role', 'dialog');
    ui.node.setAttribute('aria-label', 'Full-screen player');
    root.dataset.roomsPlayer = '';
    run(ui);
    if (root.requestFullscreen) root.requestFullscreen().then(() => { ui.full = true; }).catch(() => {});
  }

  /* Shuffle, repeat, volume and the next songs, as Spotify has them now. */
  function showState(ui) {
    const P = Spicetify.Player, repeat = P.getRepeat(), open = ui.node.classList.contains('queue');
    ui.repeat.setAttribute('aria-pressed', String(repeat > 0));
    ui.repeat.toggleAttribute('data-one', repeat === 2);
    ui.repeat.title = ['Repeat is off', 'Repeating all', 'Repeating this song'][repeat] || 'Repeat';
    if (Date.now() - (ui.turning || 0) > 1500) { ui.volume.value = Math.round(P.getVolume() * 100); fill(ui.volume); }
    if (ui.shuffle) { ui.shuffle.setAttribute('aria-pressed', String(!!P.getShuffle())); ui.list.setAttribute('aria-pressed', String(open)); }
    if (!open) return;
    const songs = ((Spicetify.Queue && Spicetify.Queue.nextTracks) || []).filter(t => t.contextTrack && /^spotify:(track|episode|local):/.test(t.contextTrack.uri)).slice(0, 30);
    const coming = songs.map(t => t.contextTrack.uri).join();
    if (coming === ui.coming) return;
    ui.coming = coming;
    ui.next.replaceChildren(el('h2', { textContent: 'Next songs' }), ...songs.map((t, i) => {
      const { uri, uid, metadata: m = {} } = t.contextTrack, context = P.data && P.data.context && P.data.context.uri, image = m.image_small_url || m.image_url || '';
      return el('button', { type: 'button', onclick: () => (i === 0 ? P.next() : context && t.provider !== 'queue' ? P.playUri(context, {}, { skipTo: { uri, uid } }) : P.playUri(uri)) },
        el('img', { alt: '', src: image.replace('spotify:image:', 'https://i.scdn.co/image/') }), el('span', {}, m.title || 'Song', el('small', { textContent: m.artist_name || '' })));
    }));
    if (!songs.length) ui.next.append(el('p', { textContent: 'Nothing is waiting.' }));
  }

  function openPage(ui) {
    const area = document.querySelector('[data-rooms-area="main-view"]');
    if (!area) return;
    const place = () => {
      const r = area.getBoundingClientRect();
      ui.node.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;--w:${r.width}px;--h:${r.height}px`;
    };
    ui.node.classList.add('page');
    ui.node.setAttribute('role', 'region');
    ui.node.setAttribute('aria-label', 'Lyrics');
    ui.sizes = new ResizeObserver(place);
    ui.sizes.observe(area);
    ui.sizes.observe(document.body);
    place();
    try { ui.leave = Spicetify.Platform.History.listen(closePlayer); } catch (_) { /* then the button or Esc closes it */ }
    root.dataset.roomsPage = '';
    run(ui);
  }

  function run(ui) {
    player = ui;
    document.body.append(ui.node);
    pageButton.setAttribute('aria-pressed', String(ui.page));
    ui.halt = animate(() => tick(ui), 'words');
    showSong();
    refresh();
  }

  function closePlayer() {
    if (!player) return;
    if (player.sizes) player.sizes.disconnect();
    if (typeof player.leave === 'function') player.leave();
    pageButton.setAttribute('aria-pressed', 'false');
    delete root.dataset.roomsPage;
    player.halt();
    clearTimeout(player.sleep);
    root.removeAttribute('data-rooms-idle');
    player.node.remove();
    player = null;
    if (popup) togglePopup();
    delete root.dataset.roomsPlayer;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }

  const bare = ui => {
    const none = ui.node.classList.toggle('no-lyrics', !(ui.found && ui.found.lines.length) || (ui === player && !ui.page && !flag('lyrics')) || (ui === mini && !flag('popwords')));
    if (ui.card) ui.card.dataset.roomsCard = none ? '' : 'on';
  };
  const places = () => [player, side, mini].filter(Boolean);     // everywhere our lyrics are open
  const showSong = () => places().forEach(loadSong);
  const spell = found => { for (const line of found.lines) if (!line.raw) { line.raw = quotes(calmCase(line.text)); line.latin = hinglish(line.raw); } };
  async function loadSong(ui) {
    const item = Spicetify.Player.data && Spicetify.Player.data.item;
    if (ui === player) study();
    if (ui === player && falling && item && ui.uri && ui.uri !== item.uri) falling.release();
    ui.uri = item && item.uri;
    ui.lines = [];
    ui.active = -1;
    ui.words.replaceChildren();
    ui.node.classList.add('no-lyrics');
    if (!item) return;
    const meta = item.metadata || {};
    ui.names = [quotes(calmCase(meta.title || item.name || '')), (item.artists && item.artists.map(a => a.name).join(', ')) || meta.artist_name || ''];
    ui.found = null;
    ui.script.hidden = true;
    nameSong(ui);
    ui.title.className = ui.title.textContent.length > 34 ? 'long' : '';
    const url = coverUrl();
    if (url) ui.cover.src = url; else ui.cover.removeAttribute('src');
    const found = await fetchLyrics(item);
    if (!places().includes(ui) || ui.uri !== item.uri) return;   // closed or skipped while loading
    ui.words.classList.toggle('plain', !found.synced);
    ui.words.scrollTop = 0;
    spell(found);
    ui.found = found;
    bare(ui);
    drawLyrics(ui);
    tick(ui);
    const rest = found.lines.filter(l => FOREIGN.test(l.latin));
    if (!rest.length) return;
    const spelled = await romanised(rest.map(l => l.latin));
    if (!spelled || ui.found !== found) return;
    rest.forEach((l, i) => { l.latin = spelled[i] || l.latin; });
    if (flag('hinglish')) { drawLyrics(ui); tick(ui); }
  }

  const nameSong = ui => [ui.title, ui.artist].forEach((e, i) => { e.textContent = flag('hinglish') ? hinglish(ui.names[i]) : ui.names[i]; });

  /* Writes the lyrics, in Hinglish or in their own script. */
  function drawLyrics(ui) {
    const { lines, synced } = ui.found, foreign = [...lines.map(l => l.raw), ...ui.names].some(t => FOREIGN.test(t)), latin = flag('hinglish');
    ui.script.hidden = !foreign;
    ui.script.textContent = latin ? 'अ' : 'Aa';
    ui.script.title = latin ? 'Show the original script' : 'Show in Hinglish';
    if (foreign && !document.getElementById('rooms-scripts')) loadScripts();
    ui.words.classList.toggle('native', foreign && !latin);
    ui.active = -1;
    for (const line of lines) line.text = latin ? line.latin : line.raw;
    ui.words.replaceChildren(...lines.map(line => {
      const p = el('p', { textContent: line.text || '♪', dir: 'auto' });
      if (synced) {
        // Words, so each can light up; scripts without spaces go letter by letter.
        const cjk = /[\u3040-\u30ff\u3400-\u9fff]/.test(p.textContent);
        p.replaceChildren(...(cjk ? [...p.textContent] : p.textContent.split(/(\s+)/)).map(w => (w.trim() ? el('span', { textContent: w }) : w)));
        p.dataset.at = line.at;
        p.onclick = () => Spicetify.Player.seek(line.at);
      }
      return p;
    }));
    if (!lines.length && ui.page) { ui.words.classList.add('plain'); ui.words.append(el('p', { textContent: 'No lyrics for this song.' })); }
    if (synced) { ui.lines = lines; timeWords(ui); }
  }

  const turn = () => { for (const a of record.firstChild.getAnimations()) a.updatePlaybackRate(playing() ? 1 : 0.1); };
  record.firstChild.addEventListener('animationstart', turn);
  function showPlaying() {
    const on = Spicetify.Player.isPlaying();
    root.toggleAttribute('data-room-playing', on);
    turn();
    study();
    if (side) side.playing = on;
    for (const ui of [player, mini]) if (ui && ui.playing !== on) ui.play.innerHTML = icon((ui.playing = on) ? PAUSE : PLAY);
  }

  /* The pop-out always shows three lines: the sung one and its neighbours, or the first or last three of the song.
     A neighbour keeps to one row; the sung one may take two, in smaller letters if it needs more. */
  function arrange(ui) {
    const rows = [...ui.words.children], mid = Math.max(0, ui.active), on = rows[mid], high = ui.words.clientHeight;
    ui.laid = rows[0];
    if (!on || ui.words.classList.contains('plain')) return;
    on.style.fontSize = '';
    // The text keeps its size; only a line that alone is taller than the window gives way.
    for (let size = parseFloat(ui.window.getComputedStyle(on).fontSize); high && on.offsetHeight > high && size > 9;) on.style.fontSize = (size *= 0.92) + 'px';
    const gap = 7, place = { [mid]: 0 };
    for (const way of [-1, 1]) for (let i = mid + way, edge = on.offsetHeight / 2 + gap; rows[i]; i += way) {
      const tall = rows[i].offsetHeight;
      if (edge + tall > high / 2) break;
      place[i] = way * (edge + tall / 2);
      edge += tall + gap;
    }
    rows.forEach((row, i) => {
      const near = i in place;
      if (row.classList.contains('near') !== near) row.classList.toggle('near', near);
      row.style.setProperty('--far', Math.abs(i - mid));
      row.style.transform = `translateY(calc(-50% + ${Math.round(near ? place[i] : (i < mid ? -1 : 1) * high)}px))`;
    });
  }

  /* The sung line in its place, a little above the middle. */
  function centre(ui, behavior = 'auto') {
    if (ui === mini) return arrange(ui);
    const row = ui.words.children[ui.active], tall = ui.words.clientHeight;
    if (row) ui.words.scrollTo({ top: row.offsetTop - (row.offsetParent === ui.words ? 0 : ui.words.offsetTop) - tall * 0.4, behavior });
  }

  function tick(ui) {
    // A little ahead: the eye needs a moment, and a word should be lit when it is heard.
    const at = Spicetify.Player.getProgress() + 180 + syncOffset(), total = Spicetify.Player.getDuration(), second = Math.floor(at / 1000);
    if (ui.seek && !ui.dragging && (ui.second !== second || ui.total_ !== total)) {
      ui.second = second;
      ui.total_ = total;
      ui.seek.max = total;
      ui.seek.value = Spicetify.Player.getProgress();
      fill(ui.seek);
      ui.now.textContent = clock(Spicetify.Player.getProgress());
      ui.total.textContent = clock(total);
      if (ui.repeat) try { showState(ui); } catch (_) { /* Spotify is still starting */ }
    }
    let active = -1;
    while (active + 1 < ui.lines.length && ui.lines[active + 1].at <= at) active++;
    const rows = ui.words.children;
    if (active !== ui.active) {
      if (rows[ui.active]) rows[ui.active].classList.remove('on');
      ui.active = active;
      if (rows[active]) {
        rows[active].classList.add('on');
        centre(ui, 'smooth');
      }
    }
    if (ui === mini && ui.laid !== rows[0]) arrange(ui);
    sparkle(ui, rows[active] && !/queue|no-lyrics/.test(ui.node.className) ? sing(rows[active], at) : null);
  }

  /* The Now Playing sidebar: our lyrics take the place of Spotify's inside its own card. */
  let side = null;
  /* The next song right under the lyrics. Only the drawing order changes; the nodes stay where Spotify put them. */
  function orderSide() {
    let next = document.querySelector('[data-rooms-area="right-sidebar"] .main-nowPlayingView-queue');
    const song = next && document.querySelector('[data-rooms-area="right-sidebar"] .main-nowPlayingView-contextItemInfo');
    if (!song) return;
    while (next.parentElement && !next.parentElement.contains(song)) next = next.parentElement;
    const line = next.parentElement;
    if (!line) return;
    line.dataset.roomsOrder = '';
    const holds = e => e.matches(LYRICS) || !!e.querySelector(LYRICS), set = (e, at) => { if (e.dataset.roomsAt !== at) e.dataset.roomsAt = at; };
    for (const e of line.children) {
      const loose = !e.contains(song) && !e.matches(LYRICS) && holds(e) && e.children.length > 1;
      e.toggleAttribute('data-rooms-loose', loose);
      if (loose) for (const inner of e.children) set(inner, holds(inner) ? '1' : '3');
      set(e, e === next ? '2' : e.contains(song) || holds(e) ? '1' : '3');
    }
  }
  const LYRICS = '#SpicyLyricsNPVCard, #rooms-npv, [data-testid="lyrics-npv-section"]';
  function mountSide() {
    const on = 'room' in root.dataset && flag('npv'), spicy = on && document.querySelector('#SpicyLyricsNPVCard .CardBody');
    const line = on && !spicy && document.querySelector('[data-rooms-area="right-sidebar"] .lyrics-lyricsContent-text, aside.NowPlayingView .lyrics-lyricsContent-text');
    const card = spicy || line && (line.closest('[data-testid="lyrics-npv-section"]') || line.closest('[style*="--lyrics-color"]'));
    if (side && side.card === card && card.contains(side.node)) return;
    if (side) { side.halt(); side.eye.disconnect(); side.node.remove(); side.card.removeAttribute('data-rooms-card'); side = null; }
    if (!card) return;
    const ui = side = { card, page: false, lines: [], stars: [], active: -1, playing: Spicetify.Player.isPlaying(), title: el('i'), artist: el('i'), cover: el('img'), words: el('div', { className: 'words' }), sparks: el('canvas', { className: 'sparks' }),
      script: iconButton('Hinglish or the original script', '', () => setFlag('hinglish', !flag('hinglish')), 'script') };
    const fold = iconButton('Fold the lyrics up or down', 'M8 4.500 14 10.500 12.600 12 8 7.400 3.400 12 2 10.500z', () => {
      const up = ui.node.classList.toggle('folded');
      localStorage.setItem('rooms:open', up ? 'off' : 'on');
      fold.setAttribute('aria-expanded', String(!up));
    }, 'fold');
    fold.setAttribute('aria-expanded', String(flag('open')));
    ui.node = el('div', { id: 'rooms-npv', className: 'no-lyrics' }, el('div', { className: 'where' }, el('span', { textContent: 'Lyrics' }),
      ui.script, iconButton('Lyrics in the centre, or back here', CENTRE, togglePage, 'centre'), iconButton('Lyrics in full screen', CORNERS, openPlayer, 'whole'), fold), ui.words, ui.sparks);
    ui.node.classList.toggle('folded', !flag('open'));
    card.dataset.roomsCard = '';
    card.append(ui.node);
    ui.eye = new IntersectionObserver(seen => { ui.seen = seen.at(-1).isIntersecting; });
    ui.eye.observe(ui.node);
    // Nothing while it is out of sight or the lyrics are open elsewhere in the window.
    ui.halt = animate(() => { if (ui.seen && !player && flag('open')) tick(ui); }, 'side');
    loadSong(ui);
  }

  /* The pop-out: a small window that stays above all others, also while Spotify is minimised. It is
     Chromium's picture-in-picture window, so it has no styles of its own: ours, and the attributes
     and colours on <html>, are copied in and kept in step. Its background is our canvas, once more. */
  let mini = null;
  async function togglePop() {
    if (mini) return mini.window.close();
    // It opens in its last place, but always in its normal size; a size given to it lasts until it is closed.
    const kept = {};
    let win;
    try { kept.at = JSON.parse(localStorage.getItem('rooms:pop')).at; } catch (_) { /* as new */ }
    const SIZES = { words: [500, 210], plain: [240, 284] }, form = () => (flag('popwords') || (mini && mini.node.classList.contains('queue')) ? 'words' : 'plain'), sized = () => kept[form()] || SIZES[form()];
    let now = form();
    try { win = await window.documentPictureInPicture.requestWindow({ width: sized()[0], height: sized()[1], preferInitialWindowPlacement: true }); }
    catch (_) { if (Spicetify.showNotification) Spicetify.showNotification('This Spotify version cannot open the pop-out.', true); return; }
    try { if (kept.at) win.moveTo(...kept.at); } catch (_) { /* where Windows puts it */ }
    const keep = () => { if (!win.innerWidth) return; kept[now] = [win.innerWidth, win.innerHeight]; kept.at = [win.screenX, win.screenY]; localStorage.setItem('rooms:pop', JSON.stringify({ at: kept.at })); };
    /* After a click that shows or hides what is beside the album. */
    const shape = () => {
      if (form() === now) return;
      keep();
      now = form();
      const [w, h] = sized();
      try { win.resizeTo(w + win.outerWidth - win.innerWidth, h + win.outerHeight - win.innerHeight); } catch (_) { /* the layout fits any shape */ }
    };
    const doc = win.document, glass = el('canvas', { className: 'glass' }), pen = glass.getContext('2d', { alpha: false }), P = Spicetify.Player;
    const ui = { window: win, page: false, lines: [], stars: [], active: -1, title: el('h1'), artist: el('p', { className: 'artist' }), cover: el('img', { className: 'cover', alt: '' }), words: el('div', { className: 'words' }), sparks: el('canvas', { className: 'sparks' }), ...extras(() => ui, 'popwords'),
      seek: el('input', { type: 'range', min: 0, ariaLabel: 'Position in song' }), now: el('span'), total: el('span'), play: iconButton('Play or pause', PLAY, () => P.togglePlay(), 'play'), script: iconButton('Hinglish or the original script', '', () => setFlag('hinglish', !flag('hinglish')), 'script') };
    addKnobs(ui);
    /* See-through, and the mouse goes through it to what is behind; the album still feels it, to switch this off again.
       A page cannot do that to its own window, so the program of the taskbar strip does. */
    const haunt = async on => {
      const box = ui.art.getBoundingClientRect(), dx = (win.outerWidth - win.innerWidth) / 2, dy = win.outerHeight - win.innerHeight - dx;
      try {
        await post('/ghost', { on, hole: [(box.left + dx) / win.outerWidth, (box.top + dy) / win.outerHeight, (box.right + dx) / win.outerWidth, (box.bottom + dy) / win.outerHeight] });
        ui.ghost.setAttribute('aria-pressed', String(on));
      } catch (_) { ui.ghost.setAttribute('aria-pressed', 'false'); if (on) stripMissing(); }
    };
    const ghostly = () => ui.ghost.getAttribute('aria-pressed') === 'true';
    ui.ghost = iconButton('See through it', 'M8 1c2.500 3 5 5.600 5 8.700a5 5 0 0 1-10 0C3 6.600 5.500 4 8 1zm0 2.700C6.200 5.900 4.700 7.800 4.700 9.700A3.300 3.300 0 0 0 8 13z', () => haunt(!ghostly()));
    ui.ghost.setAttribute('aria-pressed', 'false');
    ui.node = el('div', { id: 'rooms-mini', className: 'no-lyrics' }, glass, ui.art = el('div', { className: 'art' }, ui.cover, el('div', { className: 'over' },
      el('div', {}, ui.script, ui.list, ui.swap, ui.ghost, iconButton('Close', CROSS, () => win.close(), 'close')),
      el('div', { className: 'controls' }, iconButton('Previous', 'M3 1h2v6L13.5 1.5v13L5 9v6H3z', () => P.back()), ui.play, iconButton('Next', 'M13 1h-2v6L2.5 1.5v13L11 9v6h2z', () => P.next())),
      el('div', {}, ui.shuffle, ui.repeat, ui.hush, ui.loudness))), el('div', { className: 'name' }, ui.title, ui.artist), ui.words, ui.next, ui.sparks);
    for (const button of [ui.hush, ui.list]) button.addEventListener('click', shape);
    wheelVolume(ui);
    win.addEventListener('resize', () => { arrange(ui); if (ghostly()) haunt(true); });
    /* The whole window is its own handle. Spotify lets a page move this window; where it may not,
       Windows does it, and then only the album and the buttons feel the mouse. */
    let held = null, moved = false;
    ui.node.addEventListener('pointerdown', e => {
      moved = false;
      if (e.button || e.target.closest('button, input, .next, .words.plain') || ghostly()) return;       // see-through, it also stays where it is
      held = { x: e.screenX, y: e.screenY, left: win.screenX, top: win.screenY };
      ui.node.setPointerCapture(e.pointerId);
    });
    ui.node.addEventListener('pointermove', e => {
      if (!held) return;
      const x = e.screenX - held.x, y = e.screenY - held.y;
      if (!moved && Math.hypot(x, y) < 5) return;
      moved = true;
      ui.node.classList.add('dragged');
      try { win.moveTo(held.left + x, held.top + y); } catch (_) { /* seen when it is let go */ }
    });
    for (const kind of ['pointerup', 'pointercancel']) ui.node.addEventListener(kind, e => {
      if (held && moved && Math.hypot(e.screenX - held.x, e.screenY - held.y) > 30 && win.screenX === held.left && win.screenY === held.top) ui.node.dataset.native = '';
      held = null;
      ui.node.classList.remove('dragged');
    });
    ui.node.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); } moved = false; }, true);      // a drag that began on a line does not jump to it
    // Flow draws the moving background once more in this window's own shape. Its rows come from the bottom up; the style sheet turns them over.
    ui.size = () => { const sharp = win.devicePixelRatio || 1; return [win.innerWidth * sharp, win.innerHeight * sharp]; };
    ui.show = (w, h, bytes) => {
      if (glass.width !== w || glass.height !== h) { glass.width = w; glass.height = h; }
      pen.putImageData(new ImageData(new Uint8ClampedArray(bytes.buffer), w, h), 0, 0);
    };
    const mirror = () => { for (const a of [...root.attributes]) if (/^(style|data-room.*|dir)$/.test(a.name) && a.name !== 'data-rooms-nap') doc.documentElement.setAttribute(a.name, a.value); for (const a of [...doc.documentElement.attributes]) if (/^data-room/.test(a.name) && a.name !== 'data-rooms-mini' && !root.hasAttribute(a.name)) doc.documentElement.removeAttribute(a.name); };
    const sheets = () => { for (const e of document.head.querySelectorAll('style[id^="rooms-"]')) if (!doc.getElementById(e.id)) doc.head.append(doc.importNode(e, true)); };
    const looks = new MutationObserver(mirror), more = new MutationObserver(sheets);
    looks.observe(root, { attributes: true });
    more.observe(document.head, { childList: true });
    doc.title = 'Room Alone';
    doc.documentElement.setAttribute('data-rooms-mini', '');
    mirror();
    sheets();
    for (const [family, source, sizes] of ownFonts) try { const face = new win.FontFace(family, source, sizes); doc.fonts.add(face); } catch (_) { /* the next family in the list */ }
    doc.body.append(ui.node);
    mini = ui;
    ui.halt = animate(() => tick(ui), 'side', true);
    popButton.setAttribute('aria-pressed', 'true');
    win.addEventListener('pointermove', touch, { passive: true });
    const keeping = setInterval(keep, 1000);
    win.addEventListener('pagehide', () => { clearInterval(keeping); if (ghostly()) post('/ghost', { on: false }).catch(() => {}); ui.halt(); looks.disconnect(); more.disconnect(); mini = null; popButton.setAttribute('aria-pressed', 'false'); rest(); });
    loadSong(ui);
    showPlaying();
    rest();
  }

  /* The taskbar strip (taskbar/strip.pyw) is a small program of its own, because a page cannot draw on the taskbar.
     It is told once a second what is playing, asks for the lyrics and cover of a new song, and sends back
     which of its buttons was pressed. Off unless switched on in Settings, Extras. */
  const STRIP = 'http://127.0.0.1:7895', stripOn = () => localStorage.getItem('rooms:strip') === 'on';
  const post = async (path, body) => (await fetch(STRIP + path, { method: 'POST', body: JSON.stringify(body) })).json();
  let stripBusy = false, stripListens = false, stripMoves = false;
  const stripMissing = () => Spicetify.showNotification && Spicetify.showNotification('The taskbar strip is not running yet: start taskbar/strip.pyw.', true);
  async function tellStrip(switched) {
    const P = Spicetify.Player, item = P.data && P.data.item;
    if (!stripOn()) { if (switched) post('/off', {}).catch(() => {}); return; }
    if (!item) return;
    const key = item.uri + (flag('hinglish') ? '' : ':own'), names = [quotes(calmCase((item.metadata || {}).title || item.name || '')), (item.artists && item.artists.map(a => a.name).join(', ')) || (item.metadata || {}).artist_name || ''];
    const pen = tellStrip.pen || (tellStrip.pen = document.createElement('canvas').getContext('2d'));
    const colours = ['--lux-ground', '--lux-cream', '--lux-metal-high'].map(name => { pen.fillStyle = '#888'; pen.fillStyle = root.style.getPropertyValue(name); return pen.fillStyle; });
    try {
      const { need, side: size } = await post('/now', { key, colours, move: stripMoves, line: flag('stripline'), name: flag('hinglish') ? hinglish(names[0]) : names[0], artist: names[1], playing: P.isPlaying(), at: P.getProgress() + syncOffset(), total: P.getDuration() });
      if (!stripListens) stripPresses();
      if (!need || stripBusy) return;
      stripBusy = true;
      try {
        const [found, cover] = await Promise.all([fetchLyrics(item), stripCover(size)]);
        spell(found);
        await post('/song', { key, cover, lines: found.synced ? found.lines.map(l => ({ at: l.at, text: flag('hinglish') ? l.latin : l.raw })) : [] });
      } finally { stripBusy = false; }
    } catch (_) { if (switched) stripMissing(); }
  }
  async function stripPresses() {
    stripListens = true;
    try {
      while (stripOn()) {
        const what = (await (await fetch(STRIP + '/press')).json()).do, P = Spicetify.Player;
        if (!what) continue;
        ({ next: () => P.next(), back: () => P.back(), play: () => P.togglePlay() })[what]?.();
        setTimeout(tellStrip, 120);
      }
    } catch (_) { /* it was closed; the next tellStrip that reaches it listens again */ }
    stripListens = false;
  }
  /* The cover as a small PNG with round corners, in just the size it has there. */
  async function stripCover(size) {
    const image = new Image(), canvas = el('canvas', { width: size, height: size }), pen = canvas.getContext('2d');
    image.crossOrigin = 'anonymous';
    image.src = coverUrl() || '';
    try { await image.decode(); } catch (_) { return ''; }
    pen.beginPath(); pen.roundRect(0, 0, size, size, size * 0.16); pen.clip();
    pen.imageSmoothingQuality = 'high';
    pen.drawImage(image, 0, 0, size, size);
    return canvas.toDataURL('image/png').split(',')[1];
  }

  /* Gives every word a start and an end. Real word times are used where Spotify has
     them. Otherwise only the line's start is known: the singer's pace is taken from
     the song's busier lines (a long gap is a pause, not slow singing), and a line's
     time is shared out by syllables, the last word held a little longer. */
  function timeWords(ui) {
    const gap = i => (ui.lines[i + 1] ? ui.lines[i + 1].at - ui.lines[i].at : Infinity);
    const beats = word => (word.match(/[aeiouyà-öø-ÿ]+/gi) || [1]).length + word.length * 0.12;
    const words = ui.lines.map((_, i) => [...ui.words.children[i].querySelectorAll('span')]), said = ui.lines.map((line, i) => { const list = (line.latin || line.text).split(/\s+/).filter(Boolean); return words[i].map((w, k) => beats(list.length === words[i].length ? list[k] : w.textContent)); }), sums = said.map(list => list.reduce((a, b) => a + b, 0));
    const paces = sums.map((n, i) => gap(i) / n).filter((v, i) => sums[i] > 5 && isFinite(v)).sort((a, b) => a - b);
    const pace = Math.max(110, Math.min(330, paces[Math.floor(paces.length * 0.35)] || 220));
    ui.lines.forEach((line, i) => {
      const list = words[i], end = line.at + Math.min(gap(i) * 0.94, (sums[i] + 0.8) * pace);
      const own = line.raw.split(/\s+/).filter(Boolean);      // the words as Spotify counted them
      if (line.parts && line.parts.length && (own.length === list.length || line.text === line.raw)) {
        let from = 0;
        list.forEach((w, k) => {
          const word = own.length === list.length ? own[k] : w.textContent;
          from = line.raw.indexOf(word, from);
          let passed = 0;
          for (const part of line.parts) { if (passed > from) break; w.start = part.at; passed += part.size; }
          from += word.length;
        });
        list.forEach((w, k) => { w.end = list[k + 1] ? list[k + 1].start : Math.max(end, w.start + 250); });
        return;
      }
      let at = line.at;
      list.forEach((w, k) => { w.start = at; at = w.end = at + (end - line.at) * (said[i][k] + (k === list.length - 1 ? 0.8 : 0)) / (sums[i] + 0.8); });
    });
  }

  function sing(row, at) {
    let edge = null;
    for (const span of row.querySelectorAll('span')) {
      const p = Math.max(0, Math.min(1, (at - span.start) / Math.max(1, span.end - span.start)));
      if (p > 0 && p < 1) edge = [span, p];
      if (span.p === p) continue;
      span.p = p;
      span.style.setProperty('--p', p.toFixed(3));
      span.classList.toggle('now', p > 0 && p < 1);
    }
    return edge;
  }

  /* The effect on the word being sung, drawn on one canvas over the lyrics. Each
     line picks its own direction: a corner, an edge, straight up or down. */
  const EFFECTS = CHOICES.words[1].map(c => c[0]).filter(id => id !== 'surprise' && id !== 'none');
  const EVERY = { sparkle: 26, dust: 11, comet: 110, shooting: 170, fireflies: 90, petals: 75, glow: Infinity };   // ms between two
  const STEP = { sparkle: 15, dust: 6, comet: 45, shooting: 75, fireflies: 50, petals: 42, glow: Infinity };         // pixels of mouse travel between two

  /* One new light of a kind at x, y: near a sung word, or (small) at the mouse. */
  function spawn(ui, kind, x, y, tall, wx, wy, scroll) {
    const any = Math.random, small = scroll === null ? 0.35 : 1, up = y + tall * (any() - 0.5) * 0.6, far = (150 + any() * 220) * (small < 1 ? 0.6 : 1), late = 0.45 + any() * 0.2, spread = (any() - 0.5) * 160 * small;
    const born = more => ui.stars.push({ kind, x, y, vx: 0, vy: 0, scroll, age: 0, life: 1, turn: any(), ...more });
    if (kind === 'sparkle' || kind === 'comet') born({ kind: 'sparkle', x: x + (any() - 0.5) * 16, y: up, vx: wx * 24 + (any() - 0.5) * 22, vy: wy * 24 + (any() - 0.5) * 22, size: 5 + any() * any() * 17, life: 0.7 + any() * 0.9 });
    if (kind === 'dust') born({ x: x + (any() - 0.5) * 34, y: up, vx: wx * (12 + any() * 34) + (any() - 0.5) * 12, vy: wy * (12 + any() * 24) + (any() - 0.5) * 12, size: 0.7 + any() * any() * 2.6, life: 1.3 + any() * 0.9 });
    if (kind === 'shooting') born({ x: x + wx * far - wy * spread, y: y + wy * far + wx * spread, vx: (-wx * far + wy * spread) / late, vy: (-wy * far - wx * spread) / late, size: 2, life: late });
    if (kind === 'fireflies') born({ x: x + (any() - 0.5) * 260 * small, y: y + (any() - 0.5) * 120 * small, vx: wx * 14 + (any() - 0.5) * 20, vy: wy * 14 + (any() - 0.5) * 20, size: 9 + any() * 7, life: 1.6 + any() * 1.4 });
    if (kind === 'petals') born({ x: x + (any() - 0.5) * 60 * small, y: up - 8, vx: wx * 30 + (any() - 0.5) * 24, vy: 16 + wy * 12 + any() * 18, size: 4 + any() * 5, life: 1.6 + any() * 1.1 });
  }

  function sparkle(ui, edge) {
    const now = performance.now(), dt = Math.min(0.05, (now - (ui.sparked || now)) / 1000), any = Math.random, top = ui.words.scrollTop;
    ui.sparked = now;
    if (calm.matches) return;
    if (ui.active !== ui.lineSeen) {
      ui.lineSeen = ui.active;
      ui.way = ((ui.way || 0) + 1 + Math.floor(any() * 7)) % 8;
      ui.surprise = EFFECTS[(EFFECTS.indexOf(ui.surprise) + 1 + Math.floor(any() * (EFFECTS.length - 1))) % EFFECTS.length];
      ui.arrive = 0;
    }
    const chosen = choice('words'), kind = chosen === 'surprise' ? ui.surprise : chosen, angle = ui.way * Math.PI / 4, wx = Math.cos(angle), wy = Math.sin(angle);
    ui.kind = kind;
    if (kind === 'none') edge = null;
    ui.glow = Math.max(0, Math.min(1, (ui.glow || 0) + (edge ? dt * 4 : -dt * 1.2)));
    ui.trail = (ui.trail || []).filter(point => now - point.at < 620);
    if (edge) {
      const box = edge[0].getBoundingClientRect(), from = ui.sparks.getBoundingClientRect(), x = box.left - from.left + box.width * edge[1], y = box.top - from.top + box.height / 2, near = ui.spot && Math.abs(ui.spot.y - y) < box.height / 2;
      ui.spot = { x: near ? ui.spot.x + (x - ui.spot.x) * Math.min(1, dt * 14) : x, y, r: box.height };
      const pace = { slow: 1.6, medium: 1, fast: 0.6 }[choice('speed')];
      if (ui.playing && now - (ui.lastSpark || 0) > EVERY[kind] * pace) {
        ui.lastSpark = now;
        spawn(ui, kind, x, y, box.height, wx, wy, top);
      }
      if (kind === 'comet') {
        // Flies in from this line's corner, then weaves along the words.
        ui.arrive = Math.min(1, ui.arrive + dt * 2.4);
        const left = Math.pow(1 - ui.arrive, 2) * 420;
        ui.trail.push({ x: ui.spot.x + wx * left, y: y + wy * left + Math.sin(now / 210 / pace) * box.height * 0.3, scroll: top, at: now });
      }
    }
    // The mouse leaves the same effect behind it, anywhere in the window.
    const walked = kind === 'none' ? 0 : ui.walked || 0;
    ui.walked = 0;
    ui.tail = (ui.tail || []).filter(point => now - point.at < 620);
    ui.halo = Math.max(0, Math.min(1, (ui.halo || 0) + (kind === 'glow' ? walked / 90 : 0) - dt * 1.1));
    if (walked) {
      if (kind === 'comet') ui.tail.push({ ...ui.mouse, scroll: null, at: now });
      ui.steps = (ui.steps || 0) + walked / STEP[kind];
      for (let n = Math.min(5, Math.floor(ui.steps)); n > 0; n--) { const a = any() * 6.283; spawn(ui, kind, ui.mouse.x, ui.mouse.y, 26, Math.cos(a), Math.sin(a), null); }
      ui.steps %= 1;
    }
    const lift = scroll => (scroll === null ? 0 : top - scroll);          // lyrics scroll under their lights; the mouse's stay put
    const canvas = ui.sparks, pen = canvas.pen || (canvas.pen = canvas.getContext('2d'));
    if (!ui.stars.length && !ui.dirty && !ui.glow && !ui.trail.length && !ui.halo && !ui.tail.length) return;
    const W = canvas.clientWidth, H = canvas.clientHeight;
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    pen.clearRect(0, 0, canvas.width, canvas.height);
    ui.stars = ui.stars.filter(s => (s.age += dt) < s.life);
    ui.dirty = ui.stars.length > 0 || ui.glow > 0 || ui.halo > 0 || ui.trail.length + ui.tail.length > 0;
    const colour = root.style.getPropertyValue('--lux-metal-high');
    const light = (x, y, r, wide, alpha) => {
      const fill = pen.createRadialGradient(0, 0, 0, 0, 0, r);
      // A bell curve, so the light has no edge.
      for (let i = 0; i <= 10; i++) fill.addColorStop(i / 10, colour.replace(')', ` / ${(Math.exp(-i * i / 20) * (1 - i / 10)).toFixed(3)})`));
      pen.fillStyle = fill; pen.globalAlpha = alpha;
      pen.setTransform(wide, 0, 0, 0.8, x, y);
      pen.fillRect(-r, -r, r * 2, r * 2);
    };
    if (ui.glow && ui.spot) light(ui.spot.x, ui.spot.y, ui.spot.r * (kind === 'glow' ? 2 : 1.6), 1.7, (kind === 'glow' ? 0.34 : 0.24) * ui.glow);
    if (ui.halo) light(ui.mouse.x, ui.mouse.y, 95, 1.1, 0.34 * ui.halo);
    pen.fillStyle = pen.strokeStyle = colour;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    for (const point of [...ui.trail, ...ui.tail]) {
      const t = 1 - (now - point.at) / 620;
      pen.globalAlpha = t * t * 0.75;
      pen.beginPath(); pen.arc(point.x, point.y - lift(point.scroll), 0.5 + 3.2 * t, 0, 6.29); pen.fill();
    }
    for (const head of [ui.trail.at(-1), ui.tail.at(-1)]) if (head) light(head.x, head.y - lift(head.scroll), 16, 1.25, 1);
    for (const s of ui.stars) {
      const t = s.age / s.life, fade = Math.sqrt(Math.sin(Math.PI * t)), x = s.x + s.vx * s.age, y = s.y + s.vy * s.age - lift(s.scroll);
      if (s.kind === 'fireflies') { light(x + Math.sin(s.age * 2 + s.turn * 6) * 9, y + Math.cos(s.age * 1.6 + s.turn * 6) * 7, s.size, 1, fade * (0.76 + 0.24 * Math.sin(s.age * 5 + s.turn * 6))); continue; }
      pen.fillStyle = colour;
      pen.setTransform(1, 0, 0, 1, x, y);
      pen.beginPath();
      if (s.kind === 'sparkle') {
        const r = s.size * (ui === side || ui === mini ? 0.55 : 1) * Math.sin(Math.PI * t), w = r * 0.17;
        pen.globalAlpha = fade * (0.7 + 0.3 * Math.sin(s.age * 22 + s.turn * 6));
        for (let i = 0; i < 4; i++) { pen.rotate(Math.PI / 2); pen.lineTo(r, 0); pen.lineTo(w, w); }
        pen.fill();
      } else if (s.kind === 'dust') {
        pen.globalAlpha = fade * (0.7 + 0.3 * Math.sin(s.age * 9 + s.turn * 6));
        pen.arc(0, Math.sin(s.age * 3 + s.turn * 6) * 5, s.size, 0, 6.29); pen.fill();
      } else if (s.kind === 'shooting') {
        const tail = Math.min(0.13, s.age);
        for (let i = 0; i < 7; i++) { pen.globalAlpha = fade * (1 - i / 7) * 0.8; pen.beginPath(); pen.arc(-s.vx * tail * i / 7, -s.vy * tail * i / 7, s.size * (1 - i / 8), 0, 6.29); pen.fill(); }
      } else if (s.kind === 'petals') {
        pen.globalAlpha = fade * 0.8;
        pen.rotate(s.turn * 6 + s.age * 2);
        pen.ellipse(0, 0, s.size, s.size * (0.25 + 0.3 * Math.abs(Math.sin(s.age * 2.4 + s.turn * 6))), 0, 0, 6.29); pen.fill();
      }
    }
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.globalAlpha = 1;
  }

  // --------------------------------------------------------------- mounts --

  /* Spicetify's own Topbar and Playbar slots depend on class names it has not
     mapped for every Spotify release, so attach to Spotify's test ids instead. */
  const pageButton = el('button', { type: 'button', className: 'rooms-open', title: 'Lyrics here, in the normal window', ariaLabel: 'Room Alone lyrics', textContent: 'Lyrics',
    onclick: togglePage });
  const barButtons = el('span', { id: 'rooms-buttons' },
    el('button', { type: 'button', className: 'rooms-open', title: 'Full screen with album art and lyrics', onclick: openPlayer,
      innerHTML: icon('M1 3h7v7H1zM10 3h5v1.5h-5zm0 2.75h5v1.5h-5zM10 8.5h3v1.5h-3zM1 12h14v1.5H1z') + 'Rooms' }));
  const popButton = iconButton('Pop-out player: a small window that stays on top', 'M1 2h14v5h-2V4H3v8h4v2H1zM8 8h7v6H8z', togglePop);
  const stripButton = iconButton('Lyrics on the Windows taskbar', 'M1 2h14v12H1zM2.500 3.500v6h11v-6zM3 11v1.500h6V11z', () => setFlag('strip', !stripOn()));
  stripButton.dataset.flag = 'strip';
  stripButton.setAttribute('aria-pressed', String(stripOn()));
  barButtons.append(pageButton, popButton, stripButton);
  barButtons.style.cssText = 'display:inline-flex;align-items:center;flex:none';
  const styleButton = el('div', { id: 'rooms-topbar' },
    iconButton('Room Alone: style and font', 'M1 2h2v12H1zm4 0h2v12H5zm4 0h2v12H9zm4 0h2v12h-2z', togglePopup));

  function mount() {
    mountSide(); orderSide();
    const bar = document.querySelector('[data-testid="now-playing-bar"]');
    if (bar && !bar.contains(barButtons)) {
      const anchor = bar.querySelector('[data-testid="volume-bar"]') || bar.querySelector('[data-testid="control-button-queue"]');
      if (anchor) anchor.before(barButtons); else bar.append(barButtons);
    }
    // Beside the other extensions' top bar buttons; in the player bar if there is no such place.
    const near = [...document.querySelectorAll('.spicetify-topbar-button')].filter(n => n.isConnected).pop();
    const nav = document.querySelector('.main-globalNav-historyButtons, .main-topBar-historyButtons');
    if (near) { if (styleButton.previousElementSibling !== near) near.after(styleButton); }
    else if (nav) { if (!nav.contains(styleButton)) nav.append(styleButton); }
    else if (!styleButton.isConnected) barButtons.prepend(styleButton);
  }

  function onKey(e) {
    if (e.key === 'Escape') { if (tour) endTour(); else if (popup) togglePopup(); else closePlayer(); return; }
    const isRoom = e.code === 'KeyB', isFont = e.code === 'KeyF';
    if (!(isRoom || isFont) || !e.shiftKey || e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
    if (e.target.closest && e.target.closest('input:not([type=range]), textarea, [contenteditable="true"]')) return;
    const list = isRoom ? ROOMS : FONTS;
    const next = list[(list.findIndex(r => r[0] === (isRoom ? room : font)) + 1) % list.length];
    (isRoom ? setRoom : setFont)(next[0]);
    if (Spicetify.showNotification) Spicetify.showNotification((isRoom ? 'Style: ' : 'Font: ') + next[1]);
  }

  // ---------------------------------------------------------------- start --

  document.head.append(el('style', { id: 'rooms-style', textContent: CSS }));
  const corner = el('div', { id: 'rooms-corner' }, el('i'), el('i'), el('i'));
  document.body.prepend(backdrop, record);
  document.body.append(corner);
  /* The three buttons are 133 units wide at any zoom, and only Windows has them there. */
  const sizeCorner = () => corner.style.setProperty('--rooms-corner', /Windows/.test(navigator.userAgent) && !document.fullscreenElement ? (135 * innerWidth / outerWidth).toFixed(1) + 'px' : '0px');
  sizeCorner();
  addEventListener('resize', sizeCorner);

  if (localStorage.getItem(KEY) === null) { localStorage.setItem('rooms:tour', 'new'); if (localStorage.getItem('rooms:fall') === null) localStorage.setItem('rooms:fall', 'season'); }
  setRoom(localStorage.getItem(KEY) || 'surprise');
  const savedFont = localStorage.getItem(FONT_KEY) || 'surprise';
  setFont(savedFont);
  (async () => {
    if (document.readyState !== 'complete') await new Promise(done => addEventListener('load', done));
    for (const [id, label, family, names] of LOCAL_FONTS) {
      try {
        const [size, up, down] = FIT[family];
        const made = [family, (window.RoomsFonts && RoomsFonts[family]) || names.map(n => `local("${n}")`).join(','),
          { unicodeRange: LETTERS, sizeAdjust: size + '%', ascentOverride: up + '%', descentOverride: down + '%', lineGapOverride: '0%' }];
        document.fonts.add(await new FontFace(...made).load());
        ownFonts.push(made);
        FONTS.splice(1, 0, [id, label, family, 'Inter']);
      } catch (_) { /* not on this PC */ }
    }
    if (FONTS.some(f => f[0] === savedFont) && font !== savedFont) setFont(savedFont);
  })();

  Spicetify.Player.addEventListener('songchange', () => { surprise(); refresh(); showSong(); });
  Spicetify.Player.addEventListener('onplaypause', () => { touch(); showPlaying(); });
  document.addEventListener('keydown', onKey);
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && player && player.full) closePlayer(); checkOthers(); });
  document.addEventListener('click', e => { if (popup && !tour && !popup.contains(e.target)) togglePopup(); });

  // ponytail: 1s poll for page changes and rebuilt layout; a body-wide observer would fire constantly.
  /* Spicetify's player calls throw until Spotify has finished starting, so each
     step stands alone: one that is not ready must not stop the others. */
  function refresh() {
    for (const step of [checkOthers, mount, findGrid, tagPanels, sampleCover, showPlaying, press, () => { if (popup || font !== 'default') loadFonts(); },
      () => { if (!tour && localStorage.getItem('rooms:tour') === 'new' && styleButton.isConnected && barButtons.isConnected) showTour(); }]) {
      try { step(); } catch (_) { /* tried again next second */ }
    }
  }
  setInterval(() => { rest(); if (!nap || mini) refresh(); tellStrip(); }, 1000);
  document.addEventListener('visibilitychange', rest);
  addEventListener('focus', touch);
  // Already on Home, its button changes nothing that History could tell openPage about.
  addEventListener('click', e => { if (player && player.page && e.target.closest && e.target.closest('[data-testid="home-button"]')) closePlayer(); }, true);
  for (const kind of ['pointermove', 'pointerdown', 'wheel', 'keydown']) addEventListener(kind, () => { here = Date.now(); touch(); }, { passive: true, capture: true });
  addEventListener('resize', () => { if (tour) tour.place(); });
  refresh();
  rest();
})();
