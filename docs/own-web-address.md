# Brahmastra on its own web address (security check point 2, not done yet)

Brahmastra, Sasha's Third Eye and Drishti share `purview-healthcare.github.io`, so the browser treats them as one site: a fault in one can
read what another keeps in the browser. Since page 2.319.0 the Microsoft sign-in is no longer kept there; the address is still shared.

## What must change, in this order
1. **Owner:** choose the address, for example `brahmastra.<company domain>`.
2. **Drishti (before the move):** Brahmastra signs people in to Drishti by leaving `drishti:token:v1` in the shared storage
   (`drishtiSignIn` in app/app.jsx). On another address that no longer reaches it. Drishti must take the token by `postMessage`, from
   Brahmastra's address only, and Brahmastra must send it that way (SlaPage also reads the token back to renew it).
3. **Third Eye (before the move):** check its Brahmastra messages and its Microsoft sign-in inside a frame from another address.
4. **Idle sign-out:** `watchFrames` listens inside the two frames, which the browser forbids across addresses. The apps must send an
   "active" message, or people working only inside them are signed out after 30 minutes.
5. **IT, DNS:** a CNAME record from the address to `purview-healthcare.github.io`.
6. **IT, Microsoft Entra:** add `https://<address>/` as a single-page application redirect on the Brahmastra app registration. Keep the old one.
7. **GitHub:** verify the domain for the organization, then the repository's Settings > Pages > Custom domain, then Enforce HTTPS.
8. **Same release:** `MS_REDIRECT_URI` in index.html and `APP_URL` in wrangler.toml (mail links, and the only address the server takes calls
   from). Until both match the address people use, nobody can work, so do it outside working hours. Way back: put the old values back.
