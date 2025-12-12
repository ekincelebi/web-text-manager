# Web Text Manager - Architecture Design

## Overview
This document outlines the high-level architecture for the Web Text Manager extension, covering both local-first Phase 1 implementation and cloud-enabled phases with sync and sharing capabilities.

## System Architecture

### Local-First Architecture (Phase 1)
```
┌─────────────────────────────────────────────────────────┐
│                Browser Extension                        │
├─────────────────┬─────────────────┬─────────────────────┤
│   Content       │   Background    │      Dashboard      │
│   Scripts       │   Service       │      Interface      │
│                 │   Worker        │                     │
│ • Text capture  │ • Context menu  │ • Data display     │
│ • Page analysis │ • Storage mgmt  │ • Search/filter    │
│ • Highlighting  │ • Export/import │ • Item management  │
└─────────────────┴─────────────────┴─────────────────────┘
                           │
                           ▼
                 ┌─────────────────┐
                 │ Browser Storage │
                 │ (chrome.storage)│
                 │                 │
                 │ • Saved texts   │
                 │ • User settings │
                 │ • Context data  │
                 └─────────────────┘
```

### Full Architecture with Cloud Sync (Phase 3+)
```
┌─────────────────────────────────────────────────────────┐
│                Browser Extension                        │
├─────────────────┬─────────────────┬─────────────────────┤
│   Content       │   Background    │      Dashboard      │
│   Scripts       │   Service       │      Interface      │
│                 │   Worker        │                     │
│ • Text capture  │ • Context menu  │ • Data display     │
│ • Page analysis │ • Local storage │ • Search/filter    │
│ • Highlighting  │ • Sync engine   │ • Account mgmt     │
│                 │ • Conflict res. │ • Sharing UI       │
└─────────────────┴─────────────────┴─────────────────────┘
                           │
                           ▼
                 ┌─────────────────┐
                 │ Browser Storage │ 
                 │ (Local Cache)   │
                 └─────────────────┘
                           │
                           ▼ Bi-directional Sync
┌─────────────────────────────────────────────────────────┐
│                   Cloud Backend                         │
├─────────────────┬─────────────────┬─────────────────────┤
│   API Gateway   │   Auth Service  │   Storage Layer    │
│                 │                 │                     │
│ • Rate limiting │ • JWT tokens    │ • PostgreSQL       │
│ • Request val.  │ • OAuth2        │ • Redis cache      │
│ • CORS handling │ • User profiles │ • File storage     │
└─────────────────┴─────────────────┴─────────────────────┘
                           │
                           ▼
                 ┌─────────────────┐
                 │   CDN/Static    │
                 │   File Storage  │
                 │                 │
                 │ • Export files  │
                 │ • Shared links  │
                 └─────────────────┘
```

## Database Schema

### Local Storage Schema (Browser Extension Storage)

#### Saved Texts Collection
```javascript
// Storage Key: 'saved_texts'
{
  [itemId: string]: {
    id: string,                    // UUID v4
    text: string,                  // Selected text content
    url: string,                   // Source page URL
    title: string,                 // Page title
    timestamp: number,             // Creation timestamp
    lastModified: number,          // Last modification timestamp
    syncStatus: 'local' | 'synced' | 'conflict' | 'pending',
    deviceId: string,              // Device identifier
    context: {
      detected: string,            // Auto-detected context
      manual?: string,             // User-defined context
      confidence: number           // Detection confidence (0-1)
    },
    tags: string[],                // Associated tags
    sharing: {
      isShared: boolean,
      shareId?: string,            // Public share identifier
      shareExpiry?: number         // Share expiration timestamp
    },
    metadata: {
      domain: string,              // Website domain
      scrollPosition: number,      // Page scroll position
      textCoordinates: {           // Text position data
        startOffset: number,
        endOffset: number,
        xpath: string,
        selectionRange?: {         // Additional positioning
          startContainer: string,
          endContainer: string,
          startOffset: number,
          endOffset: number
        }
      },
      surroundingText: string,     // Context paragraph (200 chars)
      pageStructure: {             // Page analysis results
        headings: string[],        // H1-H6 headings
        contentType: string,       // article, documentation, etc.
        language?: string          // Detected language
      }
    }
  }
}
```

