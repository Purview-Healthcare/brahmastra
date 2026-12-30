# Security steps for IT (Microsoft, GitHub, Cloudflare)

These settings are outside the code. Do them outside working hours, one at a time, and check Brahmastra after each. IT copy with the owner: the "Brahmastra security steps for IT" doc.

1. **Mail only from one mailbox (point 11).** Exchange Online, RBAC for Applications: `New-ServicePrincipal`, `New-ManagementScope` (one mailbox),
   `New-ManagementRoleAssignment -Role "Application Mail.Send" -CustomResourceScope`, `Test-ServicePrincipalAuthorization`; then remove the app's
   tenant-wide Mail.Send grant in Entra (the two add up, so the limit works only once it is gone). Up to 2 hours to take effect.
   https://learn.microsoft.com/en-us/exchange/permissions-exo/application-rbac
2. **Files only from the one OneDrive (point 1).** Entra: add the application permission Sites.Selected, grant admin consent, give the app `write` on the
   one site that holds the clients' folders (`POST /sites/{siteId}/permissions`), test, then remove Files.ReadWrite.All. Microsoft's page does not
   cover a personal OneDrive: test with a second app registration first.
   https://learn.microsoft.com/en-us/graph/permissions-selected-overview
3. **GitHub (point 10).** Protect `main` (pull request and the "checks" run needed), two-step sign-in for the organization; private repository only on
   a plan whose GitHub Pages works from one.
4. **The first team lead account (point 15).** Its first password was once in the public code: set a new one if it was never changed.
5. **Own web address (point 2):** docs/own-web-address.md.
