import { SavedTextItem } from '../utils/types';
import DOMPurify from 'dompurify';

class TextCaptureService {
  private selectedText: string = '';
  private selectionRange: Range | null = null;
  private isProcessing: boolean = false;
  
  constructor() {
    this.init();
  }
  
  private init() {
    // Listen for selection changes
    document.addEventListener('selectionchange', this.handleSelectionChange.bind(this));
    
    // Listen for messages from background script
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.action === 'saveSelectedText') {
        this.saveCurrentSelection();
      }
      
      if (message.action === 'highlightText') {
        this.highlightText(message.textData);
      }
      
      return true;
    });
    
    console.log('Web Text Manager content script initialized');
  }
  
  private handleSelectionChange() {
    const selection = window.getSelection();
    if (selection && selection.toString().trim().length > 10) {
      this.selectedText = selection.toString().trim();
      this.selectionRange = selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
    } else {
      this.selectedText = '';
      this.selectionRange = null;
    }
  }
  
  private async saveCurrentSelection() {
    if (this.isProcessing) {
      console.log('Cannot save: already processing');
      this.showError('Please wait, already processing...');
      return;
    }

    if (!this.selectedText || !this.selectionRange) {
      console.log('Cannot save: no selection', { 
        hasText: !!this.selectedText, 
        textLength: this.selectedText?.length || 0,
        hasRange: !!this.selectionRange 
      });
      this.showError('No text selected or selection lost. Please try again.');
      return;
    }
    
    console.log('Starting save process for:', this.selectedText.substring(0, 50) + '...');
    this.isProcessing = true;
    
    try {
      const textData = this.extractTextData();
      console.log('Extracted text data:', {
        textLength: textData.text.length,
        url: textData.url,
        domain: textData.metadata.domain,
        context: textData.context.detected
      });
      
      // Send to background script for storage
      console.log('Sending message to background script...');
      const response = await new Promise<any>((resolve) => {
        const timeout = setTimeout(() => {
          console.error('Message timeout - service worker may have stopped');
          resolve({ success: false, error: 'Service worker timeout - please try again' });
        }, 10000); // 10 second timeout
        
        chrome.runtime.sendMessage({
          action: 'saveText',
          data: textData
        }, (response) => {
          clearTimeout(timeout);
          
          if (chrome.runtime.lastError) {
            console.error('Runtime error:', chrome.runtime.lastError);
            resolve({ success: false, error: chrome.runtime.lastError.message });
          } else if (!response) {
            console.error('No response received from background script');
            resolve({ success: false, error: 'No response from background script' });
          } else {
            resolve(response);
          }
        });
      });
      
      console.log('Background response:', response);
      
      if (response && response.success) {
        this.showSaveConfirmation(textData.context.detected);
        console.log('Text saved successfully with ID:', response.data?.id);
      } else {
        const errorMsg = response?.error || 'No response from background script';
        console.error('Save failed:', errorMsg);
        this.showError(`Failed to save: ${errorMsg}`);
      }
    } catch (error) {
      console.error('Failed to save text:', error);
      this.showError(`Save error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      this.isProcessing = false;
    }
  }
  
  private extractTextData(): Omit<SavedTextItem, 'id' | 'timestamp' | 'lastModified'> {
    const range = this.selectionRange!;
    const sanitizedText = DOMPurify.sanitize(this.selectedText, { ALLOWED_TAGS: [] });
    
    return {
      text: sanitizedText,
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
    const domain = window.location.hostname.toLowerCase();
    const url = window.location.href.toLowerCase();
    
    // Programming and development
    if (domain.includes('github.com') || 
        domain.includes('stackoverflow.com') || 
        domain.includes('developer.mozilla.org') ||
        title.includes('code') || 
        title.includes('programming') ||
        title.includes('javascript') ||
        title.includes('python') ||
        title.includes('api')) {
      return 'Programming';
    }
    
    // Documentation
    if (domain.includes('docs.') ||
        title.includes('documentation') ||
        title.includes('guide') ||
        title.includes('manual') ||
        url.includes('/docs/')) {
      return 'Documentation';
    }
    
    // News and articles
    if (domain.includes('news') ||
        domain.includes('cnn.com') ||
        domain.includes('bbc.com') ||
        domain.includes('reuters.com') ||
        title.includes('news') ||
        title.includes('article')) {
      return 'News';
    }
    
    // Education and tutorials
    if (title.includes('tutorial') || 
        title.includes('how to') ||
        title.includes('learn') ||
        title.includes('course') ||
        domain.includes('edu') ||
        domain.includes('coursera') ||
        domain.includes('udemy')) {
      return 'Tutorial';
    }
    
    // Research and academic
    if (domain.includes('arxiv') ||
        domain.includes('scholar.google') ||
        domain.includes('researchgate') ||
        title.includes('research') ||
        title.includes('paper') ||
        title.includes('study')) {
      return 'Research';
    }
    
    // Social media and discussions
    if (domain.includes('reddit.com')) {
      // More specific Reddit context detection
      if (url.includes('/r/programming') || url.includes('/r/coding') || 
          url.includes('/r/javascript') || url.includes('/r/webdev')) {
        return 'Programming';
      }
      return 'Social';
    }
    
    if (domain.includes('twitter.com') ||
        domain.includes('linkedin.com') ||
        domain.includes('facebook.com')) {
      return 'Social';
    }
    
    return 'General';
  }
  
  private generateXPath(element: Node): string {
    try {
      if (element.nodeType === Node.TEXT_NODE) {
        element = element.parentNode!;
      }
      
      if (!element || element.nodeType !== Node.ELEMENT_NODE) {
        console.warn('Invalid element for XPath generation');
        return '/html/body';
      }
      
      const parts: string[] = [];
      let current = element as Element;
      let depth = 0;
      
      while (current && current.nodeType === Node.ELEMENT_NODE && depth < 10) {
        let tagName = current.tagName.toLowerCase();
        let index = 1;
        
        // Count preceding siblings with the same tag name
        let sibling = current.previousSibling;
        while (sibling) {
          if (sibling.nodeType === Node.ELEMENT_NODE && 
              (sibling as Element).tagName.toLowerCase() === tagName) {
            index++;
          }
          sibling = sibling.previousSibling;
        }
        
        // Add ID or class for more reliable targeting
        let selector = `${tagName}[${index}]`;
        if (current.id) {
          selector = `${tagName}[@id="${current.id}"]`;
        }
        
        parts.unshift(selector);
        current = current.parentNode as Element;
        depth++;
        
        // Stop at body or html to avoid overly long XPaths
        if (tagName === 'body' || tagName === 'html') {
          break;
        }
      }
      
      return parts.length > 0 ? '/' + parts.join('/') : '/html/body';
    } catch (error) {
      console.warn('XPath generation failed:', error);
      return '/html/body';
    }
  }
  
  private getSurroundingText(range: Range): string {
    try {
      const container = range.commonAncestorContainer;
      let textContent = '';
      
      if (container.nodeType === Node.TEXT_NODE) {
        textContent = container.textContent || '';
      } else if (container.nodeType === Node.ELEMENT_NODE) {
        textContent = (container as Element).textContent || '';
      }
      
      // Fallback: try to get text from parent elements if no text found
      if (!textContent && container.parentNode) {
        textContent = container.parentNode.textContent || '';
      }
      
      if (!textContent) {
        console.warn('No text content found for surrounding text');
        return this.selectedText.substring(0, 200); // Return selected text as fallback
      }
      
      const selectedText = range.toString();
      const selectionIndex = textContent.indexOf(selectedText);
      
      if (selectionIndex === -1) {
        // If can't find selection in container, return truncated container text
        console.warn('Selected text not found in container, using container text');
        return textContent.substring(0, 200).trim();
      }
      
      const startIndex = Math.max(0, selectionIndex - 100);
      const endIndex = Math.min(textContent.length, selectionIndex + selectedText.length + 100);
      
      return textContent.substring(startIndex, endIndex).trim();
    } catch (error) {
      console.warn('Failed to get surrounding text:', error);
      // Return selected text as ultimate fallback
      return this.selectedText.substring(0, 200);
    }
  }
  
  private extractHeadings(): string[] {
    const headings = document.querySelectorAll('h1, h2, h3, h4, h5, h6');
    return Array.from(headings)
      .map(h => h.textContent?.trim())
      .filter(h => h && h.length > 0)
      .slice(0, 10); // Limit to first 10 headings
  }
  
  private detectContentType(): string {
    // Check for article markers
    if (document.querySelector('article, [role="article"]')) {
      return 'article';
    }
    
    // Check for documentation patterns
    if (document.querySelector('.documentation, .docs, .api-docs') ||
        document.title.toLowerCase().includes('docs')) {
      return 'documentation';
    }
    
    // Check for news patterns
    if (document.querySelector('.news, .article, .post') ||
        document.querySelector('meta[property="og:type"][content="article"]')) {
      return 'news';
    }
    
    // Check for forum/discussion patterns
    if (document.querySelector('.forum, .discussion, .thread, .comment')) {
      return 'forum';
    }
    
    // Check for shopping/product pages
    if (document.querySelector('.product, .price, .cart') ||
        document.querySelector('meta[property="product:price"]')) {
      return 'product';
    }
    
    return 'webpage';
  }
  
  private showSaveConfirmation(context: string) {
    // Remove any existing notifications
    const existing = document.querySelector('.wtm-notification');
    if (existing) {
      existing.remove();
    }
    
    const notification = document.createElement('div');
    notification.className = 'wtm-notification';
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: #4CAF50;
      color: white;
      padding: 12px 20px;
      border-radius: 6px;
      z-index: 10000;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 14px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      animation: wtm-slide-in 0.3s ease-out;
      max-width: 300px;
    `;
    
    // Add animation keyframes
    if (!document.querySelector('#wtm-styles')) {
      const style = document.createElement('style');
      style.id = 'wtm-styles';
      style.textContent = `
        @keyframes wtm-slide-in {
          from {
            transform: translateX(100%);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }
        @keyframes wtm-fade-out {
          from {
            opacity: 1;
          }
          to {
            opacity: 0;
          }
        }
      `;
      document.head.appendChild(style);
    }
    
    notification.innerHTML = `
      <div style="font-weight: 500; margin-bottom: 4px;">✓ Text saved successfully</div>
      <div style="font-size: 12px; opacity: 0.9;">Context: ${context}</div>
    `;
    
    document.body.appendChild(notification);
    
    // Auto-remove after 3 seconds
    setTimeout(() => {
      notification.style.animation = 'wtm-fade-out 0.3s ease-out';
      setTimeout(() => {
        if (notification.parentNode) {
          notification.parentNode.removeChild(notification);
        }
      }, 300);
    }, 3000);
  }
  
  private showError(message: string) {
    const notification = document.createElement('div');
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: #f44336;
      color: white;
      padding: 12px 20px;
      border-radius: 6px;
      z-index: 10000;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 14px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
    `;
    
    notification.textContent = `✗ ${message}`;
    document.body.appendChild(notification);
    
    setTimeout(() => {
      if (notification.parentNode) {
        notification.parentNode.removeChild(notification);
      }
    }, 3000);
  }
  
  private highlightText(textData: SavedTextItem) {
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
      NodeFilter.SHOW_TEXT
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
    const searchSubstring = searchText.substring(0, 100);
    const index = content.indexOf(searchSubstring);
    
    if (index !== -1) {
      try {
        const range = document.createRange();
        range.setStart(textNode, index);
        range.setEnd(textNode, Math.min(index + searchText.length, content.length));
        
        const highlight = document.createElement('span');
        highlight.className = 'wtm-highlight';
        highlight.style.cssText = `
          background-color: #fff59d !important;
          padding: 2px 4px !important;
          border-radius: 3px !important;
          box-shadow: 0 0 0 2px #f57f17 !important;
          transition: all 0.3s ease !important;
        `;
        
        range.surroundContents(highlight);
        
        // Auto-remove highlight after 5 seconds
        setTimeout(() => {
          if (highlight.parentNode) {
            const parent = highlight.parentNode;
            parent.insertBefore(document.createTextNode(highlight.textContent || ''), highlight);
            parent.removeChild(highlight);
            parent.normalize();
          }
        }, 5000);
        
      } catch (error) {
        console.warn('Failed to create highlight:', error);
      }
    }
  }
  
  private fallbackHighlight(searchText: string) {
    // Simple fallback using window.find
    if ((window as any).find && (window as any).find(searchText.substring(0, 100))) {
      setTimeout(() => {
        window.getSelection()?.removeAllRanges();
      }, 3000);
    }
  }
  
  private scrollToElement(element: Element, savedScrollPosition: number) {
    const rect = element.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    
    // Calculate target position accounting for saved scroll position
    const targetPosition = Math.max(0, savedScrollPosition + rect.top - (viewportHeight / 2));
    
    window.scrollTo({
      top: targetPosition,
      behavior: 'smooth'
    });
  }
}

// Initialize the text capture service
new TextCaptureService();