#### Context Groups Collection
```javascript
// Storage Key: 'context_groups'
{
  [contextId: string]: {
    id: string,                    // UUID v4
    name: string,                  // Context name
    description: string,           // Context description
    itemIds: string[],             // Associated text item IDs
    createdAt: number,             // Creation timestamp
    lastUpdated: number,           // Last modification timestamp
    syncStatus: 'local' | 'synced' | 'conflict' | 'pending',
    deviceId: string,              // Device where created
    sharing: {
      isShared: boolean,
      shareId?: string,            // Public share identifier
      shareExpiry?: number,        // Share expiration timestamp
      collaborators?: string[]     // User IDs with access
    },
    metadata: {
      color?: string,              // UI color theme
      icon?: string,               // Display icon
      autoGenerated: boolean,      // System vs user created
      mergedFrom?: string[]        // IDs of merged contexts
    }
  }
}
```

#### User Settings
```javascript
// Storage Key: 'user_settings'
{
  version: string,                 // Schema version
  preferences: {
    autoDetectContext: boolean,    // Enable context detection
    maxStorageItems: number,       // Storage limit
    exportFormat: 'json' | 'csv' | 'markdown',
    theme: 'light' | 'dark' | 'auto',
    syncEnabled: boolean,          // Cloud sync toggle
    autoSync: boolean,             // Automatic sync
    shareByDefault: boolean,       // Default sharing preference
    highlightColor: string,        // Text highlight color
    highlightDuration: number      // Highlight duration (ms)
  },
  account?: {
    userId: string,                // User ID (when signed in)
    email: string,                 // User email
    displayName?: string,          // Display name
    lastSyncTimestamp: number,     // Last successful sync
    syncConflicts: number          // Count of unresolved conflicts
  }
}
```

### Cloud Database Schema (PostgreSQL)

#### Users Table
```sql
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    display_name VARCHAR(100),
    password_hash VARCHAR(255),
    oauth_provider VARCHAR(50),
    oauth_id VARCHAR(100),
    email_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    last_login TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE,
    subscription_tier VARCHAR(50) DEFAULT 'free',
    storage_quota_mb INTEGER DEFAULT 100
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_oauth ON users(oauth_provider, oauth_id);
```

#### Devices Table
```sql
CREATE TABLE user_devices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    device_id VARCHAR(100) NOT NULL,
    device_name VARCHAR(100),
    platform VARCHAR(50),
    browser VARCHAR(50),
    last_seen TIMESTAMP DEFAULT NOW(),
    created_at TIMESTAMP DEFAULT NOW(),
    is_active BOOLEAN DEFAULT TRUE
);

CREATE INDEX idx_devices_user_id ON user_devices(user_id);
CREATE UNIQUE INDEX idx_devices_user_device ON user_devices(user_id, device_id);
```

#### Saved Texts Table
```sql
CREATE TABLE saved_texts (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    device_id VARCHAR(100),
    text_content TEXT NOT NULL,
    url TEXT NOT NULL,
    page_title VARCHAR(500),
    detected_context VARCHAR(200),
    manual_context VARCHAR(200),
    context_confidence DECIMAL(3,2),
    tags TEXT[], -- PostgreSQL array
    domain VARCHAR(255),
    scroll_position INTEGER,
    xpath TEXT,
    surrounding_text TEXT,
    page_metadata JSONB,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    deleted_at TIMESTAMP,
    sync_version INTEGER DEFAULT 1,
    is_shared BOOLEAN DEFAULT FALSE,
    share_id VARCHAR(50) UNIQUE,
    share_expires_at TIMESTAMP
);

CREATE INDEX idx_texts_user_id ON saved_texts(user_id);
CREATE INDEX idx_texts_domain ON saved_texts(domain);
CREATE INDEX idx_texts_created_at ON saved_texts(created_at DESC);
CREATE INDEX idx_texts_share_id ON saved_texts(share_id) WHERE share_id IS NOT NULL;
CREATE INDEX idx_texts_search ON saved_texts USING gin(to_tsvector('english', text_content || ' ' || page_title));
```

