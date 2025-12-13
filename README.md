# Web Text Manager

A Chrome browser extension that enables users to save text snippets from web pages with intelligent organization and source navigation.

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
