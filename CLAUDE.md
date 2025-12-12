# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Web Text Manager is a Chrome browser extension that enables users to save text snippets from web pages with intelligent organization and source navigation. The project follows a **local-first architecture** with optional cloud sync capabilities in later phases.

## Development Commands

### Build Commands
- `npm run build` - Development build with source maps
- `npm run build:prod` - Production build optimized for extension store
- `npm run dev` - Development mode with file watching

### Testing & Code Quality
- `npm test` - Run all Jest tests
- `npm run test:watch` - Run tests in watch mode
- `npm run lint` - Check code with ESLint
- `npm run lint:fix` - Auto-fix ESLint issues
- `npm run format` - Format code with Prettier

### Extension Development
- Load `dist/` folder as unpacked extension in Chrome for testing
- Requires manifest.json, webpack config, and TypeScript config to be set up first

## Architecture Overview

### Three-Tier Extension Architecture
1. **Content Scripts** (`src/content/`) - Injected into web pages for text capture and highlighting
2. **Background Service Worker** (`src/background/`) - Handles context menus, storage, and cross-tab communication
3. **Dashboard Interface** (`src/dashboard/` + `src/popup/`) - User interfaces for managing saved texts

### Key Data Flow
- Text selection → Content script captures with metadata → Background worker stores → Dashboard displays
- Source navigation → Dashboard triggers → Background opens tab → Content script highlights text

### Storage Strategy
- **Phase 1**: Chrome storage API (local-first, no external dependencies)
- **Phase 3+**: Hybrid local + cloud sync with conflict resolution
- **Data Models**: SavedTextItem, ContextGroup, AppSettings with sync metadata

### Core Components to Implement

#### StorageManager (`src/background/storage-manager.ts`)
Central data layer handling all CRUD operations with Chrome storage API. Manages text items, context groups, and user settings with proper error handling and quota management.

#### TextCaptureService (`src/content/content-script.ts`)
Handles text selection detection, context analysis, XPath generation for text location, and coordination with background worker for saving operations.

#### Dashboard Controller (`src/dashboard/dashboard.ts`)
Main UI controller managing text display, search/filtering, export/import functionality, and source navigation triggers.

### Development Phase Structure
Project follows a 6-phase development plan:
- **Phase 1A-F**: MVP local functionality (4 weeks)
- **Phase 2**: Smart organization and context detection
- **Phase 3**: Account system and cloud sync
- **Phase 4-5**: Sharing, collaboration, and polish

### TypeScript Configuration
- Target: ES2020 for modern browser compatibility
- Chrome extension types included via `@types/chrome`
- Webpack builds separate bundles for each extension component
- Source maps enabled for development debugging

### Testing Strategy
- Jest for unit testing with mocked Chrome APIs
- Focus on StorageManager, text processing utilities, and data models
- Integration testing for extension messaging between components

### Key Dependencies
- **uuid**: Unique identifier generation for saved texts
- **dompurify**: Text sanitization for security
- **fuse.js**: Fuzzy search functionality for dashboard
- **TypeScript + Webpack**: Build pipeline for extension bundling

### File Structure (When Implemented)
```
src/
├── background/service-worker.ts     # Main background script
├── background/storage-manager.ts    # Data layer abstraction
├── content/content-script.ts        # Text capture and highlighting
├── popup/popup.ts                   # Extension popup interface
├── dashboard/dashboard.ts           # Main management interface
└── utils/types.ts                   # Shared TypeScript interfaces
```

### Performance Requirements
- Text save operation: <200ms
- Dashboard load: <500ms  
- Search response: <100ms
- Memory usage: <50MB total
- Support 10,000+ saved texts efficiently

### Extension Manifest V3 Requirements
- Uses service worker instead of persistent background page
- Requires specific permissions: activeTab, contextMenus, storage, scripting
- Content scripts must be registered in manifest or injected via scripting API