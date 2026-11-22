# Site error next to another field no longer retries the wrong field

- Live test check 4 failed on v0.6.14 (issue #32): right after fixing the फ़ोटो field, the ID proof field's error box ("File size must be between 20 KB and 50 KB", class "error") was also caught by the फ़ोटो field's watcher, which is still listening for 6 seconds. Uplozo then re-fixed फ़ोटो "from the site's error", that card covered the ID proof card, and Undo put back the फ़ोटो original.
- The watcher now skips an error box that sits beside a different file field (the first parent holding any file field decides). Banners outside every field (a toast, the top of the form, alert()) still count.
- New e2e test on the errors page: photo field fixed, then ID proof rejected within seconds. The photo is handed over once, the card is about ID proof with "From the site's error", and Undo restores the ID proof original.
