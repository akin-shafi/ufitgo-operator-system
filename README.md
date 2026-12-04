# UfitGo Operator Portal

Partner web portal built with React, TypeScript and Vite.

## Local development

Run commands from this repository's directory.

```sh
npm ci
npm run dev
```

Obtain approved development configuration from the maintainers.
Do not overwrite existing local environment files.

## Validation

```sh
npm run test:onboarding
npm run build
```

Run relevant regression tests for changed features and verify affected flows
before release.

## Production build

```sh
npm run build
```

Configure hosting to build the app and publish the generated `dist` directory.
Build output should not be committed.

## Configuration and releases

- Never commit credentials, private keys, personal documents or local environment files.
- Browser-exposed configuration must not contain secrets.
- Use only approved test accounts and synthetic data during development.
- Coordinate backend compatibility, production configuration and releases with the maintainers.
