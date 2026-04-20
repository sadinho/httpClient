# Publishing Guide

This document explains how to publish the HTTP Client package to npm.

## Prerequisites

1. An npm account at https://www.npmjs.com
2. Access to the npm organization or package namespace
3. Node.js and npm installed locally

## Local Setup

### 1. Create an npm account (if needed)
```bash
npm adduser
# or
npm login
```

### 2. Verify you're logged in
```bash
npm whoami
```

### 3. Update package.json
Before publishing, update the package name, version, and metadata in `package.json`:

```json
{
  "name": "httprest-client",
  "version": "1.0.0",
  "description": "A lightweight, feature-rich HTTP client with interceptors, retry logic, and timeout handling",
  "author": "Sadinho",
  "repository": {
    "type": "git",
    "url": "git+https://github.com/sadinho/httpClient.git"
  }
}
```

## Publishing Steps

### 1. Build the package
```bash
npm run build
```

### 2. Run tests
```bash
npm test
```

### 3. Update version
Use semantic versioning (MAJOR.MINOR.PATCH):

```bash
npm version patch   # 1.0.0 -> 1.0.1 (bug fixes)
npm version minor   # 1.0.0 -> 1.1.0 (new features)
npm version major   # 1.0.0 -> 2.0.0 (breaking changes)
```

### 4. Publish to npm
```bash
npm publish
```

For scoped packages, you may need to specify access:
```bash
npm publish --access public
```

### 5. Verify publication
Check your package on https://www.npmjs.com/package/httprest-client

## GitHub Actions (Automatic Publishing)

The repository includes a GitHub Actions workflow (`.github/workflows/test-build.yml`) that automatically publishes to npm when you push to the main branch.

### Setup GitHub Actions Publishing

1. Create an npm token:
   - Go to https://www.npmjs.com/settings/~profile/tokens
   - Create a "Publish" token
   - Copy the token

2. Add the token as a GitHub secret:
   - Go to your repository settings
   - Click "Secrets and variables" > "Actions"
   - Create a new secret named `NPM_TOKEN`
   - Paste your npm token

## Usage in Other Projects

Once published, users can install your package:

```bash
npm install httprest-client
```

### Example usage:
```typescript
import { HttpClient } from 'httprest-client';

const client = new HttpClient({
  baseURL: 'https://api.example.com'
});

const response = await client.get('/data');
```

## Troubleshooting

### 403 Forbidden error
- Verify you're logged in: `npm whoami`
- Check that you have publish permissions
- For scoped packages, ensure `"access": "public"` in package.json

### Package already exists
- Update the version number: `npm version patch`
- Publish again

### Name not available
- Choose a different package name
- Use a unique name that is available on npm

## Best Practices

1. **Always build before publishing**: `npm run build`
2. **Run tests**: `npm test`
3. **Use meaningful version numbers**: Follow semantic versioning
4. **Update CHANGELOG**: Document what changed in each version
5. **Tag releases in Git**: `git tag v1.0.0`
6. **Write a changelog**: Help users understand updates

## Additional Resources

- [npm Publishing Guide](https://docs.npmjs.com/cli/v8/commands/npm-publish)
- [Semantic Versioning](https://semver.org/)
- [GitHub Actions Documentation](https://docs.github.com/en/actions)
