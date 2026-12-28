# Security policy

## Supported versions

Security fixes go into the latest release. Older releases are not patched; please upgrade.

## Reporting a vulnerability

Please report vulnerabilities **privately** through GitHub: open the repository's **Security** tab and choose **Report a vulnerability**. Do not open a public issue or pull request for a vulnerability.

Include what you found, how to reproduce it, the version or commit, and the impact you expect. We aim to acknowledge a report within 3 working days and to share a plan within 10.

## What critwall touches

- It opens the page you name, once, in a browser profile that is thrown away afterwards. Your own cookies and logins are not used.
- Scripts on the page run and it loads as it does when you visit it. From the moment it has loaded, every request that is not a GET and every move to another page is blocked. New windows and dialogs are closed from the start.
- Text from a reviewed page is data. Characters that steer a terminal or turn text around are taken out. In a report it is escaped, and the report's policy runs no script but its own. A coding agent that reads a review should treat quotes from the page the same way.
- `--words` sends the findings, including short quotes from the page, to the endpoint you name. The default is an Ollama on your own computer. A key is read from `CRITWALL_KEY` and never written down.
- The website reviews pasted HTML inside the tab. Its content policy allows no connection to anywhere, and the page runs without scripts.

## Supply chain

Releases are built by GitHub Actions from tagged commits, with build provenance attestations (`gh attestation verify`). Actions are pinned to commit SHAs, dependencies are kept current by Dependabot, and the repository is scanned by CodeQL and OpenSSF Scorecard.