#### Context Groups Table
```sql
CREATE TABLE context_groups (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    color VARCHAR(20),
    icon VARCHAR(50),
    is_auto_generated BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    deleted_at TIMESTAMP,
    sync_version INTEGER DEFAULT 1,
    is_shared BOOLEAN DEFAULT FALSE,
    share_id VARCHAR(50) UNIQUE,
    share_expires_at TIMESTAMP
);

CREATE INDEX idx_contexts_user_id ON context_groups(user_id);
CREATE INDEX idx_contexts_share_id ON context_groups(share_id) WHERE share_id IS NOT NULL;
```

#### Text-Context Associations
```sql
CREATE TABLE text_context_associations (
    text_id UUID REFERENCES saved_texts(id) ON DELETE CASCADE,
    context_id UUID REFERENCES context_groups(id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT NOW(),
    PRIMARY KEY (text_id, context_id)
);
```

#### Sync Operations Log
```sql
CREATE TABLE sync_operations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    device_id VARCHAR(100),
    operation_type VARCHAR(50) NOT NULL, -- 'create', 'update', 'delete', 'sync'
    entity_type VARCHAR(50) NOT NULL,    -- 'text', 'context', 'settings'
    entity_id UUID,
    sync_version INTEGER,
    conflict_data JSONB,
    resolved BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_sync_user_device ON sync_operations(user_id, device_id);
CREATE INDEX idx_sync_unresolved ON sync_operations(user_id) WHERE NOT resolved;
```

## API Design

### Authentication API

#### POST /auth/register
```json
Request:
{
  "email": "user@example.com",
  "password": "securePassword123",
  "displayName": "John Doe"
}

Response:
{
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "displayName": "John Doe",
    "createdAt": "2024-01-15T10:30:00Z"
  },
  "tokens": {
    "accessToken": "jwt_token",
    "refreshToken": "refresh_token",
    "expiresIn": 3600
  }
}
```

#### POST /auth/login
```json
Request:
{
  "email": "user@example.com",
  "password": "securePassword123"
}

Response:
{
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "displayName": "John Doe",
    "lastLogin": "2024-01-15T10:30:00Z"
  },
  "tokens": {
    "accessToken": "jwt_token",
    "refreshToken": "refresh_token",
    "expiresIn": 3600
  }
}
```

#### POST /auth/oauth/google
```json
Request:
{
  "code": "google_auth_code",
  "redirectUri": "extension://extension-id/oauth"
}

Response:
{
  "user": { /* user object */ },
  "tokens": { /* token object */ }
}
```

### Sync API

#### GET /sync/status
```json
Response:
{
  "lastSyncTimestamp": "2024-01-15T10:30:00Z",
  "pendingOperations": 5,
  "conflicts": [
    {
      "entityType": "text",
      "entityId": "uuid",
      "conflictType": "concurrent_edit",
      "localVersion": 3,
      "serverVersion": 4
    }
  ],
  "storageUsed": {
    "texts": 150,
    "contexts": 12,
    "sizeMB": 45.2
  }
}
```

#### POST /sync/push
```json
Request:
{
  "operations": [
    {
      "type": "create",
      "entityType": "text",
      "entity": { /* saved text object */ },
      "timestamp": "2024-01-15T10:30:00Z",
      "deviceId": "device-uuid"
    },
    {
      "type": "update",
      "entityType": "context",
      "entityId": "uuid",
      "changes": { "name": "New Context Name" },
      "version": 2,
      "timestamp": "2024-01-15T10:35:00Z"
    }
  ]
}

Response:
{
  "processed": 2,
  "conflicts": [],
  "serverTimestamp": "2024-01-15T10:36:00Z"
}
```

