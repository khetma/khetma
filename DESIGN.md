---
name: Khatma
description: Thirty windows that light up as a family reads the Quran for someone they have lost.
colors:
  night: "#070d0a"
  night-card: "#0c1511"
  parchment-text: "#f4eedf"
  night-muted: "#aeb5aa"
  lamp-gold: "#d8bc82"
  day: "#eef4f0"
  day-card: "#f9fcfa"
  day-text: "#1b2821"
  day-muted: "#59635b"
  day-gold: "#7c5c1c"
  mosque-green: "#1f4a38"
  on-green: "#f3f8f5"
  lamp: "#f3dda8"
  lamp-fill: "#f0ddb0"
  on-lamp: "#0b1410"
  ink: "#14201a"
typography:
  display:
    fontFamily: "Amiri, Noto Naskh Arabic, serif"
    fontSize: "clamp(38px, 5vw, 72px)"
    fontWeight: 400
    lineHeight: 1.4
  headline:
    fontFamily: "Amiri, Noto Naskh Arabic, serif"
    fontSize: "clamp(34px, 3.5vw, 50px)"
    fontWeight: 400
    lineHeight: 1.5
  body:
    fontFamily: "IBM Plex Sans Arabic, Tahoma, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.8
  label:
    fontFamily: "IBM Plex Sans Arabic, Tahoma, sans-serif"
    fontSize: "15px"
    fontWeight: 400
  quran:
    fontFamily: "Amiri Quran, Amiri, serif"
    fontSize: "23px"
    lineHeight: 2.2
rounded:
  tile: "2px"
  entry-button: "15px"
  panel: "24px"
  pill: "9999px"
components:
  button-primary-dark:
    backgroundColor: "{colors.lamp-fill}"
    textColor: "{colors.on-lamp}"
    rounded: "{rounded.pill}"
    height: "56px"
  button-primary-light:
    backgroundColor: "{colors.mosque-green}"
    textColor: "{colors.on-green}"
    rounded: "{rounded.pill}"
    height: "56px"
  name-entry:
    backgroundColor: "{colors.mosque-green}"
    textColor: "{colors.on-green}"
    rounded: "{rounded.panel}"
---

# Design System: Khatma

`app/globals.css` is the source of truth for every colour. This file explains how to use them.

## Overview

**Creative North Star: "Thirty windows"**

Each part of the Quran is an arched window. It is dark while open and lit when read, so a finished khatma is a row of lights. Around that one idea the app stays quiet: plain backgrounds, one green, one gold, and large Arabic lettering.

**Key Characteristics:**
- Calm and legible first, for people in mourning and of any age.
- Arabic leads. English mirrors it.
- Light means done. It is never only decoration.

## Colors

Two themes, following the device until the visitor chooses. Use the named tokens, never a hex value in a component.

### Primary
- **Mosque Green** (#1f4a38): the name box and green panels in both themes, and buttons and lit windows in the light theme.
- **Lamp** (#f3dda8, fill #f0ddb0): light on green panels, and buttons and lit windows in the dark theme.

### Neutral
- **Night** (#070d0a) and **Day** (#eef4f0): page backgrounds. Day is a pale tint of the green.
- **Gold text** (#d8bc82 dark, #7c5c1c light): links, small headings, focus rings.
- **Ink** (#14201a) on `--paper`: the Quran page, in both themes.

### Named Rules
**The Own Colours Rule.** New screens use these tokens. No new accent colours, and no cream page background or cream panels in the light theme.

## Typography

**Display Font:** Amiri. **Body Font:** IBM Plex Sans Arabic. **Quran:** Amiri Quran only. **Logo:** Reem Kufi, for the word ختمة only.

Names, headings and prayers are in Amiri. Controls, labels and explanations are in Plex. English sizes run smaller than Arabic because Amiri's Latin letters look larger.

### Named Rules
**The One Sentence Rule.** The gold words above a name ("ختمة عن روح") belong to the same heading, in the same typeface. Don't add small labels above other headings.

**The Fourteen Pixel Rule.** No text below 14px, except names on the example board on phones narrower than 390px.

## Layout

- The start page is boxed at 1200px. App pages use the `shell` margin, up to 1560px.
- Phones get a single column up to 430px. Wide screens get their own arrangement, not a stretched phone.
- Use logical properties (`start`, `end`) so both directions work.

## Elevation & Depth

No shadows. Depth comes from the arcade picture behind the top of a page, fading into the background, and from slightly lighter cards.

## Shapes

The pointed arch is the signature: windows, lit rows, and the arch card on phones. Buttons are pills, panels have 24px corners, board tiles stay square.

## Components

- **Buttons:** filled, outline, text and danger, in `components/ui/button.tsx`. Hover dims, busy dims further.
- **Fields:** a dotted gold underline with the label above. Errors sit below and are linked to the field.
- **Sheet:** slides up from the bottom, closes on Escape or a tap outside, and holds the page behind it still.
- **Small links:** add the `tap` utility for a finger-sized touch area.
- **Quran page:** paper with a double gold frame. The text is always Arabic and right to left.

## Do's and Don'ts

### Do:
- **Do** check every screen in both themes, both languages, and on a phone.
- **Do** keep motion rare and tied to meaning, and respect reduced motion.
- **Do** draw icons as SVG.

### Don't:
- **Don't** hide the link paste box behind a click on the start page.
- **Don't** decorate or restyle the Quran text itself.
- **Don't** show pictures of the deceased for now.
