# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- New features that will be released

### Changed
- Changes to existing functionality

### Deprecated
- Features that will be removed in upcoming versions

### Removed
- Features that have been removed

### Fixed
- Bug fixes

### Security
- Security updates and patches

## [1.0.0] - 2024-04-12

### Added
- Initial release of HTTP Client
- Core HttpClient class with request/response methods
- Request and response interceptors
- Automatic retry with exponential backoff
- Timeout support
- Query parameter serialization
- Error handling with typed errors
- File transfer utilities (download blob, extract filename, infer extension)
- Full TypeScript support
- Storybook documentation
- Comprehensive test suite
- Setup for npm publishing

### Features
- GET, POST, PUT, DELETE, PATCH methods
- Support for multiple response types (json, text, blob, arrayBuffer)
- Custom headers and request configuration
- Base URL support
- Query parameter handling
- Retry configuration with custom delays
- Timeout handling
- Network error handling
- Interceptor system for request/response modification

[Unreleased]: https://github.com/yourusername/http-client/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/yourusername/http-client/releases/tag/v1.0.0
