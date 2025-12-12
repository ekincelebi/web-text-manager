# Phase 1 Technical Requirements - MVP Local Core

## Overview
Phase 1 delivers a fully functional local-first browser extension that allows users to save, organize, and navigate back to text snippets without requiring any external services or user accounts.

## Minimum Viable Features

### Core Functionality
1. **Text Selection & Capture**
2. **Local Storage Management** 
3. **Basic Dashboard Interface**
4. **Source Navigation**
5. **Data Export/Import**

## Technical Requirements

### Browser Extension Architecture

#### 1. Manifest Configuration
```json
{
  "manifest_version": 3,
  "name": "Web Text Manager",
  "version": "1.0.0",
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
    "default_popup": "popup/popup.html"
  }
}
```

#### 2. File Structure
```
web-text-manager/
├── manifest.json
├── background/
│   ├── service-worker.js     # Context menu, storage coordination
│   └── storage-manager.js    # Storage abstraction layer
├── content/
│   └── content-script.js     # Text selection, page analysis
├── popup/
│   ├── popup.html           # Quick access interface
│   ├── popup.js            # Popup logic
│   └── popup.css           # Popup styling
├── dashboard/
│   ├── dashboard.html      # Main management interface
│   ├── dashboard.js       # Dashboard logic
│   └── dashboard.css      # Dashboard styling
└── utils/
    ├── text-processor.js  # Text analysis utilities
    └── data-export.js     # Import/export functionality
```

### Storage Requirements

#### Data Models
```javascript
// SavedTextItem
{
  id: string,                    // UUID v4
  text: string,                  // Selected text content
  url: string,                   // Source page URL
  title: string,                 // Page title
  timestamp: number,             // Save timestamp (Date.now())
  context: {
    detected: string,            // Auto-detected context (basic)
    manual?: string              // User-defined context (optional)
  },
  metadata: {
    domain: string,              // Extracted from URL
    scrollPosition: number,      // window.pageYOffset
    textCoordinates: {           // Selection position data
      startOffset: number,
      endOffset: number,
      xpath: string              // XPath to text location
    },
    surroundingText: string      // 100 chars before/after selection
  }
}

// AppSettings
{
  version: string,               // Data schema version
  autoDetectContext: boolean,    // Enable basic context detection
  maxStorageItems: number,       // Storage limit (default: 1000)
  exportFormat: 'json' | 'csv'  // Preferred export format
}
```

#### Storage Implementation
- **Primary**: `chrome.storage.local` (up to 10MB quota)
- **Backup Strategy**: Automatic cleanup when approaching limits
- **Data Validation**: Schema validation on read/write operations

### Performance Requirements

#### Response Times
- Text capture operation: <200ms
- Dashboard load: <500ms  
- Search/filter operations: <100ms
- Export generation: <2s for 1000+ items

#### Memory Usage
- Maximum memory footprint: 50MB
- Efficient data structures for search operations
- Lazy loading for large datasets in dashboard

### Browser Compatibility
- **Primary Target**: Chrome 88+ (Manifest V3 support)
- **Secondary**: Edge 88+ (Chromium-based)
- **Testing Requirements**: Latest 3 versions of each supported browser

## User Stories

### Epic 1: Text Capture
**As a user, I want to save interesting text from web pages so I can reference it later.**

#### Story 1.1: Basic Text Selection
- **Given** I am on any webpage
- **When** I select text and right-click
- **Then** I see a "Save Text" option in the context menu
- **And** clicking it saves the text with page metadata

**Acceptance Criteria:**
- Context menu appears for text selections >10 characters
- Menu option is clearly labeled and accessible
- Selection preserves basic formatting (line breaks)
- Handles special characters and Unicode text
- Works on dynamic content (SPA frameworks)

#### Story 1.2: Save Confirmation
- **Given** I click "Save Text" 
- **When** the text is successfully saved
- **Then** I see a brief confirmation notification
- **And** the notification shows auto-detected context

**Acceptance Criteria:**
- Non-intrusive confirmation (toast/popup, 3s duration)
- Shows detected context or "General" if none found
- Includes option to "View Dashboard" 
- Handles save errors gracefully with retry option

### Epic 2: Local Storage
**As a user, I want my saved texts to persist locally so I don't lose them.**

#### Story 2.1: Persistent Storage
- **Given** I have saved texts
- **When** I close and reopen my browser
- **Then** all my saved texts are still available
- **And** they retain all metadata and organization

**Acceptance Criteria:**
- Data persists across browser sessions
- No data loss during extension updates
- Storage quota monitoring and warnings
- Automatic cleanup of oldest items when near limits

#### Story 2.2: Storage Management
- **Given** I have many saved texts
- **When** I approach storage limits
- **Then** I receive a warning notification
- **And** I can choose which texts to delete

**Acceptance Criteria:**
- Warning at 80% and 95% storage capacity
- Bulk selection interface for deletion
- Storage usage indicator in dashboard
- Option to export before deletion

### Epic 3: Dashboard Interface
**As a user, I want to browse and manage my saved texts in an organized interface.**

