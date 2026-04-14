# Contributing

Thank you for your interest in contributing to HTTP Client! This document provides guidelines and assistance for contributing.

## Code of Conduct

Be respectful and inclusive. Treat everyone with kindness and professionalism.

## Getting Started

### 1. Fork and clone the repository
```bash
git clone https://github.com/yourusername/http-client.git
cd http-client
```

### 2. Install dependencies
```bash
npm install
```

### 3. Create a feature branch
```bash
git checkout -b feature/your-feature-name
```

## Development Workflow

### Build
```bash
npm run build
```

### Watch mode (rebuilds on file changes)
```bash
npm run build:watch
```

### Run tests
```bash
npm test
```

### Run tests in watch mode
```bash
npm test --watch
```

### View Storybook
```bash
npm run storybook
```

### Lint code
```bash
npm run lint
```

## Making Changes

1. **Update code** in the `src/` directory
2. **Add tests** for your changes in `tests/`
3. **Update documentation** if needed
4. **Run tests** to ensure everything works
5. **Check linting** with `npm run lint`

## Commit Guidelines

Follow conventional commits format:

```
feat: add new feature
fix: fix a bug
docs: update documentation
test: add or update tests
refactor: refactor code
style: fix style issues
chore: update dependencies
```

Example:
```bash
git commit -m "feat: add request timeout configuration"
```

## Pull Request Process

1. Ensure all tests pass: `npm test`
2. Ensure code is built: `npm run build`
3. Update documentation if needed
4. Create a pull request with a clear description
5. Link related issues in the PR description
6. Wait for code review

## Code Style

- Use TypeScript for type safety
- Follow the existing code style
- Use 2-space indentation
- Add comments for complex logic
- Keep functions small and focused

## Testing

- Write tests for new features
- Ensure all tests pass before submitting PR
- Aim for good code coverage

## Documentation

- Update README.md for user-facing changes
- Add JSDoc comments to exported functions
- Update Storybook stories for documentation

## Reporting Bugs

Use GitHub Issues to report bugs. Include:

1. Description of the bug
2. Steps to reproduce
3. Expected behavior
4. Actual behavior
5. Environment (Node version, browser, etc.)

## Requesting Features

Use GitHub Issues to request features. Include:

1. Use case and motivation
2. Proposed solution
3. Alternative solutions you've considered

## Questions?

Feel free to:
- Open a GitHub Issue
- Ask in discussions
- Contact the maintainers

Thank you for contributing! 🎉
