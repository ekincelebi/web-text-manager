import { StorageManager } from './storage-manager';
import { MessagePayload, ApiResponse } from '../utils/types';

class BackgroundService {
  constructor() {
    this.init();
  }
  
  private init() {
    // Create context menu on installation
    chrome.runtime.onInstalled.addListener(() => {
      this.createContextMenu();
      console.log('Web Text Manager extension installed');
    });
    
    // Handle context menu clicks
    chrome.contextMenus.onClicked.addListener(this.handleContextMenuClick.bind(this));
    
    // Handle messages from content scripts and popup/dashboard
    chrome.runtime.onMessage.addListener(this.handleMessage.bind(this));
    
    // Handle tab updates for context menu state
    chrome.tabs.onUpdated.addListener(this.handleTabUpdate.bind(this));
  }
  
  private createContextMenu() {
    try {
      chrome.contextMenus.removeAll(() => {
        chrome.contextMenus.create({
          id: 'saveText',
          title: 'Save Text',
          contexts: ['selection'],
          documentUrlPatterns: ['http://*/*', 'https://*/*']
        });
      });
    } catch (error) {
      console.error('Failed to create context menu:', error);
    }
  }
  
  private async handleContextMenuClick(info: chrome.contextMenus.OnClickData, tab?: chrome.tabs.Tab) {
    if (info.menuItemId === 'saveText' && tab?.id) {
      try {
        // Send message to content script to save selected text
        await chrome.tabs.sendMessage(tab.id, { 
          action: 'saveSelectedText',
          selectionText: info.selectionText 
        });
      } catch (error) {
        console.error('Failed to send message to content script:', error);
      }
    }
  }
  
  private handleMessage(
    message: MessagePayload, 
    sender: chrome.runtime.MessageSender, 
    sendResponse: (response: ApiResponse) => void
  ) {
    console.log('Background: Received message:', message.action, 'from', sender.tab?.url);
    
    // Handle async operations properly
    (async () => {
      try {
        switch (message.action) {
          case 'saveText':
            await this.handleSaveText(message, sendResponse);
            break;
            
          case 'getAllTexts':
            await this.handleGetAllTexts(sendResponse);
            break;
            
          case 'getText':
            await this.handleGetText(message, sendResponse);
            break;
            
          case 'deleteText':
            await this.handleDeleteText(message, sendResponse);
            break;
            
          case 'updateText':
            await this.handleUpdateText(message, sendResponse);
            break;
            
          case 'getSettings':
            await this.handleGetSettings(sendResponse);
            break;
            
          case 'updateSettings':
            await this.handleUpdateSettings(message, sendResponse);
            break;
            
          case 'exportData':
            await this.handleExportData(sendResponse);
            break;
            
          case 'importData':
            await this.handleImportData(message, sendResponse);
            break;
            
          case 'getStorageInfo':
            await this.handleGetStorageInfo(sendResponse);
            break;
            
          case 'highlightText':
            await this.handleHighlightText(message, sender);
            // No response needed for highlight
            return;
            
          default:
            sendResponse({ success: false, error: 'Unknown action' });
        }
      } catch (error) {
        console.error('Error handling message:', error);
        sendResponse({ success: false, error: error instanceof Error ? error.message : 'Unknown error' });
      }
    })();
    
    return true; // Keep message channel open for async response
  }
  
  private async handleSaveText(message: MessagePayload, sendResponse: (response: ApiResponse) => void) {
    console.log('Background: Received saveText request', message.data ? 'with data' : 'NO DATA');
    
    try {
      if (!message.data) {
        console.error('Background: No data provided for saveText');
        sendResponse({ success: false, error: 'No text data provided' });
        return;
      }
      
      console.log('Background: Attempting to save text:', {
        textLength: message.data.text?.length || 0,
        url: message.data.url,
        hasContext: !!message.data.context
      });
      
      const textId = await StorageManager.saveText(message.data);
      console.log('Background: Text saved successfully with ID:', textId);
      
      sendResponse({ success: true, data: { id: textId } });
      
      // Show notification
      this.showNotification('Text saved successfully', `Context: ${message.data.context?.detected || 'General'}`);
    } catch (error) {
      console.error('Background: Failed to save text:', error);
      const errorMessage = error instanceof Error ? error.message : `Unknown error: ${String(error)}`;
      sendResponse({ success: false, error: errorMessage });
    }
  }
  
