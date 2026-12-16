# Contributing

Issues and pull requests in German or English are welcome. Use synthetic fixtures only. Do not copy data or credentials from a running installation. Keep the existing domain and entity identifiers stable when possible.

Run the following from the repository root with Docker and Node.js 22 installed.

```sh
docker run --rm --network none --entrypoint python -v "$PWD:/project:ro" -w /project \
  ghcr.io/home-assistant/home-assistant:2026.9.1 -B -m unittest discover -s tests -v
npm install --no-save --ignore-scripts playwright@1.63.0
npx playwright install chromium
node tests/card.cjs
python3 tests/package_release.py
```

Set `SCREENSHOTS=1` for the card test to refresh the previews. The browser test blocks external requests. The backend tests mock the API and run without a network.

For releases, update the manifest, card URL version, changelog and release notes together. Wait for Tests and Validate to pass on main before pushing the matching version tag. The release workflow packages the allowlisted runtime files.
