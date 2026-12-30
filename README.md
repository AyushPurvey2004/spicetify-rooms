# Opaline

By Mr.@10ne

A theme changer for Spotify on desktop, built for [Spicetify](https://spicetify.app).
Pick one of 19 moving styles, or let every song surprise you. The whole app takes its
colours from the album that is playing: the background moves, and the page, sidebars and
player float on it as glass.

![The window, rendered with sample content](preview.png)

![The full-screen player, rendered with sample content](fullscreen.png)

Fluted glass · Liquid glass · Frosted · Caustics · Watered silk · Aurora mesh ·
Velvet · Film grain · Ink in water · Dark tones · Light tones ·
Vinyl · Ripples · Starlight · Winter · Smoke · Light rays · Bokeh · Dunes

## Install

Open **Marketplace** in Spotify, go to **Extensions**, sort by **Last updated**, find **Opaline** and press install.
(The search box only looks through the cards that are already loaded.)

Or by hand: put `opaline.js` in `%appdata%\spicetify\Extensions`, then run

```
spicetify config extensions opaline.js
spicetify apply
```

## Use

A new install starts on **Surprise me**: another style, font and lyrics effect with every song. A short walkthrough shows what each button does; see it again under Settings, Extras.

- **Settings:** the bars button in the top bar: 19 styles, 38 fonts, seven lyric effects, three palettes (Classic blend, True album, Premium) in three strengths, speed, visibility,
  glass or metal buttons, five fluted glass patterns, a snow, romantic, autumn, rain, ocean, summer night or Christmas mood that follows the song's pace and can lay a soft filter over the album's colours, a glowing Now Playing sidebar, and whether the colours keep changing.
- **Full-screen player:** the coloured **Opaline** button in the player bar. Album art, never video, with
  lyrics that light up word by word, with a sparkle. The mouse leaves the same effect behind it. The album can sit left or right, and snow, petals and leaves settle on it, on the progress bar and on the names until you sweep them off or the song ends; rain stands on the cover in clear drops that join and slowly slide. Pausing slows everything to a tenth. Lyrics in Hindi, Punjabi, Haryanvi, Tamil and other scripts are shown in English letters (Hinglish), with a switch back to the original. The speech bubble on the album puts the lyrics away. The same lyrics, with the same font and effect, also take the place of Spotify's (or Spicy Lyrics') in the Now Playing sidebar; Settings, Extras turns that off. The Lyrics button shows the same lyrics in the normal window. Shuffle, repeat, volume, next songs, settings and Close lie on the album art and show while the mouse moves; scroll there for volume. Click a line to jump to it; Close or Esc leaves.
- **Shift + B** next style, **Shift + F** next font. Choose **Off** and **Spotify** for the normal look.

## Outside services

Fonts come from Google Fonts. Indian scripts are turned into Hinglish on your computer; for other scripts (Korean, Japanese, Chinese, Arabic, Cyrillic, less common Urdu words) the lyric lines are sent to Google Translate for their spelling. Lyrics come from Spotify; when it has none, the song's title,
artist, album and length are sent to [LRCLIB](https://lrclib.net) to look them up.
