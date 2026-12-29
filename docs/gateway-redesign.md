# Gateway commute preview

## Implementation plan and review

1. Keep React Router, account and messaging routes, the Marketplace feed and photo workflow, and existing Supabase owner policies. Move primary navigation to guided planning.
2. Share one plan between the assistant, wizard, sample transit estimates, synthetic route matching, private interests, and station requests. Keep MapLibre and the current road detour preview.
3. Test public flows, API privacy and build output before feature preview. Use a dedicated test account for authenticated checks.

## Scope

The workforce CSV contains synthetic records. The transit model finds the closest schedule within a ZIP and may fall back to another destination. It cannot verify actual departures. Ranking favors complete modeled transit coverage, then a compatible modeled carpool, then a vanpool cluster. Station intent promotes last mile. The match score is a heuristic, not a probability. Return days refer to shift start days even overnight. Return time modifies carpool compatibility. The station planner separately asks for station arrival.

Existing private tables support a single interest and a station request per owner. The dashboard reads these through the existing authenticated helpers. Separate return settings remain in the current tab. There is no public member directory, ride inventory or ride conversation creation API. A future connection feature needs opt-in discovery, mutual consent, participant-only messaging and abuse controls. Do not expose owner rows to implement it. No migrations, new secrets, paid providers or external AI. The local interpreter accepts common explicit times, named days, weekday/weekend groups, destinations and Georgia cities. Confirm the chosen ZIP for cities with multiple ZIPs.

## Location provider

The search and resolve interface in src/lib/locations.js combines the existing county index with Georgia place names and rounded centers derived from zipcodes 8.0.0 (license in docs), selected neighborhoods and public landmarks, and the existing MARTA list. Station locality is the nearest indexed ZIP center, not a postal boundary check. County names cannot establish street-to-ZIP membership. Add a ZIP for best coverage. Census verifies the selected number, street and ZIP. ZIP fallback is less accurate than the Census zone. No production dependency on a public search demo.

Regional address points could improve house-number completion but require license, coverage and update checks for each source. A self-hosted Photon service adds indexing, memory and operational costs outside this Vercel deployment. A commercial adapter could improve coverage but requires explicit approval for cost, data handling and credentials.

Search and lookup use uncached POST bodies. No app analytics or logging of addresses was found. Census receives the selected address in its upstream query. Provider logs and hosting retention are outside app control. Disable body capture, upstream URL logging and session replay for location and assistant fields. Rounded zones are approximate, not anonymous. The optional map requests tiles near that zone. Existing route previews send approximate points to OSRM. Review service capacity and retention before production rollout.

## Verification

Use npm ci, npm run build, npm run lint and node --test tests/origin.test.mjs. For the browser smoke test install playwright-core with npm install --no-save --package-lock=false playwright-core and run node tests/browser.mjs with Chrome installed and no Supabase environment set. Local Vite and Vercel support the same three POST handlers.

Configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY (existing ANON_KEY fallback), optionally VITE_MAP_STYLE_URL. Verify login, sign-out, cross-account access denial, saved interests, station edit, message delivery, Marketplace upload and sold state with isolated test accounts before production. Live Census and map provider behavior require outbound network access.
