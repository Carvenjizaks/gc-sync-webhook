# FF webhook rehearsal

Preview-only branch. The receiver has no CRM transport, API key, email integration or fallback to live services. Do not merge into production.

POST an individual registration with its email, exact tagId and optional matching tag, firstName and lastName. Only the three 7b2834d fixtures are allowed. Use the saved FF workspace revision in x-ff-revision, x-ff-review set to workspace, and a same-origin JSON request from the protected admin preview. The same handler runs at /api/ff-review/sync there. The separate /api/sync wrapper stays disabled without the isolated environment.

A first acceptance returns 201. Subsequent identical deliveries return 200 duplicate. No automatic retries after ambiguous responses. Stale or withdrawn permissions return 409. The database verifies the saved permission and takes a shared lock on the current revision. Each ID belongs to exactly one allowed address, so the primary key safely enforces one test receipt per pair. Never generalize that key to a real audience.

Run node --test test/receiver.test.js with Node 24. The SQL migration is reserved for foundation-admin-isolated-test only.
