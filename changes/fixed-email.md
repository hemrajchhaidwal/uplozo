# One email when a reported problem is fixed

- If someone writes a report ("Not right?" or "Report a problem") and leaves their email, the API now sends them ONE email once their problem is fixed in a published version: "It is fixed in Uplozo 0.6.x. Chrome updates by itself; pick your file again; reply if it still goes wrong." In their language (English or Hindi), without repeating what they wrote.
- Not for "idea" reports (those get a personal reply). When: the hourly job checks the report's GitHub issue. It sends only after the issue is closed as completed AND the newest published (not pre-release) version was built after that and is newer than the version they used. Closed as "not planned" or "duplicate": no email. Still open after 120 days: no email. Never more than one per report (the email service also gets an idempotency key).
- The GitHub issue gets a comment saying the person was told (never the address).
- Sent through Resend with the optional RESEND_API_KEY secret; without it nothing changes. From and reply-to: uplozo@globlly.com.
- The email box hint now says "We also write once when it's fixed"; the privacy page (English and Hindi) and the store data note say so too, and name Resend as a processor.
- Tests: unit tests for when to send and the email text; the API walk-through test checks no email while open, before a release, or for a pre-release, then exactly one after publishing.