  private async handleGetAllTexts(sendResponse: (response: ApiResponse) => void) {
    try {
      const texts = await StorageManager.getAllTexts();
      sendResponse({ success: true, data: texts });
    } catch (error) {
      sendResponse({ success: false, error: error instanceof Error ? error.message : 'Unknown error' });
    }
  }
  
  private async handleGetText(message: MessagePayload, sendResponse: (response: ApiResponse) => void) {
    try {
      const text = await StorageManager.getText(message.id!);
      sendResponse({ success: true, data: text });
    } catch (error) {
      sendResponse({ success: false, error: error instanceof Error ? error.message : 'Unknown error' });
    }
  }
  
  private async handleDeleteText(message: MessagePayload, sendResponse: (response: ApiResponse) => void) {
    try {
      const success = await StorageManager.deleteText(message.id!);
      sendResponse({ success, data: { deleted: success } });
    } catch (error) {
      sendResponse({ success: false, error: error instanceof Error ? error.message : 'Unknown error' });
    }
  }
  
  private async handleUpdateText(message: MessagePayload, sendResponse: (response: ApiResponse) => void) {
    try {
      const success = await StorageManager.updateText(message.id!, message.data);
      sendResponse({ success, data: { updated: success } });
    } catch (error) {
      sendResponse({ success: false, error: error instanceof Error ? error.message : 'Unknown error' });
    }
  }
  
  private async handleGetSettings(sendResponse: (response: ApiResponse) => void) {
    try {
      const settings = await StorageManager.getSettings();
      sendResponse({ success: true, data: settings });
    } catch (error) {
      sendResponse({ success: false, error: error instanceof Error ? error.message : 'Unknown error' });
    }
  }
  
  private async handleUpdateSettings(message: MessagePayload, sendResponse: (response: ApiResponse) => void) {
    try {
      const success = await StorageManager.updateSettings(message.data);
      sendResponse({ success, data: { updated: success } });
    } catch (error) {
      sendResponse({ success: false, error: error instanceof Error ? error.message : 'Unknown error' });
    }
  }
  
  private async handleExportData(sendResponse: (response: ApiResponse) => void) {
    try {
      const data = await StorageManager.exportData();
      sendResponse({ success: true, data });
    } catch (error) {
      sendResponse({ success: false, error: error instanceof Error ? error.message : 'Unknown error' });
    }
  }
  
  private async handleImportData(message: MessagePayload, sendResponse: (response: ApiResponse) => void) {
    try {
      const result = await StorageManager.importData(message.data);
      sendResponse({ success: true, data: result });
    } catch (error) {
      sendResponse({ success: false, error: error instanceof Error ? error.message : 'Unknown error' });
    }
  }
  
  private async handleGetStorageInfo(sendResponse: (response: ApiResponse) => void) {
    try {
      const info = await StorageManager.getStorageInfo();
      sendResponse({ success: true, data: info });
    } catch (error) {
      sendResponse({ success: false, error: error instanceof Error ? error.message : 'Unknown error' });
    }
  }
  
  private async handleHighlightText(message: MessagePayload, sender: chrome.runtime.MessageSender) {
    if (message.textData && sender.tab?.id) {
      try {
        await chrome.tabs.sendMessage(sender.tab.id, {
          action: 'highlightText',
          textData: message.textData
        });
      } catch (error) {
        console.error('Failed to send highlight message:', error);
      }
    }
  }
  
  private handleTabUpdate(tabId: number, changeInfo: any, tab: chrome.tabs.Tab) {
    if (changeInfo.status === 'complete' && tab.url) {
      // Refresh context menu state if needed
      this.updateContextMenuState(tab);
    }
  }
  
  private updateContextMenuState(tab: chrome.tabs.Tab) {
    // Context menu is automatically managed by Chrome based on selection
    // This method can be used for future enhancements like domain-specific menus
  }
  
  private showNotification(title: string, message: string) {
    try {
      chrome.notifications?.create({
        type: 'basic',
        iconUrl: 'icons/icon48.png',
        title,
        message
      });
    } catch (error) {
      console.log('Notifications not available, using console log:', title, message);
    }
  }
}

// Initialize the background service
new BackgroundService();