#### Story 3.1: Saved Items List
- **Given** I have saved texts
- **When** I open the dashboard
- **Then** I see all my saved texts in chronological order
- **And** each item shows text preview, source, and timestamp

**Acceptance Criteria:**
- Reverse chronological order (newest first)
- Text preview truncated to 100 characters
- Source domain and page title visible
- Relative timestamps ("2 hours ago", "Yesterday")
- Responsive design for different screen sizes

#### Story 3.2: Basic Search
- **Given** I have multiple saved texts
- **When** I type in the search box
- **Then** results filter in real-time by text content
- **And** matching terms are highlighted

**Acceptance Criteria:**
- Case-insensitive search
- Searches text content, titles, and domains
- Real-time filtering (debounced by 300ms)
- Clear search button
- No results state with helpful message

### Epic 4: Source Navigation
**As a user, I want to return to the original location where I saved text.**

#### Story 4.1: Navigate to Source
- **Given** I click on a saved text item
- **When** I select "Go to Source"
- **Then** the original page opens in a new tab
- **And** the page scrolls to approximately where the text was located

**Acceptance Criteria:**
- Opens in new tab (doesn't lose dashboard)
- Handles broken/moved URLs gracefully
- Scroll position accuracy within viewport
- Works with single-page applications
- Timeout handling for slow-loading pages

#### Story 4.2: Text Highlighting (Basic)
- **Given** I navigate to a source page
- **When** the page loads completely
- **Then** the saved text is temporarily highlighted
- **And** the highlight fades after 5 seconds

**Acceptance Criteria:**
- Non-obtrusive highlight style (yellow background)
- Handles text that may have moved slightly
- Graceful degradation if text not found
- No interference with page functionality
- Automatic cleanup of highlight elements

### Epic 5: Data Portability
**As a user, I want to export my data so I can back it up or move it.**

#### Story 5.1: Data Export
- **Given** I want to backup my data
- **When** I click "Export Data" in settings
- **Then** a JSON file downloads with all my saved texts
- **And** the file includes all metadata and settings

**Acceptance Criteria:**
- Complete data export (no information loss)
- Human-readable JSON format
- Includes schema version for future compatibility
- File naming with timestamp
- Progress indicator for large datasets

#### Story 5.2: Data Import
- **Given** I have an exported data file
- **When** I select "Import Data" and choose the file
- **Then** my saved texts are restored
- **And** existing data is merged (no duplicates)

**Acceptance Criteria:**
- Validates file format and schema version
- Prevents duplicate imports (by ID)
- Shows import summary (X items added)
- Handles corrupted/invalid files gracefully
- Backup current data before import

## Technical Implementation Details

### Context Detection (Basic)
For Phase 1, implement simple context detection:
- Extract page title and primary heading (h1)
- Identify domain category (news, documentation, social, etc.)
- Use surrounding paragraph text for context hints
- Fallback to "General" category

### XPath Generation
Robust text location tracking:
```javascript
function generateXPath(element) {
  // Generate unique XPath for text node
  // Include fallback strategies for dynamic content
  // Store multiple location hints for reliability
}
```

### Error Handling
- Network failures (source navigation)
- Storage quota exceeded
- Malformed data recovery
- Extension permission issues

### Security Considerations
- Sanitize text content before storage
- Validate URLs before navigation
- Content Security Policy compliance
- No external API dependencies

## Success Criteria

### Functional Requirements Met
- ✅ Users can save text from any webpage
- ✅ Text persists locally across sessions
- ✅ Dashboard displays saved items clearly
- ✅ Source navigation works reliably
- ✅ Data export/import functionality works

### Performance Benchmarks
- Text save operation: <200ms (target: <100ms)
- Dashboard load time: <500ms (target: <300ms)
- Storage efficiency: >80% successful operations
- Source navigation: >95% success rate

### User Experience Goals
- Zero-setup experience (no configuration needed)
- Intuitive interface requiring no documentation
- Reliable functionality across common websites
- Graceful error handling and recovery

## Development Priorities

### Must Have (Blocker)
1. Text selection and context menu
2. Local storage with persistence  
3. Basic dashboard with list view
4. Source page navigation
5. Data export functionality

### Should Have (Important)
1. Basic search and filtering
2. Text highlighting on source pages
3. Storage management and warnings
4. Data import functionality
5. Basic context detection

### Nice to Have (Enhancement)
1. Keyboard shortcuts
2. Bulk operations (delete multiple)
3. Basic statistics (items saved, etc.)
4. Custom context manual override
5. Theme support (dark/light mode)

## Testing Strategy

### Unit Testing
- Storage operations (CRUD)
- Text processing utilities
- XPath generation and validation
- Export/import functionality

### Integration Testing  
- Extension popup and dashboard integration
- Content script and background communication
- Cross-browser compatibility testing
- Storage quota and limit handling

### User Acceptance Testing
- Real-world website testing (top 50 domains)
- User workflow validation
- Performance testing with large datasets
- Error scenario handling

This Phase 1 implementation provides a solid foundation for the local-first architecture while delivering immediate value to users without requiring any external dependencies or user accounts.