# gstack `/plan-design-review` — UX Friction & Mobile-First Audit

## Findings & Fixes Applied
1. **Signup Friction:** Originally required separate registration + login + manual API token paste before creating a page. **Fixed:** Landing page `#claim-form` registers the creator, stores the bearer token, creates `/@slug`, and redirects straight into `/studio?slug=...`.
2. **Language Barrier:** Added instant KZ/RU/EN selector on `/` and `/studio` plus localized Gemini AI bio generation.
3. **Mobile Thumb-Zone:** Centered narrow single-column card layout (`540px` max width) on `/@:slug` with large tap targets for links, `Pay <price> ₸`, and lead capture.
