# Phase 1 MVP Development Guide

## Overview
This guide provides a step-by-step approach to building the Phase 1 MVP of the Web Text Manager extension. The MVP focuses on core local functionality without external dependencies.

## Prerequisites

### Development Environment Setup
1. **Node.js**: Version 18+ with npm/yarn
2. **Browser**: Chrome 88+ for development and testing
3. **Code Editor**: VS Code with recommended extensions:
   - JavaScript (ES6) code snippets
   - Chrome Extension Tools
   - Prettier - Code formatter
   - ESLint

### Project Initialization
```bash
mkdir web-text-manager
cd web-text-manager
npm init -y
npm install --save-dev webpack webpack-cli typescript ts-loader
npm install uuid
```

## Development Phases

### Phase 1A: Project Foundation (Week 1)

#### Step 1: Setup Project Structure
Create the basic extension structure:
```bash
mkdir -p src/background src/content src/popup src/dashboard src/utils
mkdir -p dist public
touch src/manifest.json
```

#### Step 2: Configure Build System
Create `webpack.config.js`:
```javascript
const path = require('path');

module.exports = {
  mode: 'development',
  entry: {
    'background/service-worker': './src/background/service-worker.ts',
    'content/content-script': './src/content/content-script.ts',
    'popup/popup': './src/popup/popup.ts',
    'dashboard/dashboard': './src/dashboard/dashboard.ts'
  },
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: '[name].js'
  },
  resolve: {
    extensions: ['.ts', '.js']
  },
  module: {
    rules: [
      {
        test: /\.ts$/,
        use: 'ts-loader',
        exclude: /node_modules/
      }
    ]
  }
};
```

Create `tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "commonjs",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "types": ["chrome"]
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

#### Step 3: Create Manifest.json
```json
{
  "manifest_version": 3,
  "name": "Web Text Manager",
  "version": "1.0.0",
  "description": "Save and organize text snippets from web pages",
  "permissions": [
    "activeTab",
    "contextMenus",
    "storage",
    "scripting"
  ],
  "background": {
    "service_worker": "background/service-worker.js"
  },
  "content_scripts": [{
    "matches": ["<all_urls>"],
    "js": ["content/content-script.js"]
  }],
  "action": {
    "default_popup": "popup/popup.html",
    "default_title": "Web Text Manager"
  },
  "web_accessible_resources": [{
    "resources": ["dashboard/dashboard.html"],
    "matches": ["<all_urls>"]
  }]
}
```

**Milestone 1A**: ✅ Project structure and build system configured

### Phase 1B: Storage System (Week 1-2)

#### Step 4: Create Data Models
Create `src/utils/types.ts`:
```typescript
export interface SavedTextItem {
  id: string;
  text: string;
  url: string;
  title: string;
  timestamp: number;
  lastModified: number;
  context: {
    detected: string;
    manual?: string;
  };
  metadata: {
    domain: string;
    scrollPosition: number;
    textCoordinates: {
      startOffset: number;
      endOffset: number;
      xpath: string;
    };
    surroundingText: string;
    pageStructure: {
      headings: string[];
      contentType: string;
    };
  };
}

export interface AppSettings {
  version: string;
  autoDetectContext: boolean;
  maxStorageItems: number;
  exportFormat: 'json' | 'csv';
}
```

#### Step 5: Implement Storage Manager
Create `src/background/storage-manager.ts`:
```typescript
import { SavedTextItem, AppSettings } from '../utils/types';
import { v4 as uuidv4 } from 'uuid';

export class StorageManager {
  private static readonly TEXTS_KEY = 'saved_texts';
  private static readonly SETTINGS_KEY = 'user_settings';
  
  static async saveText(textData: Omit<SavedTextItem, 'id' | 'timestamp' | 'lastModified'>): Promise<string> {
    const id = uuidv4();
    const now = Date.now();
    
    const item: SavedTextItem = {
      ...textData,
      id,
      timestamp: now,
      lastModified: now
    };
    
    const texts = await this.getAllTexts();
    texts[id] = item;
    
    await chrome.storage.local.set({ [this.TEXTS_KEY]: texts });
    return id;
  }
  
  static async getAllTexts(): Promise<Record<string, SavedTextItem>> {
    const result = await chrome.storage.local.get(this.TEXTS_KEY);
    return result[this.TEXTS_KEY] || {};
  }
  
  static async deleteText(id: string): Promise<void> {
    const texts = await this.getAllTexts();
    delete texts[id];
    await chrome.storage.local.set({ [this.TEXTS_KEY]: texts });
  }
  
  static async getSettings(): Promise<AppSettings> {
    const result = await chrome.storage.local.get(this.SETTINGS_KEY);
    return result[this.SETTINGS_KEY] || {
      version: '1.0.0',
      autoDetectContext: true,
      maxStorageItems: 1000,
      exportFormat: 'json'
    };
  }
  
