# Maintainer: check the automation key twice a day

- From 7 Dec every Maintainer run and the 7 Dec SEO weekly run failed at checkout with "could not read Username": the fine-grained AUTOMATION_PAT had expired (30-day keys made on about 7 Nov).
- The Maintainer now checks the key before anything else. If it is missing or refused, or has 7 days or less left, it keeps one issue open, "Action needed: renew the automation key (AUTOMATION_PAT)", with the steps to renew it (GitHub emails it). A broken key fails the run with that message instead of a git error; a key that is only running out is a warning. The issue closes itself once the key works.
