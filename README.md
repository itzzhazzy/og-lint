# og-lint

Zero-dependency Node.js CLI and library for validating OpenGraph, Twitter/X, Discord, and Threads meta tags from local HTML files or live URLs.

## Features

- Zero runtime dependencies (Node.js >= 20)
- Audits `og:title`, `og:description`, `og:image`, `og:url`, `og:type`
- Checks Twitter/X card tags (`twitter:card`, `twitter:title`, `twitter:description`, `twitter:image`)
- Checks Discord/theme color (`theme-color`) and canonical URLs
- Supports both local `.html` files and remote `http(s)://` URLs
- JSON and human-readable CLI output with non-zero exit codes on errors

## Usage

```bash
npx og-lint https://example.com
npx og-lint ./dist/index.html --json
```

## Programmatic API

```js
import { auditHtml } from 'og-lint';

const report = auditHtml('<head><title>Demo</title></head>');
console.log(report.errors, report.warnings);
```

## License

MIT