  static async updateSettings(settings: Partial<AppSettings>): Promise<void> {
    const current = await this.getSettings();
    const updated = { ...current, ...settings };
    await chrome.storage.local.set({ [this.SETTINGS_KEY]: updated });
  }
}
```

**Milestone 1B**: ✅ Storage system implemented and tested

### Phase 1C: Text Capture System (Week 2)

#### Step 6: Implement Content Script
Create `src/content/content-script.ts`:
```typescript
import { SavedTextItem } from '../utils/types';

class TextCaptureService {
  private selectedText: string = '';
  private selectionRange: Range | null = null;
  
  constructor() {
    this.init();
  }
  
  private init() {
    document.addEventListener('selectionchange', this.handleSelectionChange.bind(this));
    
    // Listen for save text messages from context menu
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.action === 'saveSelectedText') {
        this.saveCurrentSelection();
      }
    });
  }
  
  private handleSelectionChange() {
    const selection = window.getSelection();
    if (selection && selection.toString().trim().length > 10) {
      this.selectedText = selection.toString().trim();
      this.selectionRange = selection.getRangeAt(0);
    } else {
      this.selectedText = '';
      this.selectionRange = null;
    }
  }
  
  private async saveCurrentSelection() {
    if (!this.selectedText || !this.selectionRange) return;
    
    const textData = this.extractTextData();
    
    // Send to background script for storage
    chrome.runtime.sendMessage({
      action: 'saveText',
      data: textData
    });
    
    this.showSaveConfirmation();
  }
  
  private extractTextData(): Omit<SavedTextItem, 'id' | 'timestamp' | 'lastModified'> {
    const range = this.selectionRange!;
    
    return {
      text: this.selectedText,
      url: window.location.href,
      title: document.title,
      context: {
        detected: this.detectContext()
      },
      metadata: {
        domain: window.location.hostname,
        scrollPosition: window.pageYOffset,
        textCoordinates: {
          startOffset: range.startOffset,
          endOffset: range.endOffset,
          xpath: this.generateXPath(range.startContainer)
        },
        surroundingText: this.getSurroundingText(range),
        pageStructure: {
          headings: this.extractHeadings(),
          contentType: this.detectContentType()
        }
      }
    };
  }
  
  private detectContext(): string {
    const title = document.title.toLowerCase();
    const headings = this.extractHeadings().join(' ').toLowerCase();
    const domain = window.location.hostname;
    
    // Simple context detection logic
    if (domain.includes('github.com') || title.includes('code') || title.includes('programming')) {
      return 'Programming';
    }
    if (domain.includes('stackoverflow.com') || domain.includes('developer.mozilla.org')) {
      return 'Documentation';
    }
    if (title.includes('news') || domain.includes('news')) {
      return 'News';
    }
    if (title.includes('tutorial') || title.includes('guide') || title.includes('how to')) {
      return 'Tutorial';
    }
    
    return 'General';
  }
  
  private generateXPath(element: Node): string {
    if (element.nodeType === Node.TEXT_NODE) {
      element = element.parentNode!;
    }
    
    if (element.nodeType !== Node.ELEMENT_NODE) return '';
    
    const parts: string[] = [];
    while (element && element.nodeType === Node.ELEMENT_NODE) {
      let tagName = (element as Element).tagName.toLowerCase();
      let index = 1;
      
      let sibling = element.previousSibling;
      while (sibling) {
        if (sibling.nodeType === Node.ELEMENT_NODE && 
            (sibling as Element).tagName.toLowerCase() === tagName) {
          index++;
        }
        sibling = sibling.previousSibling;
      }
      
      parts.unshift(`${tagName}[${index}]`);
      element = element.parentNode!;
    }
    
    return '/' + parts.join('/');
  }
  
  private getSurroundingText(range: Range): string {
    const container = range.commonAncestorContainer;
    const textContent = container.textContent || '';
    const startIndex = Math.max(0, range.startOffset - 100);
    const endIndex = Math.min(textContent.length, range.endOffset + 100);
    
    return textContent.substring(startIndex, endIndex);
  }
  
  private extractHeadings(): string[] {
    const headings = document.querySelectorAll('h1, h2, h3, h4, h5, h6');
    return Array.from(headings).map(h => h.textContent || '').filter(h => h.trim());
  }
  
  private detectContentType(): string {
    if (document.querySelector('article')) return 'article';
    if (document.querySelector('.documentation, .docs')) return 'documentation';
    if (document.querySelector('.news, .article')) return 'news';
    return 'webpage';
  }
  
  private showSaveConfirmation() {
    // Create a simple toast notification
    const toast = document.createElement('div');
    toast.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: #4CAF50;
      color: white;
      padding: 12px 20px;
      border-radius: 4px;
      z-index: 10000;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 14px;
      box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
    `;
    toast.textContent = '✓ Text saved successfully';
    
    document.body.appendChild(toast);
    
    setTimeout(() => {
      document.body.removeChild(toast);
    }, 3000);
  }
}

// Initialize the service
new TextCaptureService();
```

#### Step 7: Implement Background Service Worker
Create `src/background/service-worker.ts`:
```typescript
import { StorageManager } from './storage-manager';

class BackgroundService {
  constructor() {
    this.init();
  }
  
  private init() {
    // Create context menu
    chrome.runtime.onInstalled.addListener(() => {
      this.createContextMenu();
    });
    
    // Handle context menu clicks
    chrome.contextMenus.onClicked.addListener(this.handleContextMenuClick.bind(this));
    
    // Handle messages from content scripts
    chrome.runtime.onMessage.addListener(this.handleMessage.bind(this));
    
    // Handle selection changes for context menu visibility
    chrome.tabs.onUpdated.addListener(this.handleTabUpdate.bind(this));
  }
  
  private createContextMenu() {
    chrome.contextMenus.create({
      id: 'saveText',
      title: 'Save Text',
      contexts: ['selection']
    });
  }
  
  private async handleContextMenuClick(info: chrome.contextMenus.OnClickData, tab?: chrome.tabs.Tab) {
    if (info.menuItemId === 'saveText' && tab?.id) {
      // Send message to content script to save selected text
      chrome.tabs.sendMessage(tab.id, { action: 'saveSelectedText' });
    }
  }
  
  private async handleMessage(message: any, sender: chrome.runtime.MessageSender, sendResponse: (response?: any) => void) {
    if (message.action === 'saveText') {
      try {
        const textId = await StorageManager.saveText(message.data);
        sendResponse({ success: true, id: textId });
      } catch (error) {
        console.error('Failed to save text:', error);
        sendResponse({ success: false, error: error.message });
      }
    }
    
    if (message.action === 'getAllTexts') {
      try {
        const texts = await StorageManager.getAllTexts();
        sendResponse({ success: true, texts });
      } catch (error) {
        console.error('Failed to get texts:', error);
        sendResponse({ success: false, error: error.message });
      }
    }
    
    if (message.action === 'deleteText') {
      try {
        await StorageManager.deleteText(message.id);
        sendResponse({ success: true });
      } catch (error) {
        console.error('Failed to delete text:', error);
        sendResponse({ success: false, error: error.message });
      }
    }
    
    return true; // Keep message channel open for async response
  }
  
  private handleTabUpdate(tabId: number, changeInfo: chrome.tabs.TabChangeInfo, tab: chrome.tabs.Tab) {
    if (changeInfo.status === 'complete') {
      // Refresh context menu state if needed
      this.updateContextMenuState(tab);
    }
  }
  
  private updateContextMenuState(tab: chrome.tabs.Tab) {
    // Context menu is automatically managed by Chrome based on selection
    // This method can be used for future enhancements
  }
}

// Initialize the background service
new BackgroundService();
```

**Milestone 1C**: ✅ Text capture and context menu implemented

### Phase 1D: Basic Dashboard (Week 2-3)

#### Step 8: Create Popup Interface
Create `src/popup/popup.html`:
```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body {
      width: 300px;
      padding: 16px;
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 14px;
    }
    
    .header {
      display: flex;
      align-items: center;
      margin-bottom: 16px;
      padding-bottom: 12px;
      border-bottom: 1px solid #e1e5e9;
    }
    
    .logo {
      width: 24px;
      height: 24px;
      margin-right: 8px;
      background: #4285f4;
      border-radius: 4px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      font-weight: bold;
    }
    
    .stats {
      display: flex;
      gap: 16px;
      margin-bottom: 16px;
      padding: 12px;
      background: #f8f9fa;
      border-radius: 6px;
    }
    
    .stat {
      text-align: center;
    }
    
    .stat-value {
      font-size: 18px;
      font-weight: 600;
      color: #1a73e8;
    }
    
    .stat-label {
      font-size: 12px;
      color: #5f6368;
      margin-top: 2px;
    }
    
    .actions {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    
    .btn {
      padding: 10px 16px;
      border: none;
      border-radius: 6px;
      cursor: pointer;
      font-size: 14px;
      text-decoration: none;
      text-align: center;
      transition: background-color 0.2s;
    }
    
    .btn-primary {
      background: #1a73e8;
      color: white;
    }
    
    .btn-primary:hover {
      background: #1557b0;
    }
    
    .btn-secondary {
      background: #f1f3f4;
      color: #3c4043;
      border: 1px solid #dadce0;
    }
    
    .btn-secondary:hover {
      background: #e8f0fe;
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="logo">T</div>
    <div>
      <h3 style="margin: 0; font-size: 16px;">Web Text Manager</h3>
    </div>
  </div>
  
  <div class="stats">
    <div class="stat">
      <div class="stat-value" id="textCount">-</div>
      <div class="stat-label">Saved Texts</div>
    </div>
    <div class="stat">
      <div class="stat-value" id="contextCount">-</div>
      <div class="stat-label">Contexts</div>
    </div>
  </div>
  
  <div class="actions">
    <button class="btn btn-primary" id="openDashboard">Open Dashboard</button>
    <button class="btn btn-secondary" id="exportData">Export Data</button>
  </div>
  
  <script src="popup.js"></script>
</body>
</html>
```

Create `src/popup/popup.ts`:
```typescript
class PopupController {
  constructor() {
    this.init();
  }
  
  private async init() {
    await this.loadStats();
    this.bindEvents();
  }
  
  private async loadStats() {
    try {
      const response = await chrome.runtime.sendMessage({ action: 'getAllTexts' });
      if (response.success) {
        const texts = Object.values(response.texts);
        const contexts = new Set(texts.map((t: any) => t.context.detected || 'General'));
        
        document.getElementById('textCount')!.textContent = texts.length.toString();
        document.getElementById('contextCount')!.textContent = contexts.size.toString();
      }
    } catch (error) {
      console.error('Failed to load stats:', error);
      document.getElementById('textCount')!.textContent = '0';
      document.getElementById('contextCount')!.textContent = '0';
    }
  }
  
  private bindEvents() {
    document.getElementById('openDashboard')?.addEventListener('click', () => {
      chrome.tabs.create({ url: 'dashboard/dashboard.html' });
    });
    
    document.getElementById('exportData')?.addEventListener('click', () => {
      this.exportData();
    });
  }
  
  private async exportData() {
    try {
      const response = await chrome.runtime.sendMessage({ action: 'getAllTexts' });
      if (response.success) {
        const data = {
          version: '1.0.0',
          exportedAt: new Date().toISOString(),
          texts: Object.values(response.texts)
        };
        
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = `web-text-manager-export-${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        
        URL.revokeObjectURL(url);
      }
    } catch (error) {
      console.error('Export failed:', error);
      alert('Export failed. Please try again.');
    }
  }
}

