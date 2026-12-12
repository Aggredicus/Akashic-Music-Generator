# Akashic Music Generator — official hosted edition ($10 once)

**Draft implementation, not a live store.** The existing GPLv3 app, source and public demo are unchanged. A paid hosted service may require authentication, but the GPL edition may be copied and redistributed under its license. Do not claim the existing app is exclusive, make additional restrictions on the GPL code, or promise new premium features until they exist. This first release only offers official hosting and project support; consider genuine hosted value before promoting it.

## Gumroad setup (seller)
1. Create a digital product named **Akashic Music Generator — Official Hosted Studio** at https://gumroad.com/products. Set a fixed $10 USD one-time price, not a membership. Keep it unpublished until the service is tested. On the content page insert the License key block; do not enable multi-seat licensing.
2. Copy the product ID displayed in that block and the checkout URL. See https://gumroad.com/help/article/76-license-keys.
3. Product receipt/content text should explain that buyers activate with their purchase email and unique key at the final hosted URL. Include the GPL source link, access/support terms, refund policy and privacy policy. Do not promise perpetual hosting or lifetime updates unless you intend to honor them. Publish seller contact information.
4. Create a verified sender in Resend, generate a narrowly scoped sending API key, and verify production email delivery. Do not commit credentials.

## Deployment (operator)
Run from this directory, after installing and authenticating Wrangler:
- npx wrangler d1 create akashic-licenses
- npx wrangler r2 bucket create akashic-hosted-private
- Copy the actual database ID into wrangler.toml; configure product ID, checkout URL and verified EMAIL_FROM. Keep LAUNCH_ENABLED=false initially.
- npx wrangler d1 execute akashic-licenses --remote --file=schema.sql
- npx wrangler secret put RESEND_API_KEY
- Generate a random 32-byte or longer secret (e.g. openssl rand -base64 48); set using npx wrangler secret put LICENSE_SECRET. Rotation invalidates previously encrypted licenses; plan recovery via new sign-ins.
- Keep the R2 bucket private (no public dev URL or public custom domain). From this directory upload the built app and the Reference Lab assets (all must come from the same reviewed release):
  - npx wrangler r2 object put akashic-hosted-private/index.html --file=../index.html --remote
  - npx wrangler r2 object put akashic-hosted-private/reference-lab.html --file=../reference-lab.html --remote
  - npx wrangler r2 object put akashic-hosted-private/reference-lab.mjs --file=../reference-lab.mjs --remote
  - npx wrangler r2 object put akashic-hosted-private/src/studio-deck.js --file=../src/studio-deck.js --remote
- npx wrangler deploy; set up the intended hostname, HTTPS, request limiting at the edge and a finalized privacy page. Do not set LAUNCH_ENABLED=true until tested on a staging product/hostname. Publish only after end-to-end verification.

The single-file studio is served through /studio after server-side validation. A buyer's email must match Gumroad's purchase record and receive the random one-time code. Code consumption is atomic; two most recent sessions per purchase survive. Cookie tokens are random, stored hashed, and expire after 30 days. License keys are encrypted at rest with AES-GCM and checked on every launch, with refund/dispute rejection and no Gumroad usage-counter increments. A network failure fails closed without revoking a legitimate purchase. Email sign-in is the account identity; there is no password, separate account registration or hardware fingerprint. Users replace an old session by signing in again. D1 request limits and hourly expiry cleanup are included; edge abuse protection is still required. No music or microphone recordings are uploaded by this service.

Limitations: two sessions is not a hardware binding; deliberate cookie or email sharing is not impossible. Revocation takes effect on the next launch, not on a studio already open or downloaded. Anyone can lawfully obtain/copy the GPL app from the public project. A protected R2 bucket protects the official hosted route, not the music engine from copying. No separate premium content, persistent cloud projects, passkeys, billing webhooks, live device dashboard or paid-only engine is implemented. The current privacy page is an explicit pre-launch placeholder. This is not a security audit.

## Verification
Run node --test worker.test.mjs. Before accepting money, run a real test purchase on a staging product: matching buyer receives email; wrong email/key fails; replay fails; two simultaneous redemptions of one code yield at most one session; third browser evicts oldest; sign-out invalidates cookie; expired sessions rejected; refund and chargeback/dispute deny next launch; Gumroad outage denies launch without revocation; R2 private URL inaccessible; CSP, microphone, audio, export and mobile performance work in hosted app. Verify D1 transaction behavior and rate limits under concurrency. Test real email delivery, refunds and data retention. The automated fixtures do not exercise live D1, Resend, R2 or Gumroad.

## Buyer instructions draft
Pay once, then open the official hosted studio and select Already purchased. Enter the email and license key on your Gumroad receipt, copy the one-time sign-in code sent to your purchase email, and launch the studio. Use up to two active browser sessions; sign in on a new browser to replace the oldest. The free GPL edition remains available at https://aggredicus.github.io/Akashic-Music-Generator/.