#### GET /sync/pull?since=timestamp
```json
Response:
{
  "operations": [
    {
      "type": "update",
      "entityType": "text",
      "entity": { /* complete text object */ },
      "timestamp": "2024-01-15T10:32:00Z",
      "deviceId": "other-device-uuid"
    }
  ],
  "serverTimestamp": "2024-01-15T10:36:00Z",
  "hasMore": false
}
```

### Data API

#### GET /texts?limit=50&offset=0&search=query
```json
Response:
{
  "texts": [
    {
      "id": "uuid",
      "text": "Selected text content...",
      "url": "https://example.com/page",
      "title": "Page Title",
      "context": {
        "detected": "Programming",
        "manual": "JavaScript Tutorial"
      },
      "tags": ["javascript", "tutorial"],
      "createdAt": "2024-01-15T10:30:00Z",
      "metadata": { /* metadata object */ }
    }
  ],
  "totalCount": 150,
  "hasMore": true
}
```

#### POST /texts
```json
Request:
{
  "text": "Selected text content...",
  "url": "https://example.com/page",
  "title": "Page Title",
  "context": {
    "detected": "Programming",
    "confidence": 0.85
  },
  "metadata": { /* metadata object */ }
}

Response:
{
  "id": "uuid",
  "createdAt": "2024-01-15T10:30:00Z",
  "syncVersion": 1
}
```

#### PUT /texts/:id
```json
Request:
{
  "context": {
    "manual": "Updated context"
  },
  "tags": ["updated", "tags"]
}

Response:
{
  "updatedAt": "2024-01-15T10:35:00Z",
  "syncVersion": 2
}
```

#### DELETE /texts/:id
```json
Response:
{
  "deletedAt": "2024-01-15T10:40:00Z"
}
```

### Sharing API

#### POST /share/texts/:id
```json
Request:
{
  "expiresIn": 86400, // seconds (24 hours)
  "password": "optional_password"
}

Response:
{
  "shareId": "abc123def456",
  "shareUrl": "https://share.webtextmanager.com/t/abc123def456",
  "expiresAt": "2024-01-16T10:30:00Z"
}
```

#### GET /share/t/:shareId
```json
Response:
{
  "text": "Shared text content...",
  "url": "https://example.com/page",
  "title": "Page Title",
  "context": {
    "detected": "Programming"
  },
  "metadata": {
    "domain": "example.com",
    "sharedAt": "2024-01-15T10:30:00Z",
    "sharedBy": "Anonymous" // or display name if user allows
  }
}
```

### Analytics API (Internal)

#### POST /analytics/events
```json
Request:
{
  "events": [
    {
      "type": "text_saved",
      "userId": "uuid",
      "metadata": {
        "domain": "example.com",
        "contextDetected": true,
        "contextConfidence": 0.85
      },
      "timestamp": "2024-01-15T10:30:00Z"
    }
  ]
}
```

## Tech Stack

### Browser Extension (Frontend)
- **Language**: TypeScript 4.9+
- **Build Tool**: Webpack 5 with TypeScript loader
- **Testing**: Jest + @testing-library/dom
- **Linting**: ESLint + Prettier
- **Package Manager**: npm or yarn

#### Dependencies
```json
{
  "devDependencies": {
    "typescript": "^4.9.0",
    "webpack": "^5.75.0",
    "jest": "^29.0.0",
    "@testing-library/dom": "^8.19.0",
    "eslint": "^8.28.0",
    "prettier": "^2.8.0"
  },
  "dependencies": {
    "uuid": "^9.0.0",
    "fuse.js": "^6.6.2", // For fuzzy search
    "dompurify": "^2.4.0" // For text sanitization
  }
}
```

