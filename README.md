# Web Text Manager

A Chrome browser extension that enables users to save text snippets from web pages with intelligent organization and source navigation.

## Features

- **Smart Text Capture**: Save text snippets from any web page with preserved context
- **Intelligent Organization**: Automatic categorization and grouping of saved texts
- **Source Navigation**: Navigate back to the original source and highlight saved text
- **Local-First Architecture**: All data stored locally with optional cloud sync (future)
- **Powerful Search**: Fast fuzzy search across all saved texts
- **Export/Import**: Backup and restore your saved texts

## Installation

### For Development

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd web-text-manager
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Build the extension**
   ```bash
   npm run build
   ```

4. **Load in Chrome**
   - Open Chrome and navigate to `chrome://extensions/`
   - Enable "Developer mode" (toggle in top-right)
   - Click "Load unpacked"
   - Select the `dist/` folder from this project

### For Production Use

*Coming soon - will be available on Chrome Web Store*

## Development

### Available Commands

#### Build Commands
```bash
npm run build        # Development build with source maps
npm run build:prod   # Production build optimized for extension store
npm run dev          # Development mode with file watching
```

#### Testing & Code Quality
```bash
npm test            # Run all Jest tests
npm run test:watch  # Run tests in watch mode
npm run lint        # Check code with ESLint
npm run lint:fix    # Auto-fix ESLint issues
npm run format      # Format code with Prettier
```

### Project Structure

```
src/
├── background/          # Background service worker
│   ├── service-worker.ts
│   └── storage-manager.ts
├── content/            # Content scripts for text capture
│   └── content-script.ts
├── dashboard/          # Main management interface
│   └── dashboard.ts
├── popup/             # Extension popup interface
│   └── popup.ts
└── utils/             # Shared utilities and types
    └── types.ts
```

### Architecture

Web Text Manager follows a **three-tier Chrome extension architecture**:

1. **Content Scripts** - Injected into web pages for text capture and highlighting
2. **Background Service Worker** - Handles context menus, storage, and cross-tab communication
3. **Dashboard Interface** - User interfaces for managing saved texts

### Technology Stack

- **TypeScript** - Type-safe development
- **Webpack** - Module bundling
- **Jest** - Testing framework
- **Chrome Extension Manifest V3** - Latest extension API
- **Chrome Storage API** - Local-first data storage

### Key Dependencies

- `uuid` - Unique identifier generation
- `dompurify` - Text sanitization for security
- `fuse.js` - Fuzzy search functionality

## Performance Targets

- Text save operation: <200ms
- Dashboard load: <500ms
- Search response: <100ms
- Memory usage: <50MB total
- Support for 10,000+ saved texts

## Development Roadmap

### Phase 1: MVP (4 weeks)
- Local storage and basic text capture
- Dashboard interface
- Source navigation

### Phase 2: Smart Organization
- Context detection
- Auto-categorization
- Advanced search

### Phase 3: Cloud Sync
- Account system
- Cross-device synchronization
- Conflict resolution

### Phase 4-5: Collaboration & Polish
- Sharing capabilities
- Team features
- Performance optimization

## Contributing

Contributions are welcome! Please follow these guidelines:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Code Quality

- Run `npm run lint` before committing
- Ensure all tests pass with `npm test`
- Format code with `npm run format`
- Follow TypeScript best practices

## Testing

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch
```

Tests include:
- Unit tests for core functionality
- Mocked Chrome API tests
- Integration tests for component communication

## License

[License Type] - See LICENSE file for details

## Support

For issues, questions, or feature requests, please open an issue on GitHub.

---

Built with TypeScript and Chrome Extension Manifest V3
