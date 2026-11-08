# Photo and signature cleanup

- **Signatures and thumb impressions** photographed on paper become dark ink on white paper, cropped close and padded (never cut) to the field's shape. Shadows, yellow paper, the table and the paper's edges are removed; thin pen lines are thickened before a big shrink so they stay readable at 140 x 60. No models: plain image maths (`src/lib/cleanup.js`).
- **Passport-style photos** (the field fixes the shape, e.g. 200 x 230, or says how much the face should fill) are centred on the face, using the share the page states ("face should cover 75%") or about 62%. A centre crop that already frames the face well is left alone.
- **White background** when the page asks for one ("plain white background", "light background"): the person is cut out and put on white. Skipped when the background is already white.
- Face finding and background use Google's MediaPipe (Apache 2.0): the wasm runtime and two small models (BlazeFace short range, Selfie Segmenter, about 0.5 MB together) ship inside the extension. Everything runs on the device; no image leaves the computer.
- The card says what was cleaned ("Cleaned: white paper, dark ink, cropped", "White background, as the page asks", "Centred on the face"). Settings → "Clean up photos and signatures" (on by default) turns it all off; Undo always gives the original back.
- Portal look-alikes: 15 checks (new: photographed blue-pen signature; photo with a background and face rule, which runs when `tests/fixtures/face-photo.jpg` exists).
