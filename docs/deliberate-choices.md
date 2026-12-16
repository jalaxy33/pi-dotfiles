# Deliberate choices

## defaultProjectTrust

- Where: `agent/settings.json`
- Value: `always`
- Why: Trust projects by default so project resources work without trust prompts.
  Command and path permissions are managed by the `pi-permission` extension, so
  the default project-trust gate is unnecessary.
- Note: Update or remove this entry if `defaultProjectTrust` changes or
  `pi-permission` is removed.
