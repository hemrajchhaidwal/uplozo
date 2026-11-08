# Real portal limits

- New test page `tests/test-site/portals.html` with the upload limits real Indian portals publish (civil services, medical entrance, railway, banking, staff selection, passport), and `npm run e2e:portals` (11 checks, run in CI and before every release).
- Fields that share a box with other upload fields (one fieldset with "Left thumb impression" and "Hand-written declaration") now read their own help text. Before, Uplozo found no limits there and left the file alone. A neighbour field's limits, headings and scripts are never read.
- Pixel ranges: "minimum 350 x 350 and maximum 1000 x 1000 pixels" (also "between … and …", "… to …") is one rule, and a field that asks for a **square** photo gets a square crop (a little above centre, to keep the face in).
- Publish never cancels the store's very first review; a newer version waits until Uplozo is approved.
