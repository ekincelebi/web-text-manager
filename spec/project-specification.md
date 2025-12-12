# Web Text Manager - Project Specification

## Overview
A browser extension that allows users to save selected text snippets from web pages with intelligent context-based organization and easy navigation back to source locations.

## Core Functionality

### 1. Text Selection & Capture
- **Right-click Context Menu**: Add "Save Text" option when text is selected
- **Text Extraction**: Capture exact selected text with metadata
- **Context Capture**: Include surrounding paragraph/section for better organization
- **Rich Content Support**: Preserve basic formatting (bold, italic, links)
- **Page Metadata**: Store URL, title, timestamp, scroll position, text coordinates

### 2. Intelligent Organization System
- **Context Analysis**: Analyze page content (title, headings, domain, content type)
- **Auto-categorization**: Group texts by inferred topics/contexts
- **Context Merging**: Combine overlapping contexts from same source/topic 
- **Tag Generation**: Auto-suggest relevant tags based on content analysis
- **Manual Override**: Allow users to modify auto-generated contexts/tags

### 3. Dashboard Interface
- **Saved Items View**: Display all saved texts in organized format
- **Context Groups**: Show texts grouped by detected contexts
- **Search & Filter**: Full-text search, filter by context, date, domain, tags
- **Item Management**: Edit, delete, bulk operations on saved items

### 4. Source Navigation
- **Return to Source**: Button to navigate back to original page location
- **Text Highlighting**: Highlight saved text when revisiting the source page
- **Scroll to Position**: Auto-scroll to exact text location on source page
- **Broken Link Handling**: Detect when source pages are no longer available

## Technical Architecture

### Browser Extension Structure
```
web-text-manager/
├── manifest.json           # Extension manifest
├── background/
│   ├── service-worker.js   # Background script for context menus
│   └── storage.js          # Data management
├── content/
│   ├── content-script.js   # Page interaction and text capture
│   └── highlighter.js      # Text highlighting on return visits
├── popup/
│   ├── popup.html          # Quick access popup
│   ├── popup.js            # Popup functionality
│   └── popup.css           # Popup styling
├── dashboard/
│   ├── dashboard.html      # Main dashboard page
│   ├── dashboard.js        # Dashboard logic
│   └── dashboard.css       # Dashboard styling
└── utils/
    ├── context-analyzer.js # AI/ML for context detection
    ├── text-processor.js   # Text processing utilities
    └── storage-manager.js  # Storage abstraction layer
```

### Data Model
```javascript
// Saved Text Item
{
  id: string,                    // Unique identifier
  text: string,                  // Selected text content
  url: string,                   // Source page URL
  title: string,                 // Page title
  timestamp: number,             // Save timestamp
  lastModified: number,          // Last modification timestamp
  syncStatus: 'local' | 'synced' | 'conflict', // Sync state
  deviceId: string,              // Device where item was created
  context: {
    detected: string,            // Auto-detected context
    manual: string,              // User-defined context
    confidence: number           // Confidence score for auto-detection
  },
  tags: string[],                // Associated tags
  sharing: {                     // Sharing configuration
    isShared: boolean,
    shareId?: string,            // Public share identifier
    shareExpiry?: number         // Share expiration timestamp
  },
  metadata: {
    domain: string,              // Website domain
    scrollPosition: number,      // Page scroll position
    textCoordinates: {           // Text position on page
      startOffset: number,
      endOffset: number,
      xpath: string
    },
    surroundingText: string,     // Context paragraph
    pageStructure: {             // Page analysis
      headings: string[],
      contentType: string
    }
  }
}

// Context Group
{
  id: string,                    // Context identifier
  name: string,                  // Context name
  description: string,           // Context description
  itemIds: string[],             // Associated text items
  createdAt: number,             // Creation timestamp
  lastUpdated: number,           // Last modification
  syncStatus: 'local' | 'synced' | 'conflict', // Sync state
  deviceId: string,              // Device where context was created
  sharing: {                     // Sharing configuration
    isShared: boolean,
    shareId?: string,            // Public share identifier
    shareExpiry?: number,        // Share expiration timestamp
    collaborators?: string[]     // User IDs with access (future)
  }
}

// User Profile (Account Mode)
{
  id: string,                    // User identifier
  email: string,                 // User email
  displayName?: string,          // Display name
  createdAt: number,             // Account creation timestamp
  preferences: {
    syncEnabled: boolean,        // Global sync toggle
    autoSync: boolean,           // Automatic sync setting
    shareByDefault: boolean,     // Default sharing preference
    theme: 'light' | 'dark' | 'auto' // UI theme preference
  },
  devices: {                     // Registered devices
    [deviceId: string]: {
      name: string,              // Device name
      lastSeen: number,          // Last sync timestamp
      platform: string          // Device platform
    }
  }
}
```

