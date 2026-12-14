# Effects

Code treatments that turn an image into something else. Read the Visuals pass first. Treatments are applied to images, not to text or layout.

## Duotone

Two-color treatment: shadows to one color, highlights to another. Common in editorial and brutalist design. The two colors should be far apart in hue but close in value, so the image reads as a shape, not as a color.

- Pick the two colors from the palette. Do not invent new ones.
- Apply with `mix-blend-mode: multiply` and `screen` on two stacked copies of the image, or with a CSS filter.
- The result should look like a print, not like a photo.

## Halftone

Dots that vary in size to create tone. Reads as print, not as photo. Good for retro and editorial.

- Use SVG filters or CSS `background` with a dot pattern.
- Dot size 2px to 4px. Spacing 4px to 8px.
- The dots should be visible but not distracting.

## Grain

Film grain adds texture and hides banding. Use on large gradients and on images that look too clean.

- SVG filter with `feTurbulence`, or a PNG overlay at 5% opacity.
- The grain should be barely visible. If you can see it, it is too much.
- Do not use grain on text or on small elements.

## Blur

Blur is for depth, not for hiding. Use it to push something back.

- `backdrop-filter: blur(8px)` on overlays.
- `filter: blur(4px)` on background images.
- The blur should be soft, not gaussian. Use a small radius.

## Vignette

Dark edges to focus the center. Use sparingly.

- Radial gradient from transparent center to dark edges.
- The vignette should be subtle. If you notice it, it is too strong.

---

Part of unslop by Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), CC BY 4.0. Keep this credit in copies and adaptations.