### Backend API
- **Language**: Node.js 18+ with TypeScript
- **Framework**: Express.js 4.18+
- **Database**: PostgreSQL 14+
- **Cache**: Redis 7+
- **Authentication**: JWT with refresh tokens
- **File Storage**: AWS S3 or Google Cloud Storage
- **Hosting**: Docker containers on AWS ECS/Google Cloud Run

#### Core Dependencies
```json
{
  "dependencies": {
    "express": "^4.18.0",
    "postgresql": "^3.4.0",
    "redis": "^4.5.0",
    "jsonwebtoken": "^8.5.1",
    "bcrypt": "^5.1.0",
    "helmet": "^6.0.0",
    "cors": "^2.8.5",
    "express-rate-limit": "^6.6.0",
    "joi": "^17.7.0", // Request validation
    "winston": "^3.8.0", // Logging
    "@aws-sdk/client-s3": "^3.0.0"
  },
  "devDependencies": {
    "@types/express": "^4.17.0",
    "supertest": "^6.3.0",
    "jest": "^29.0.0"
  }
}
```

### Infrastructure
- **Container**: Docker with multi-stage builds
- **Orchestration**: Kubernetes or AWS ECS
- **Load Balancer**: AWS ALB or Google Cloud Load Balancer
- **CDN**: CloudFlare for static assets and API caching
- **Monitoring**: Prometheus + Grafana or AWS CloudWatch
- **Error Tracking**: Sentry
- **CI/CD**: GitHub Actions or GitLab CI

### Development Tools
- **Version Control**: Git with conventional commits
- **API Documentation**: OpenAPI 3.0 with Swagger UI
- **Database Migrations**: node-pg-migrate
- **Testing**: Jest (unit), Playwright (E2E)
- **Code Quality**: SonarQube or CodeClimate

### Security Stack
- **HTTPS**: TLS 1.3 everywhere
- **Authentication**: OAuth 2.0 + PKCE for extension
- **Encryption**: AES-256-GCM for data at rest
- **Transport**: End-to-end encryption for sensitive data
- **Secrets Management**: AWS Secrets Manager or HashiCorp Vault
- **Security Headers**: Helmet.js with strict CSP

## Performance & Scalability

### Extension Performance
- **Bundle Size**: <500KB total extension size
- **Memory Usage**: <50MB RAM footprint
- **Local Storage**: Efficient indexing for 10,000+ items
- **Search Performance**: <100ms for full-text search

### Backend Performance
- **Response Time**: <200ms p95 for API calls
- **Throughput**: 1000+ requests/second per instance
- **Database**: Query optimization with proper indexes
- **Caching**: Redis for frequently accessed data

### Scalability Targets
- **Users**: 100,000+ registered users
- **Data**: 10M+ saved texts across all users
- **Sync**: Handle 10,000 concurrent sync operations
- **Storage**: Horizontally scalable with sharding

## Deployment Architecture

### Production Environment
```
Internet
    │
    ▼
[CloudFlare CDN]
    │
    ▼
[Load Balancer]
    │
    ├──▶ [API Server 1] ──┐
    ├──▶ [API Server 2] ──┤
    └──▶ [API Server N] ──┤
                          │
                          ▼
              [Database Cluster]
                     │
                     ├──▶ [PostgreSQL Primary]
                     ├──▶ [PostgreSQL Replica 1]
                     └──▶ [PostgreSQL Replica 2]
                     │
                     ▼
                [Redis Cache Cluster]
                     │
                     ├──▶ [Redis Master]
                     └──▶ [Redis Replica]
```

### Monitoring & Observability
- **Metrics**: Application and infrastructure metrics
- **Logging**: Centralized logging with structured logs
- **Tracing**: Distributed tracing for request flows
- **Alerting**: PagerDuty integration for critical issues
- **Health Checks**: Kubernetes readiness/liveness probes

This architecture provides a solid foundation for building a scalable, secure, and performant web text management system that can grow from a simple local extension to a full-featured cloud platform with millions of users.