### Storage Strategy - Local-First with Optional Account Sync
- **Primary Storage**: Chrome extension storage API (local-first approach)
- **Default Mode**: All data stored locally without requiring user accounts
- **Optional Cloud Sync**: Users can create accounts for cross-device synchronization
- **Progressive Enhancement**: Start as guest user, upgrade to account-based features
- **Data Portability**: JSON export/import functionality for data migration
- **Offline-First**: Full functionality available without internet connection
- **Sync Conflict Resolution**: Last-write-wins with manual merge options for conflicts

## User Interaction Models

### Guest Mode (Default)
- **No Registration Required**: Immediate access to all core features
- **Local Storage Only**: Data persists in browser storage
- **Privacy-First**: No data leaves the user's device
- **Export/Import**: Manual backup via JSON files
- **Limitations**: Single-device access, no collaboration features

### Account Mode (Optional Upgrade)
- **Optional Registration**: Email/OAuth authentication
- **Cross-Device Sync**: Access saved texts across multiple devices
- **Cloud Backup**: Automatic data backup and recovery
- **Sharing Features**: Generate shareable links for individual texts or collections
- **Collaboration**: Share contexts/collections with other users (future enhancement)

### Transition Flow
1. **Start as Guest**: Users begin with full local functionality
2. **Upgrade Prompt**: Gentle prompts for account creation when value is clear
3. **Seamless Migration**: Existing local data syncs to account upon registration
4. **Downgrade Option**: Users can revert to local-only mode at any time

### Data Synchronization
- **Automatic Sync**: Real-time sync when online (account mode)
- **Offline Queue**: Changes queued when offline, synced when reconnected
- **Conflict Resolution**: User-friendly merge interface for conflicting changes
- **Selective Sync**: Option to keep certain contexts local-only

## User Experience Flow

### Saving Text
1. User selects text on any webpage
2. Right-clicks to open context menu
3. Clicks "Save Text" option
4. Extension captures text and analyzes context
5. Shows brief confirmation with detected context
6. Text is saved and organized automatically

### Accessing Saved Content
1. User clicks extension icon or opens dashboard
2. Views organized contexts and saved texts
3. Can search, filter, or browse by context
4. Clicks on saved text to view details
5. Uses "Go to Source" to return to original page

### Source Navigation
1. Extension opens original page
2. Automatically scrolls to saved text location
3. Highlights the saved text temporarily
4. Provides visual confirmation of location

## Implementation Phases

### Phase 1: Core Local Functionality (MVP)
- Basic text selection and saving (guest mode)
- Simple context menu integration
- Local storage implementation
- Basic dashboard with saved items list
- Source URL navigation
- JSON export/import functionality

### Phase 2: Smart Organization
- Context analysis and auto-categorization
- Context grouping and merging
- Enhanced dashboard with context views
- Tag system implementation
- Advanced search and filtering

### Phase 3: Account System & Sync
- User authentication (email/OAuth)
- Account registration and profile management
- Cloud storage backend integration
- Real-time synchronization system
- Conflict resolution interface
- Device management dashboard

### Phase 4: Sharing & Collaboration
- Public sharing of texts and contexts
- Shareable link generation
- Text highlighting on return visits
- Bulk operations and management tools
- Share expiry and permissions

### Phase 5: Enhancement & Polish
- Performance optimization
- Advanced context analysis (ML/AI)
- Cross-browser compatibility
- Offline queue management
- User customization options
- Advanced collaboration features

## Technical Requirements

### Browser Compatibility
- Chrome Extension Manifest V3

### Permissions Required
- `activeTab`: Access current page content
- `contextMenus`: Add right-click options
- `storage`: Store saved texts locally
- `scripting`: Inject content scripts
- `identity` (optional): OAuth authentication for account features
- `host_permissions` (optional): API access for sync functionality

### Performance Considerations
- Lazy loading for large datasets
- Text indexing for fast search
- Efficient storage management
- Minimal page load impact

### Security & Privacy
- **Privacy by Design**: Local-first approach with optional cloud features
- **Data Encryption**: End-to-end encryption for synced data
- **Transparent Data Handling**: Clear privacy policy and data usage disclosure
- **User Control**: Complete data export/deletion capabilities
- **Selective Sync**: Users control what data syncs to cloud
- **Zero-Knowledge Architecture**: Server cannot decrypt user data
- **GDPR Compliance**: Right to data portability and deletion

## Success Metrics
- Number of texts saved per user
- Context detection accuracy rate
- User engagement with dashboard
- Successful source navigation rate
- User retention and daily active usage

## Future Enhancements
- **Mobile Browser Support**: Extend to mobile Chrome/Safari
- **Third-Party Integrations**: Connect with Notion, Obsidian, Roam Research
- **Advanced Collaboration**: Real-time collaborative contexts and annotations
- **AI-Powered Features**: Smart context suggestions, content summarization
- **OCR Support**: Extract text from images and PDFs
- **API Access**: Developer API for third-party integrations
- **Team Workspaces**: Shared organizational accounts
- **Advanced Analytics**: Usage insights and reading patterns