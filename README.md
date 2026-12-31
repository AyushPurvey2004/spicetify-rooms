<p align="center"><img src="logo/room-alone.svg" alt="Room Alone" width="460"></p>

# Room Alone

By Mr.@10ne

A theme changer for Spotify on desktop, built for [Spicetify](https://spicetify.app).
Pick one of 19 moving styles, or let every song surprise you. The whole app takes its
colours from the album that is playing: the background moves, and the page, sidebars and
player float on it as glass.

![The window, rendered with sample content](window.png)

![The full-screen player, rendered with sample content](fullscreen.png)

Fluted glass · Liquid glass · Frosted · Caustics · Watered silk · Aurora mesh ·
Velvet · Film grain · Ink in water · Dark tones · Light tones ·
Vinyl · Ripples · Starlight · Winter · Smoke · Light rays · Bokeh · Dunes

## Install

Open **Marketplace** in Spotify, go to **Extensions**, sort by **Last updated**, find **Room Alone** and press install.
(The search box only looks through the cards that are already loaded.)

Or by hand: put `opaline.js` in `%appdata%\spicetify\Extensions`, then run

```
spicetify config extensions opaline.js
spicetify apply
```

## Use

A new install starts on **Surprise me**: another style, font and lyrics effect with every song, with a mood that follows the season (sun, rain, leaves, snow, Christmas, hearts in February). A walkthrough opens every window and points at every setting; see it again under Settings, Extras.

- **Settings:** the bars button in the top bar: 19 styles, 38 fonts, seven lyric effects, three ways to use the album's colours, in three strengths, speed, visibility,
  glass or metal buttons, five fluted glass patterns, a sunny, snow, romantic, autumn, rain, ocean, summer night or Christmas mood that follows the song's pace and can lay a soft filter over the album's colours, a glowing Now Playing sidebar, and whether the colours keep changing.
- **Full-screen player:** the coloured **Rooms** button in the player bar. Album art, never video, with
  lyrics that light up word by word, with a sparkle. The mouse leaves the same effect behind it. The album can sit left or right, and snow, petals and leaves settle on it, on the progress bar and on the names until you sweep them off or the song ends; rain stands on the cover in clear drops that join and slowly slide. Pausing slows everything to a tenth. Lyrics in Hindi, Punjabi, Haryanvi, Tamil and other scripts are shown in English letters (Hinglish), with a switch back to the original. The speech bubble on the album puts the lyrics away. The same lyrics, with the same font and effect, also take the place of Spotify's (or Spicy Lyrics') in the Now Playing sidebar; Settings, Extras turns that off. The Lyrics button shows the same lyrics in the normal window. Shuffle, repeat, volume, next songs, settings and Close lie on the album art and show while the mouse moves; scroll there for volume. Click a line to jump to it; Close or Esc leaves.
- **Pop-out player:** the small-window button beside Lyrics. The album with the song's name, and three lines of lyrics beside it, always on top, also while Spotify is minimised. Move the mouse over it for the buttons, on the album. Drag it anywhere; a larger window shows more lines, and without lyrics it shrinks to the album. The drop button makes it see-through (needs the taskbar program below).
- **Taskbar strip (Windows, optional):** the album, three lines of lyrics and the song's name on a pane of glass on the taskbar. Download `taskbar/strip.pyw`, start it with Python (nothing else to install), then press the taskbar button beside the pop-out button. Rest the mouse on it to skip or pause; Settings, Extras, *Place on the taskbar* moves it. It talks only to Spotify on your own computer.
- **Right bar:** two buttons on the lyrics there open them in the centre or in full screen. While they are in the centre, the right bar's copy is put away.
- **Light on the computer:** every animation stops while Spotify is minimised or hidden, and after two minutes with the music paused. On another monitor it keeps going. Settings, Motion has the switch.
- **Shift + B** next style, **Shift + F** next font. Choose **Off** and **Spotify** for the normal look.

## The album's colours

| Choice | What it does |
| --- | --- |
| Classic | One colour leads: the album's main colour in five soft shades. Calm. |
| True album | The picture's own five colours, unchanged. The most faithful. |
| Premium | A designer's set made from the album: a deep ink, one or two jewel colours and a satin light. The richest contrast. |

## Outside services

Fonts come from Google Fonts. Indian scripts are turned into Hinglish on your computer; for other scripts (Korean, Japanese, Chinese, Arabic, Cyrillic, less common Urdu words) the lyric lines are sent to Google Translate for their spelling. Lyrics come from Spotify; when it has none, the song's title,
artist, album and length are sent to [LRCLIB](https://lrclib.net) to look them up.
