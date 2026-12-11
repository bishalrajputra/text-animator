# Text Animator

Type text in Nepali (Unicode) or English, choose a look and an animation, watch it play live,
and render a **transparent ProRes 4444 MOV** to drop on V2 above the footage in Premiere Pro.

Made for the 7 Horse ads studio (vertical 9:16 ads, Nepali text, brand colours).

## Features

- **Text:** three lines: small top line, big main line, button/pill. Empty lines are hidden.
  Optional Nepali digits (1,299 → १,२९९).
- **8 looks:** Title Card, Glass Pill, Solid Card, 3D Bold Words, Neon Glow, Slanted Ribbon,
  Price / Offer Tag, Lower Third.
- **Animations:**
  - 10 in: Slam, Pop, Slide up, Slide from left, Slide from right, 3D Flip, 3D Swing, Drop + bounce,
    Zoom with blur, Word by word.
  - 6 out: Shrink + fade, Fade, Slide down, Slide left, Blur away, None.
  - A speed control.
  - Extras: 3D depth, glow, light sweep, gentle float, underline bar.
- **Colours:** brand colour sets, or pick your own.
- **Fonts and layout:** fonts from the studio library, size and position controls, centre or left alignment.
- **Safe zone:** key text zone guide for 9:16. Text that is too wide shrinks to fit automatically.
- **Sizes:** 9:16, 16:9, 1:1 and 4:5, at 24, 25, 30, 50 or 60 fps.
- **Saving:** renders are never overwritten (`_v2`, `_v3`...). "Edit again" reloads the settings of any render.
  Your looks are saved in `My Styles`.

## Run

Needs Node.js 20+, ffmpeg/ffprobe on PATH, and internet the first time
(HyperFrames 0.10.33 is fetched by `npx`).

```
Start Text Animator.bat        (or: node server.mjs --open)
```

Opens http://localhost:5179. Renders go to `Outputs\<date>\`.

Fonts are read from `E:\CLAUDE EDITING\Library\Fonts\Nepali` and `\English` (see `FONT_ROOT`
in `server.mjs` and the `FONTS` list in `engine.js`). The emoji font is Windows' own Segoe UI Emoji.

## Easy Video Editor (second app)

A simple Canva-style editor for everyday videos, built on the same text engine:
upload a video, add animated text, background music and sound effects, export an MP4.

- Upload any video, including phone videos (HEVC videos get a light preview copy automatically).
- Trim the start and end. Choose the shape (9:16, 16:9, 1:1, 4:5), fill or fit with blurred sides,
  and the original sound volume.
- 10 text presets using the Text Animator looks. Edit them on the right and drag them on the timeline.
- Music from the studio library, a `Free Music` folder or your own upload. Each track gets a licence hint,
  and the music ducks under voices automatically.
- Sound effects from the library, a `Free Sound Effects` folder or your own upload, placed on the timeline.
- Export: H.264 MP4 at the chosen size and fps, AAC audio loudness-normalised to -14 LUFS.

```
Start Easy Video Editor.bat    (or: node editor-server.mjs --open)  ->  http://localhost:5180
```

Music and SFX are read from `E:\CLAUDE EDITING\Library\Music` and `\SFX` (`LIB` in `editor-server.mjs`).

## Files

| File | What it does |
| --- | --- |
| `engine.js` | Builds the looks and animations as one HyperFrames page. Shared by the preview and the render. |
| `app.html` | The app (controls, live preview, render, saved looks) |
| `server.mjs` | Local server: serves the app and fonts, and renders MOV files with HyperFrames |
| `editor.html` | Easy Video Editor app (upload, text, music, sounds, timeline, export) |
| `editor-server.mjs` | Editor server: uploads, library, preview streaming, MP4 export with ffmpeg |
| `vendor/gsap.min.js` | GSAP 3.15 (GreenSock standard licence) |

Add a look: put a name in `STYLES` and its CSS in `styleCss()` in `engine.js`.
Add an animation: put a name in `ANIM_IN` and its tween in `fx`.
Restart the server after changing `engine.js`.
