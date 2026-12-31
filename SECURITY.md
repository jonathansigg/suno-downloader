# Security

## Report a problem

Please do not open a public issue, discussion or pull request for a security problem.

Use the private form instead: [Report a vulnerability](https://github.com/BloodApps/BloodSuno/security/advisories/new). Only you and the maintainer can see it.

Please include:

- the version or commit, and your system
- what an attacker can do, and what they need for it
- the steps or a small example that shows it

BloodSuno is run by one person in spare time, so there is no guaranteed response time. You will get an answer as soon as possible. Please give us time to publish a fix before you write about the problem. If you like, the advisory will name you.

## Supported versions

| Version | Supported |
|---|---|
| Current `main` | Yes |
| Latest release | Yes, once there is one |
| Older releases | No |

There is no release yet.

## What counts

These areas matter most:

- **File writes.** The tool writes files into a folder the caller names. A song title or handle that escapes into a path (`../`, absolute paths, separators) must not write outside the target folder.
- **Download size.** Audio is fetched with a cap on response bytes. A huge or endless response must stop at the cap, not fill the disk.
- **URL handling.** Only `https` song URLs are accepted. A redirect to another scheme or host must be bounded, not followed forever.
- **TLS.** The server talks to Suno and CloudFront over TLS. A backend that skips verification would be a finding.

## Out of scope

- Content of what is downloaded. BloodSuno only moves files.
- The MCP client itself.
- Suno changing its page. That is a bug, not a vulnerability.