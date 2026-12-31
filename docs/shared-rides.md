# Gateway shared rides

## Test without accounts
Open Vanpool and choose Try with test members. The database runs in memory in this tab. Refresh clears it. Avery can drive, Jordan can ride, Casey lacks approval. Switch from Avery to Jordan to request membership, then back to approve. In Carpools, copy Avery's private invite into Jordan's form. Both confirm and rate. Trust shows simulated renewals. Never use real personal information in the simulation.

## Preview services
Use the approved Supabase project with the existing member_profiles table. Run the 20261230 Gateway migrations in filename order. Configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY for the preview branch only. Allow the specific preview origin for Auth redirects, rebuild and test password login with two independent browsers. Never put service credentials in Vite. Test creation, request, approval, discussion, withdrawal and closure. Operators confirm real seats and prices outside Gateway.

## Document review
Keep intake off on shared previews. Before collecting real scans, designate authorized reviewers, document consent, incident handling and retention deadlines, limit dashboard access and verify storage isolation with two test accounts and synthetic JPEGs. Check existing policies including other roles. Verify no authenticated user can read, overwrite or delete evidence. Use a dedicated controlled environment. Assign confirmed user UUIDs in gateway_private.trust_access using the reviewer and submitter flags. Use distinct accounts. Reviewers can access only other users' pending evidence. Run INSERT INTO gateway_private.intake VALUES(true) only when ready. The database controls intake. DELETE FROM gateway_private.intake stops new submissions.

Open Trust as an authorized reviewer to view scans and approve or reject them. For administrative audits use restricted access. Query the queue in the SQL editor.

```sql
select id, person, kind, path, submitted from gateway_private.docs
where state='pending' order by submitted;
```

Open the corresponding private gateway-evidence object in Storage. Confirm identity against the account, document type, authenticity, coverage and expiry with the issuer as appropriate. Reject unclear, expired or mismatched submissions. No automated identity or coverage check occurs. Use actual reviewer identity and verified date.

```sql
select gateway_private.review('<document UUID>', 'approved', date '2030-01-01', '<reviewer>');
-- Alternatively use 'rejected' for pending or 'revoked' for approved, with NULL for date.
```

Delete images promptly after review via Storage, including abandoned uploads after reconciliation. Review access logs, expired records and metadata retention separately. Do not delete storage metadata directly. Browser uploads are re-encoded as JPEG. File extensions and MIME types alone cannot validate untrusted content.

## Reminders
Enable pg_cron before migration 002 for daily alert history. If enabled later, schedule gateway_private.check_expiry() daily at 05:10 UTC. Check cron.job_run_details. Thresholds are 30, 7, 1, 0 and overdue in Atlanta. The site checks current dates independently when signed in and on focus. No email, SMS or push delivery. Test with synthetic dates and verify an expired driver cannot create another invite.

## Checks
Run npm run lint, npm run build, node tests/rides.mjs and node tests/hub.mjs. Browser tests use Chrome and playwright-core. The local SQL harness uses stub Supabase roles, auth and storage. Repeat the access tests against hosted Supabase before opening intake.

## Phone test
Open Trust & documents and choose Test scans & approvals. Casey can photograph fictional samples or submit a built-in sample for each kind. Switch to Avery, open each scan, use the 30-day shortcut and approve. Return to Casey. Advance the test clock through 23, 29, 30 and 31 days. To reset, refresh. This simulation does not upload images or change actual eligibility.