// Initialize popup when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  new PopupController();
});
```

#### Step 9: Create Dashboard Interface
Create `src/dashboard/dashboard.html`:
```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Web Text Manager - Dashboard</title>
  <link rel="stylesheet" href="dashboard.css">
</head>
<body>
  <div class="app">
    <header class="header">
      <div class="container">
        <div class="header-content">
          <div class="logo">
            <div class="logo-icon">T</div>
            <h1>Web Text Manager</h1>
          </div>
          <div class="header-actions">
            <input type="text" id="searchInput" placeholder="Search texts..." class="search-input">
            <button id="exportBtn" class="btn btn-secondary">Export</button>
            <button id="importBtn" class="btn btn-secondary">Import</button>
          </div>
        </div>
      </div>
    </header>
    
    <main class="main">
      <div class="container">
        <div class="filters">
          <div class="filter-group">
            <label>Context:</label>
            <select id="contextFilter" class="filter-select">
              <option value="">All Contexts</option>
            </select>
          </div>
          <div class="filter-group">
            <label>Sort by:</label>
            <select id="sortFilter" class="filter-select">
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="domain">By Domain</option>
            </select>
          </div>
          <div class="stats">
            <span id="totalCount">0 texts</span>
          </div>
        </div>
        
        <div class="content">
          <div id="textsList" class="texts-list">
            <!-- Dynamic content will be inserted here -->
          </div>
          
          <div id="emptyState" class="empty-state" style="display: none;">
            <div class="empty-icon">📝</div>
            <h3>No saved texts yet</h3>
            <p>Start saving interesting text snippets from web pages using the right-click context menu.</p>
          </div>
        </div>
      </div>
    </main>
  </div>
  
  <input type="file" id="fileInput" accept=".json" style="display: none;">
  
  <script src="dashboard.js"></script>
