-- "It's fixed" email: one per report that left an email, once the fix is in a published version.
ALTER TABLE feedback ADD COLUMN notify_state TEXT;      -- NULL: still waiting; 'sent'; 'skipped'
ALTER TABLE feedback ADD COLUMN notify_checked INTEGER;  -- last time the hourly job looked at it
ALTER TABLE feedback ADD COLUMN notified_version TEXT;   -- the version named in the email
