# Spectrum — Color Vision Tester & Calibrator

A premium, fully browser-based tool that tests your color vision using procedurally generated Ishihara-style plates and guides you step-by-step through calibrating your monitor settings to improve color perception.

![App Screenshot](https://raw.githubusercontent.com/YOUR_USERNAME/spectrum-color-vision/main/preview.png)

---

## Features

- **Monitor Pre-Setup** — 3-step brightness & contrast calibration before the colour test begins (Black Level, White Clip, and Mid-Range tests)
- **35-Plate Color Vision Test** — Procedurally generated Ishihara-style plates using HTML5 Canvas with instant rendering (no external images or APIs)
- **Sophisticated Diagnosis** — Detects Protanopia (red), Deuteranopia (green), and Tritanopia (blue-yellow) deficiencies with severity scoring
- **Severity Breakdown Table** — Per-channel missed count and severity rating (Normal → Mild → Moderate → Severe)
- **Guided Hardware Calibration** — Step-by-step monitor OSD instructions tailored to your diagnosis
- **35+ Calibration Palettes** — Sequential verification across all colour categories
- **∞ Infinite Calibration Mode** — Endless procedurally generated plates for extended practice
- **Skip Plate Button** — 3 skips available for plates you genuinely cannot distinguish
- **Animated SVG Progress Ring** — Glowing ring around the plate canvas that fills as you progress
- **⬇ Download Report** — Export a detailed plain-text report of your results
- **Keyboard Shortcuts** — Digit keys auto-focus the input; `S` skips a plate
- **Fully Responsive** — Works on desktop and mobile with a collapsible calibration steps accordion
- **Zero dependencies** — Pure HTML, CSS, and vanilla JavaScript

---

## How to Use

1. Open `index.html` in any modern browser — **no install required**
2. Complete the 3-step monitor setup (brightness & contrast calibration)
3. Work through 35 Ishihara-style test plates
4. Read your diagnosis with a per-channel severity breakdown
5. Follow the hardware calibration guide to adjust your monitor
6. Download your report when done

---

## Running Locally with a Dev Server

```bash
npx serve .
```

Then open `http://localhost:3000` in your browser.

---

## Project Structure

```
spectrum-color-vision/
├── index.html   # App shell and all screen sections
├── style.css    # Full design system (dark-mode, glassmorphism, SVG ring)
└── app.js       # Plate generation engine, diagnosis logic, all app state
```

---

## How the Plates Work

Each plate is generated at runtime using an HTML5 Canvas algorithm:

1. A hidden number is rendered in white on a black offscreen canvas (text mask)
2. A hexagonal jittered grid of dots is laid over the visible canvas
3. Each dot samples the text mask — dots landing on the number get the **foreground** colour, others get the **background** colour
4. A luminance shift (±40% for colour plates, ±5% for grayscale setup plates) is applied per dot to prevent using brightness as a shortcut
5. The pattern is clipped to a perfect circle

No static images, no AI generation, no external APIs — every pattern is unique.

---

## Color Blindness Types Detected

| Type | Channel | Population |
|---|---|---|
| Deuteranomaly / Deuteranopia | Green | ~6% of males |
| Protanomaly / Protanopia | Red | ~2% of males |
| Tritanomaly / Tritanopia | Blue-Yellow | ~0.01% |

---

## License

MIT — free to use, modify, and distribute.