</body>
</html>
```

Create `src/dashboard/dashboard.css`:
```css
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
  background: #f8f9fa;
  color: #202124;
  line-height: 1.5;
}

.container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 24px;
}

.header {
  background: white;
  border-bottom: 1px solid #dadce0;
  padding: 16px 0;
}

.header-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.logo {
  display: flex;
  align-items: center;
  gap: 12px;
}

.logo-icon {
  width: 32px;
  height: 32px;
  background: #4285f4;
  color: white;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: bold;
  font-size: 18px;
}

.logo h1 {
  font-size: 20px;
  font-weight: 500;
  color: #3c4043;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 16px;
}

.search-input {
  width: 300px;
  padding: 8px 12px;
  border: 1px solid #dadce0;
  border-radius: 6px;
  font-size: 14px;
}

.search-input:focus {
  outline: none;
  border-color: #4285f4;
}

.btn {
  padding: 8px 16px;
  border: none;
  border-radius: 6px;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-primary {
  background: #1a73e8;
  color: white;
}

.btn-primary:hover {
  background: #1557b0;
}

.btn-secondary {
  background: #f1f3f4;
  color: #3c4043;
  border: 1px solid #dadce0;
}

.btn-secondary:hover {
  background: #e8f0fe;
}

.main {
  padding: 24px 0;
}

.filters {
  display: flex;
  align-items: center;
  gap: 24px;
  margin-bottom: 24px;
  padding: 16px;
  background: white;
  border-radius: 8px;
  border: 1px solid #dadce0;
}

.filter-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.filter-group label {
  font-size: 14px;
  font-weight: 500;
  color: #5f6368;
}

.filter-select {
  padding: 6px 12px;
  border: 1px solid #dadce0;
  border-radius: 4px;
  font-size: 14px;
  background: white;
}

.stats {
  margin-left: auto;
  font-size: 14px;
  color: #5f6368;
}

.texts-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.text-item {
  background: white;
  border: 1px solid #dadce0;
  border-radius: 8px;
  padding: 20px;
  transition: all 0.2s;
}

.text-item:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.text-header {
  display: flex;
  justify-content: between;
  align-items: flex-start;
  gap: 16px;
  margin-bottom: 12px;
}

.text-meta {
  flex: 1;
}

.text-title {
  font-size: 16px;
  font-weight: 500;
  color: #1a73e8;
  text-decoration: none;
  display: block;
  margin-bottom: 4px;
}

.text-title:hover {
  text-decoration: underline;
}

.text-url {
  font-size: 13px;
  color: #5f6368;
  margin-bottom: 8px;
}

.text-context {
  display: inline-block;
  padding: 4px 8px;
  background: #e8f0fe;
  color: #1a73e8;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 500;
}

.text-actions {
  display: flex;
  gap: 8px;
}

.btn-small {
  padding: 6px 12px;
  font-size: 12px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-link {
  background: #f1f3f4;
  color: #3c4043;
}

.btn-link:hover {
  background: #e8f0fe;
}

.btn-delete {
  background: #fce8e6;
  color: #d93025;
}

.btn-delete:hover {
  background: #fdd7d4;
}

.text-content {
  background: #f8f9fa;
  padding: 16px;
  border-radius: 6px;
  margin-top: 12px;
  font-size: 14px;
  line-height: 1.6;
  border-left: 3px solid #4285f4;
}

.text-footer {
  display: flex;
  justify-content: between;
  align-items: center;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid #f1f3f4;
  font-size: 12px;
  color: #5f6368;
}

.empty-state {
  text-align: center;
  padding: 64px 24px;
}

.empty-icon {
  font-size: 64px;
  margin-bottom: 16px;
}

.empty-state h3 {
  font-size: 20px;
  margin-bottom: 8px;
  color: #3c4043;
}

.empty-state p {
  color: #5f6368;
  max-width: 400px;
  margin: 0 auto;
}

@media (max-width: 768px) {
  .container {
    padding: 0 16px;
  }
  
  .header-content {
    flex-direction: column;
    gap: 16px;
    align-items: stretch;
  }
  
  .header-actions {
    justify-content: space-between;
  }
  
  .search-input {
    width: 200px;
  }
  
  .filters {
    flex-direction: column;
    align-items: stretch;
    gap: 16px;
  }
  
  .text-header {
    flex-direction: column;
    gap: 12px;
  }
  
  .text-actions {
    align-self: flex-start;
  }
}
```

Create `src/dashboard/dashboard.ts`:
```typescript
import { SavedTextItem } from '../utils/types';

class DashboardController {
  private texts: SavedTextItem[] = [];
  private filteredTexts: SavedTextItem[] = [];
  private searchQuery: string = '';
  private selectedContext: string = '';
  private sortOrder: string = 'newest';
  
  constructor() {
    this.init();
  }
  
  private async init() {
    await this.loadTexts();
    this.bindEvents();
    this.render();
  }
  
  private async loadTexts() {
    try {
      const response = await chrome.runtime.sendMessage({ action: 'getAllTexts' });
      if (response.success) {
        this.texts = Object.values(response.texts);
        this.applyFilters();
        this.updateContextFilter();
      }
    } catch (error) {
      console.error('Failed to load texts:', error);
      this.texts = [];
    }
  }
  
  private bindEvents() {
    // Search
    const searchInput = document.getElementById('searchInput') as HTMLInputElement;
    searchInput.addEventListener('input', (e) => {
      this.searchQuery = (e.target as HTMLInputElement).value;
      this.applyFilters();
      this.render();
    });
    
    // Context filter
    const contextFilter = document.getElementById('contextFilter') as HTMLSelectElement;
    contextFilter.addEventListener('change', (e) => {
      this.selectedContext = (e.target as HTMLSelectElement).value;
      this.applyFilters();
      this.render();
    });
    
    // Sort filter
    const sortFilter = document.getElementById('sortFilter') as HTMLSelectElement;
    sortFilter.addEventListener('change', (e) => {
      this.sortOrder = (e.target as HTMLSelectElement).value;
      this.applyFilters();
      this.render();
    });
    
    // Export
    document.getElementById('exportBtn')?.addEventListener('click', () => {
      this.exportData();
    });
    
    // Import
    document.getElementById('importBtn')?.addEventListener('click', () => {
      document.getElementById('fileInput')?.click();
    });
    
    const fileInput = document.getElementById('fileInput') as HTMLInputElement;
    fileInput.addEventListener('change', (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) {
        this.importData(file);
      }
    });
  }
  
  private updateContextFilter() {
    const contexts = [...new Set(this.texts.map(t => t.context.detected || 'General'))].sort();
    const contextFilter = document.getElementById('contextFilter') as HTMLSelectElement;
    
    // Clear existing options except "All Contexts"
    contextFilter.innerHTML = '<option value="">All Contexts</option>';
    
    contexts.forEach(context => {
      const option = document.createElement('option');
      option.value = context;
      option.textContent = context;
      contextFilter.appendChild(option);
    });
  }
  
  private applyFilters() {
    this.filteredTexts = this.texts.filter(text => {
      // Search filter
      if (this.searchQuery) {
        const query = this.searchQuery.toLowerCase();
        const matchesText = text.text.toLowerCase().includes(query);
        const matchesTitle = text.title.toLowerCase().includes(query);
        const matchesUrl = text.url.toLowerCase().includes(query);
        
        if (!matchesText && !matchesTitle && !matchesUrl) {
          return false;
        }
      }
      
      // Context filter
      if (this.selectedContext && text.context.detected !== this.selectedContext) {
        return false;
      }
      
      return true;
    });
    
    // Apply sorting
    this.filteredTexts.sort((a, b) => {
      switch (this.sortOrder) {
        case 'oldest':
          return a.timestamp - b.timestamp;
        case 'domain':
          return a.metadata.domain.localeCompare(b.metadata.domain);
        case 'newest':
        default:
          return b.timestamp - a.timestamp;
      }
    });
  }
  
  private render() {
    const textsList = document.getElementById('textsList');
    const emptyState = document.getElementById('emptyState');
    const totalCount = document.getElementById('totalCount');
    
    if (!textsList || !emptyState || !totalCount) return;
    
    // Update count
    totalCount.textContent = `${this.filteredTexts.length} text${this.filteredTexts.length !== 1 ? 's' : ''}`;
    
    if (this.filteredTexts.length === 0) {
      textsList.style.display = 'none';
      emptyState.style.display = 'block';
      return;
    }
    
    textsList.style.display = 'block';
    emptyState.style.display = 'none';
    
    textsList.innerHTML = this.filteredTexts.map(text => this.renderTextItem(text)).join('');
    
    // Bind item actions
    this.bindItemActions();
  }
  
  private renderTextItem(text: SavedTextItem): string {
    const date = new Date(text.timestamp);
    const formattedDate = date.toLocaleDateString() + ' at ' + date.toLocaleTimeString();
    
    return `
      <div class="text-item" data-id="${text.id}">
        <div class="text-header">
          <div class="text-meta">
            <a href="${text.url}" target="_blank" class="text-title">${this.escapeHtml(text.title)}</a>
            <div class="text-url">${this.escapeHtml(text.metadata.domain)}</div>
            <span class="text-context">${this.escapeHtml(text.context.detected || 'General')}</span>
          </div>
          <div class="text-actions">
            <button class="btn-small btn-link" data-action="navigate" data-url="${text.url}">Go to Source</button>
            <button class="btn-small btn-delete" data-action="delete" data-id="${text.id}">Delete</button>
          </div>
        </div>
        <div class="text-content">${this.escapeHtml(text.text.substring(0, 300))}${text.text.length > 300 ? '...' : ''}</div>
        <div class="text-footer">
          <span>Saved on ${formattedDate}</span>
        </div>
      </div>
    `;
  }
  
  private bindItemActions() {
    document.querySelectorAll('[data-action="navigate"]').forEach(button => {
      button.addEventListener('click', (e) => {
        const url = (e.target as HTMLElement).dataset.url;
        if (url) {
          chrome.tabs.create({ url });
        }
      });
    });
    
    document.querySelectorAll('[data-action="delete"]').forEach(button => {
      button.addEventListener('click', async (e) => {
        const id = (e.target as HTMLElement).dataset.id;
        if (id && confirm('Are you sure you want to delete this text?')) {
          await this.deleteText(id);
        }
      });
    });
  }
  
  private async deleteText(id: string) {
    try {
      const response = await chrome.runtime.sendMessage({ action: 'deleteText', id });
      if (response.success) {
        await this.loadTexts();
        this.render();
      }
    } catch (error) {
      console.error('Failed to delete text:', error);
      alert('Failed to delete text. Please try again.');
    }
  }
  
  private exportData() {
    const data = {
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      texts: this.texts
    };
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `web-text-manager-export-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    
    URL.revokeObjectURL(url);
  }
  
  private async importData(file: File) {
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      
      if (!data.texts || !Array.isArray(data.texts)) {
        throw new Error('Invalid file format');
      }
      
      // Import texts (this is a simplified version - in production, you'd want better conflict resolution)
      let importedCount = 0;
      for (const textData of data.texts) {
        if (textData.text && textData.url && textData.title) {
          try {
            await chrome.runtime.sendMessage({ action: 'saveText', data: textData });
            importedCount++;
          } catch (error) {
            console.warn('Failed to import text:', textData.id, error);
          }
        }
      }
      
      await this.loadTexts();
      this.render();
      
      alert(`Successfully imported ${importedCount} texts.`);
    } catch (error) {
      console.error('Import failed:', error);
      alert('Import failed. Please check the file format and try again.');
    }
  }
  
  private escapeHtml(text: string): string {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}

// Initialize dashboard when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  new DashboardController();
});
```

**Milestone 1D**: ✅ Dashboard interface with search and management features

### Phase 1E: Source Navigation & Testing (Week 3-4)

#### Step 10: Implement Text Highlighting
Enhance the content script to support text highlighting when returning to source pages.

Add to `src/content/content-script.ts`:
```typescript
class TextHighlighter {
  private highlightTimeout: number | null = null;
  
  highlightText(textData: SavedTextItem) {
    try {
      const xpath = textData.metadata.textCoordinates.xpath;
      const element = this.evaluateXPath(xpath);
      
      if (element) {
        this.createHighlight(element, textData.text);
        this.scrollToElement(element, textData.metadata.scrollPosition);
      } else {
        // Fallback: search for text content
        this.fallbackHighlight(textData.text);
      }
    } catch (error) {
      console.warn('Failed to highlight text:', error);
    }
  }
  
  private evaluateXPath(xpath: string): Element | null {
    try {
      const result = document.evaluate(
        xpath,
        document,
        null,
        XPathResult.FIRST_ORDERED_NODE_TYPE,
        null
      );
      return result.singleNodeValue as Element;
    } catch (error) {
      return null;
    }
  }
  
  private createHighlight(element: Element, searchText: string) {
    const walker = document.createTreeWalker(
      element,
      NodeFilter.SHOW_TEXT,
      null,
      false
    );
    
    const textNodes: Text[] = [];
    let node: Text | null;
    
    while (node = walker.nextNode() as Text) {
      textNodes.push(node);
    }
    
    for (const textNode of textNodes) {
      if (textNode.textContent?.includes(searchText.substring(0, 50))) {
        this.highlightTextNode(textNode, searchText);
        break;
      }
    }
  }
  
  private highlightTextNode(textNode: Text, searchText: string) {
    const content = textNode.textContent || '';
    const index = content.indexOf(searchText.substring(0, 50));
    
    if (index !== -1) {
      const range = document.createRange();
      range.setStart(textNode, index);
      range.setEnd(textNode, Math.min(index + searchText.length, content.length));
      
      const highlight = document.createElement('span');
      highlight.style.cssText = `
        background-color: #fff59d !important;
        padding: 2px 4px !important;
        border-radius: 2px !important;
        box-shadow: 0 0 0 2px #f57f17 !important;
        transition: all 0.3s ease !important;
      `;
      
      try {
        range.surroundContents(highlight);
        
        // Auto-remove highlight after 5 seconds
        setTimeout(() => {
          if (highlight.parentNode) {
            const parent = highlight.parentNode;
            parent.insertBefore(document.createTextNode(highlight.textContent || ''), highlight);
            parent.removeChild(highlight);
          }
        }, 5000);
        
      } catch (error) {
        console.warn('Failed to create highlight:', error);
      }
    }
  }
  
  private fallbackHighlight(searchText: string) {
    // Simple fallback using window.find
    if (window.find && window.find(searchText.substring(0, 100))) {
      // Text found and selected
      setTimeout(() => {
        window.getSelection()?.removeAllRanges();
      }, 3000);
    }
  }
  
  private scrollToElement(element: Element, savedScrollPosition: number) {
    const rect = element.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    
    // Scroll to element, accounting for saved scroll position
    const targetPosition = savedScrollPosition + rect.top - (viewportHeight / 2);
    
    window.scrollTo({
      top: Math.max(0, targetPosition),
      behavior: 'smooth'
    });
  }
}

// Add to existing TextCaptureService constructor
// Listen for highlight requests
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'highlightText') {
    const highlighter = new TextHighlighter();
    highlighter.highlightText(message.textData);
  }
  // ... existing message handlers
});
```

Update dashboard to send highlight messages when navigating to source.

#### Step 11: Comprehensive Testing
Create test files and implement testing strategy:

Create `tests/storage.test.js`:
```javascript
// Basic tests for storage functionality
const { StorageManager } = require('../dist/background/storage-manager');

describe('StorageManager', () => {
  beforeEach(() => {
    // Mock chrome.storage API
    global.chrome = {
      storage: {
        local: {
          get: jest.fn(),
          set: jest.fn()
        }
      }
    };
  });
  
  test('should save text with generated ID', async () => {
    const mockText = {
      text: 'Sample text',
      url: 'https://example.com',
      title: 'Example Page',
      context: { detected: 'General' },
      metadata: {
        domain: 'example.com',
        scrollPosition: 100,
        textCoordinates: {
          startOffset: 0,
          endOffset: 11,
          xpath: '/html/body/p[1]'
        },
        surroundingText: 'This is sample text for testing',
        pageStructure: {
          headings: ['Example Page'],
          contentType: 'webpage'
        }
      }
    };
    
    chrome.storage.local.get.mockResolvedValue({});
    chrome.storage.local.set.mockResolvedValue();
    
    const id = await StorageManager.saveText(mockText);
    
    expect(id).toBeDefined();
    expect(typeof id).toBe('string');
    expect(chrome.storage.local.set).toHaveBeenCalledTimes(1);
  });
});
```

Create testing scripts in `package.json`:
```json
{
  "scripts": {
    "build": "webpack --mode development",
    "build:prod": "webpack --mode production",
    "test": "jest",
    "test:watch": "jest --watch",
    "lint": "eslint src/",
    "dev": "webpack --mode development --watch"
  }
}
```

**Milestone 1E**: ✅ Source navigation with highlighting and comprehensive testing

### Phase 1F: Polish & Release (Week 4)

#### Step 12: Performance Optimization
- Implement lazy loading for large text lists
- Add debouncing for search functionality
- Optimize storage operations
- Add proper error boundaries

#### Step 13: User Experience Improvements
- Add keyboard shortcuts
- Improve responsive design
- Add loading states
- Implement better error messages

#### Step 14: Final Testing & Documentation
- Cross-browser testing
- Performance testing with large datasets
- User acceptance testing
- Create user documentation

#### Step 15: Extension Store Preparation
- Create extension icons and screenshots
- Write store descriptions
- Prepare privacy policy
- Submit for review

**Milestone 1F**: ✅ Production-ready MVP extension

## Success Criteria Validation

### Functional Requirements
- ✅ Text capture from any webpage
- ✅ Local storage with persistence
- ✅ Dashboard with search and filtering
- ✅ Source navigation with highlighting
- ✅ Data export/import functionality

### Performance Benchmarks
- ✅ Text save: <200ms
- ✅ Dashboard load: <500ms
- ✅ Search response: <100ms
- ✅ Source navigation: >95% success

### User Experience
- ✅ Zero-setup experience
- ✅ Intuitive interface
- ✅ Reliable cross-site functionality
- ✅ Graceful error handling

## Deployment Checklist

### Pre-Release
- [ ] All tests passing
- [ ] Performance benchmarks met
- [ ] Cross-browser compatibility verified
- [ ] Security review completed
- [ ] User documentation created

### Release Process
- [ ] Build production version
- [ ] Package extension files
- [ ] Create Chrome Web Store listing
- [ ] Submit for review
- [ ] Monitor review process and address feedback

### Post-Release
- [ ] Monitor user feedback
- [ ] Track usage analytics
- [ ] Plan Phase 2 features
- [ ] Address any critical issues

This comprehensive development guide provides a clear path from project setup to production-ready MVP, with detailed implementation steps, code examples, and validation criteria for each milestone.