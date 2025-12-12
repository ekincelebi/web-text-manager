import { SavedTextItem, AppSettings } from '../utils/types';
import { v4 as uuidv4 } from 'uuid';

export class StorageManager {
  private static readonly TEXTS_KEY = 'saved_texts';
  private static readonly SETTINGS_KEY = 'user_settings';
  
  static async saveText(textData: Omit<SavedTextItem, 'id' | 'timestamp' | 'lastModified'>): Promise<string> {
    console.log('StorageManager: saveText called with:', {
      hasText: !!textData.text,
      textLength: textData.text?.length || 0,
      hasUrl: !!textData.url,
      hasTitle: !!textData.title,
      hasContext: !!textData.context,
      hasMetadata: !!textData.metadata
    });
    
    try {
      // Validate required fields
      if (!textData.text || !textData.url || !textData.title) {
        throw new Error('Missing required fields: text, url, or title');
      }
      
      if (textData.text.length === 0) {
        throw new Error('Text content cannot be empty');
      }
      
      const id = uuidv4();
      const now = Date.now();
      
      const item: SavedTextItem = {
        ...textData,
        id,
        timestamp: now,
        lastModified: now
      };
      
      console.log('StorageManager: Created item with ID:', id);
      
      const texts = await this.getAllTexts();
      console.log('StorageManager: Current texts count:', Object.keys(texts).length);
      
      texts[id] = item;
      
      // Check storage limits
      const settings = await this.getSettings();
      await this.enforceStorageLimit(texts, settings.maxStorageItems);
      
      console.log('StorageManager: Saving to chrome.storage.local...');
      await chrome.storage.local.set({ [this.TEXTS_KEY]: texts });
      
      console.log('StorageManager: Successfully saved text with ID:', id);
      return id;
    } catch (error) {
      console.error('StorageManager: Failed to save text:', error);
      
      if (error instanceof Error) {
        throw error; // Re-throw known errors
      } else {
        throw new Error(`Storage save failed: ${String(error)}`);
      }
    }
  }
  
  static async getAllTexts(): Promise<Record<string, SavedTextItem>> {
    try {
      const result = await chrome.storage.local.get(this.TEXTS_KEY);
      return result[this.TEXTS_KEY] || {};
    } catch (error) {
      console.error('Failed to retrieve texts:', error);
      return {};
    }
  }
  
  static async getText(id: string): Promise<SavedTextItem | null> {
    try {
      const texts = await this.getAllTexts();
      return texts[id] || null;
    } catch (error) {
      console.error('Failed to retrieve text:', error);
      return null;
    }
  }
  
  static async updateText(id: string, updates: Partial<SavedTextItem>): Promise<boolean> {
    try {
      const texts = await this.getAllTexts();
      if (!texts[id]) {
        return false;
      }
      
      texts[id] = {
        ...texts[id],
        ...updates,
        lastModified: Date.now()
      };
      
      await chrome.storage.local.set({ [this.TEXTS_KEY]: texts });
      return true;
    } catch (error) {
      console.error('Failed to update text:', error);
      return false;
    }
  }
  
  static async deleteText(id: string): Promise<boolean> {
    try {
      const texts = await this.getAllTexts();
      if (!texts[id]) {
        return false;
      }
      
      delete texts[id];
      await chrome.storage.local.set({ [this.TEXTS_KEY]: texts });
      return true;
    } catch (error) {
      console.error('Failed to delete text:', error);
      return false;
    }
  }
  
  static async getSettings(): Promise<AppSettings> {
    try {
      const result = await chrome.storage.local.get(this.SETTINGS_KEY);
      return result[this.SETTINGS_KEY] || {
        version: '1.0.0',
        autoDetectContext: true,
        maxStorageItems: 1000,
        exportFormat: 'json'
      };
    } catch (error) {
      console.error('Failed to retrieve settings:', error);
      return {
        version: '1.0.0',
        autoDetectContext: true,
        maxStorageItems: 1000,
        exportFormat: 'json'
      };
    }
  }
  
  static async updateSettings(settings: Partial<AppSettings>): Promise<boolean> {
    try {
      const current = await this.getSettings();
      const updated = { ...current, ...settings };
      await chrome.storage.local.set({ [this.SETTINGS_KEY]: updated });
      return true;
    } catch (error) {
      console.error('Failed to update settings:', error);
      return false;
    }
  }
  
  static async getStorageInfo(): Promise<{ used: number; quota: number; percentage: number }> {
    try {
      const usage = await chrome.storage.local.getBytesInUse();
      const quota = chrome.storage.local.QUOTA_BYTES || 10485760; // 10MB default
      return {
        used: usage,
        quota,
        percentage: Math.round((usage / quota) * 100)
      };
    } catch (error) {
      console.error('Failed to get storage info:', error);
      return { used: 0, quota: 10485760, percentage: 0 };
    }
  }
  
  static async exportData(): Promise<any> {
    try {
      const texts = await this.getAllTexts();
      const settings = await this.getSettings();
      
      return {
        version: '1.0.0',
        exportedAt: new Date().toISOString(),
        settings,
        texts: Object.values(texts)
      };
    } catch (error) {
      console.error('Failed to export data:', error);
      throw new Error('Failed to export data');
    }
  }
  
  static async importData(data: any): Promise<{ imported: number; skipped: number }> {
    try {
      if (!data.texts || !Array.isArray(data.texts)) {
        throw new Error('Invalid data format');
      }
      
      const existingTexts = await this.getAllTexts();
      let imported = 0;
      let skipped = 0;
      
      for (const textData of data.texts) {
        if (textData.text && textData.url && textData.title && !existingTexts[textData.id]) {
          existingTexts[textData.id] = {
            ...textData,
            lastModified: Date.now()
          };
          imported++;
        } else {
          skipped++;
        }
      }
      
      await chrome.storage.local.set({ [this.TEXTS_KEY]: existingTexts });
      
      // Update settings if provided
      if (data.settings) {
        await this.updateSettings(data.settings);
      }
      
      return { imported, skipped };
    } catch (error) {
      console.error('Failed to import data:', error);
      throw new Error('Failed to import data');
    }
  }
  
  private static async enforceStorageLimit(texts: Record<string, SavedTextItem>, maxItems: number): Promise<void> {
    const textArray = Object.values(texts);
    
    if (textArray.length > maxItems) {
      // Sort by timestamp and keep only the most recent items
      textArray.sort((a, b) => b.timestamp - a.timestamp);
      const toKeep = textArray.slice(0, maxItems);
      
      // Rebuild the texts object with only items to keep
      const newTexts: Record<string, SavedTextItem> = {};
      toKeep.forEach(text => {
        newTexts[text.id] = text;
      });
      
      await chrome.storage.local.set({ [this.TEXTS_KEY]: newTexts });
    }
  }
}