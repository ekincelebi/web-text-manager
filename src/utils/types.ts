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

export interface StorageData {
  saved_texts: Record<string, SavedTextItem>;
  user_settings: AppSettings;
}

export interface MessagePayload {
  action: string;
  data?: any;
  id?: string;
  textData?: SavedTextItem;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
}