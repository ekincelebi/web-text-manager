import { SavedTextItem } from '../utils/types';
import Fuse from 'fuse.js';

class DashboardController {
  private texts: SavedTextItem[] = [];
  private filteredTexts: SavedTextItem[] = [];
  private searchQuery: string = '';
  private selectedContext: string = '';
  private sortOrder: string = 'newest';
  private fuse: Fuse<SavedTextItem> | null = null;
  private currentPage: number = 1;
  private itemsPerPage: number = 10;
  
  constructor() {
    this.init();
  }
  
  private async init() {
    try {
      await this.loadTexts();
      this.bindEvents();
      this.bindModalEvents();
      this.render();
    } catch (error) {
      console.error('Failed to initialize dashboard:', error);
      this.showError('Failed to load dashboard. Please refresh the page.');
    }
  }
  
  private async loadTexts() {
    try {
      const response = await chrome.runtime.sendMessage({ action: 'getAllTexts' });
      
      if (response.success && response.data) {
        this.texts = Object.values(response.data);
        this.initializeSearch();
        this.applyFilters();
        this.updateContextFilter();
      } else {
        throw new Error(response.error || 'Failed to load texts');
      }
    } catch (error) {
      console.error('Failed to load texts:', error);
      this.texts = [];
      this.filteredTexts = [];
    } finally {
      this.hideLoading();
    }
  }
  
  private initializeSearch() {
    // Initialize Fuse.js for fuzzy search
    if (this.texts.length > 0) {
      this.fuse = new Fuse(this.texts, {
        keys: [
          { name: 'text', weight: 0.4 },
          { name: 'title', weight: 0.3 },
          { name: 'context.detected', weight: 0.2 },
          { name: 'metadata.domain', weight: 0.1 }
        ],
        threshold: 0.4,
        includeScore: true
      });
    }
  }
  
  private bindEvents() {
    // Search
    const searchInput = document.getElementById('searchInput') as HTMLInputElement;
    let searchTimeout: number;
    
    searchInput?.addEventListener('input', (e) => {
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(() => {
        this.searchQuery = (e.target as HTMLInputElement).value.trim();
        this.currentPage = 1;
        this.applyFilters();
        this.render();
      }, 300);
    });
    
    // Context filter
    const contextFilter = document.getElementById('contextFilter') as HTMLSelectElement;
    contextFilter?.addEventListener('change', (e) => {
      this.selectedContext = (e.target as HTMLSelectElement).value;
      this.currentPage = 1;
      this.applyFilters();
      this.render();
    });
    
    // Sort filter
    const sortFilter = document.getElementById('sortFilter') as HTMLSelectElement;
    sortFilter?.addEventListener('change', (e) => {
      this.sortOrder = (e.target as HTMLSelectElement).value;
      this.currentPage = 1;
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
    fileInput?.addEventListener('change', (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) {
        this.importData(file);
      }
    });
    
    // Pagination
    document.getElementById('prevPage')?.addEventListener('click', () => {
      if (this.currentPage > 1) {
        this.currentPage--;
        this.render();
      }
    });
    
    document.getElementById('nextPage')?.addEventListener('click', () => {
      const totalPages = this.getTotalPages();
      if (this.currentPage < totalPages) {
        this.currentPage++;
        this.render();
      }
    });
  }
  
  private updateContextFilter() {
    const contexts = [...new Set(this.texts.map(t => t.context.detected || 'General'))].sort();
    const contextFilter = document.getElementById('contextFilter') as HTMLSelectElement;
    
    if (!contextFilter) return;
    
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
    let filtered = [...this.texts];
    
    // Apply search filter
    if (this.searchQuery && this.fuse) {
      const searchResults = this.fuse.search(this.searchQuery);
      filtered = searchResults.map(result => result.item);
    } else if (this.searchQuery) {
      // Fallback search if Fuse.js fails
      const query = this.searchQuery.toLowerCase();
      filtered = this.texts.filter(text => 
        text.text.toLowerCase().includes(query) ||
        text.title.toLowerCase().includes(query) ||
        text.metadata.domain.toLowerCase().includes(query) ||
        (text.context.detected || '').toLowerCase().includes(query)
      );
    }
    
    // Apply context filter
    if (this.selectedContext) {
      filtered = filtered.filter(text => 
        (text.context.detected || 'General') === this.selectedContext
      );
    }
    
    // Apply sorting
    filtered.sort((a, b) => {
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
    
    this.filteredTexts = filtered;
  }
  
  private render() {
    const textsList = document.getElementById('textsList');
    const emptyState = document.getElementById('emptyState');
    const totalCount = document.getElementById('totalCount');
    
    if (!textsList || !emptyState || !totalCount) return;
    
    // Update count
    const count = this.filteredTexts.length;
    totalCount.textContent = `${count} text${count !== 1 ? 's' : ''}`;
    
    if (count === 0) {
      textsList.style.display = 'none';
      emptyState.classList.add('show');
      this.hidePagination();
      return;
    }
    
    textsList.style.display = 'block';
    emptyState.classList.remove('show');
    
    // Calculate pagination
    const totalPages = this.getTotalPages();
    const startIndex = (this.currentPage - 1) * this.itemsPerPage;
    const endIndex = startIndex + this.itemsPerPage;
    const paginatedTexts = this.filteredTexts.slice(startIndex, endIndex);
    
    // Render paginated texts
    textsList.innerHTML = paginatedTexts.map(text => this.renderTextItem(text)).join('');
    
    // Update pagination
    this.renderPagination();
    
    // Bind item actions after rendering
    this.bindItemActions();
  }
  
  private renderTextItem(text: SavedTextItem): string {
    const date = new Date(text.timestamp);
    const formattedDate = date.toLocaleDateString() + ' at ' + date.toLocaleTimeString([], { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
    
    // Truncate text for display
    const isLongText = text.text.length > 300;
    const displayText = isLongText 
      ? text.text.substring(0, 300) + '...' 
      : text.text;
    
    // Add Read More button to actions if text is long
    const readMoreButton = isLongText 
      ? `<button class="btn-small btn-link" data-action="readmore" data-id="${text.id}" title="Read full text">📖 Read More</button>`
      : '';
    
    return `
      <div class="text-item" data-id="${text.id}">
        <div class="text-header">
          <div class="text-meta">
            <a href="${this.escapeHtml(text.url)}" target="_blank" class="text-title" title="${this.escapeHtml(text.title)}">
              ${this.escapeHtml(text.title)}
            </a>
            <div class="text-url">${this.escapeHtml(text.metadata.domain)}</div>
            <span class="text-context">${this.escapeHtml(text.context.detected || 'General')}</span>
          </div>
          <div class="text-actions">
            ${readMoreButton}
            <button class="btn-small btn-link" data-action="navigate" data-id="${text.id}" title="Go to source page">
              🔗 Go to Source
            </button>
            <button class="btn-small btn-delete" data-action="delete" data-id="${text.id}" title="Delete this text">
              🗑️ Delete
            </button>
          </div>
        </div>
        <div class="text-content">${this.escapeHtml(displayText)}</div>
        <div class="text-footer">
          <span>Saved on ${formattedDate}</span>
          <span>${text.text.length} characters</span>
        </div>
      </div>
    `;
  }
  
  private bindItemActions() {
    // Navigate to source
    document.querySelectorAll('[data-action="navigate"]').forEach(button => {
      button.addEventListener('click', async (e) => {
        const id = (e.target as HTMLElement).dataset.id;
        if (id) {
          await this.navigateToSource(id);
        }
      });
    });
    
    // Delete text
    document.querySelectorAll('[data-action="delete"]').forEach(button => {
      button.addEventListener('click', async (e) => {
        const id = (e.target as HTMLElement).dataset.id;
        if (id) {
          await this.deleteText(id);
        }
      });
    });
    
    // Read more (open modal)
    document.querySelectorAll('[data-action="readmore"]').forEach(button => {
      button.addEventListener('click', (e) => {
        const id = (e.target as HTMLElement).dataset.id;
        if (id) {
          this.openTextModal(id);
        }
      });
    });
  }
  
  private async navigateToSource(id: string) {
    try {
      const text = this.texts.find(t => t.id === id);
      if (!text) return;
      
      // Open the page in a new tab
      const tab = await chrome.tabs.create({ url: text.url });
      
      // Wait for the tab to load, then highlight the text
      if (tab.id) {
        setTimeout(async () => {
          try {
            await chrome.runtime.sendMessage({
              action: 'highlightText',
              textData: text
            });
          } catch (error) {
            console.warn('Could not highlight text on source page:', error);
          }
        }, 1500);
      }
    } catch (error) {
      console.error('Failed to navigate to source:', error);
      this.showError('Failed to open source page');
    }
  }
  
  private async deleteText(id: string) {
    if (!confirm('Are you sure you want to delete this saved text?')) {
      return;
    }
    
    try {
      const response = await chrome.runtime.sendMessage({ 
        action: 'deleteText', 
        id 
      });
      
      if (response.success) {
        // Remove from local arrays
        this.texts = this.texts.filter(t => t.id !== id);
        this.filteredTexts = this.filteredTexts.filter(t => t.id !== id);
        
        // Re-initialize search and re-render
        this.initializeSearch();
        this.updateContextFilter();
        this.render();
      } else {
        throw new Error(response.error || 'Delete failed');
      }
    } catch (error) {
      console.error('Failed to delete text:', error);
      this.showError('Failed to delete text. Please try again.');
    }
  }
  
  private async exportData() {
    try {
      this.setButtonLoading('exportBtn', true);
      
      const response = await chrome.runtime.sendMessage({ action: 'exportData' });
      
      if (response.success && response.data) {
        const blob = new Blob([JSON.stringify(response.data, null, 2)], { 
          type: 'application/json' 
        });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = `web-text-manager-export-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        
        URL.revokeObjectURL(url);
        
        console.log('Data exported successfully');
      } else {
        throw new Error(response.error || 'Export failed');
      }
    } catch (error) {
      console.error('Export failed:', error);
      this.showError('Export failed. Please try again.');
    } finally {
      this.setButtonLoading('exportBtn', false);
    }
  }
  
  private async importData(file: File) {
    try {
      this.setButtonLoading('importBtn', true);
      
      const text = await file.text();
      const data = JSON.parse(text);
      
      const response = await chrome.runtime.sendMessage({ 
        action: 'importData', 
        data 
      });
      
      if (response.success && response.data) {
        const { imported, skipped } = response.data;
        alert(`Import complete!\\n\\nImported: ${imported} texts\\nSkipped: ${skipped} texts`);
        
        // Reload the data
        await this.loadTexts();
        this.render();
      } else {
        throw new Error(response.error || 'Import failed');
      }
    } catch (error) {
      console.error('Import failed:', error);
      this.showError('Import failed. Please check the file format and try again.');
    } finally {
      this.setButtonLoading('importBtn', false);
      
      // Reset file input
      const fileInput = document.getElementById('fileInput') as HTMLInputElement;
      if (fileInput) fileInput.value = '';
    }
  }
  
  private setButtonLoading(buttonId: string, loading: boolean) {
    const button = document.getElementById(buttonId) as HTMLButtonElement;
    if (button) {
      button.disabled = loading;
      
      const originalText = button.textContent || '';
      
      if (loading) {
        button.dataset.originalText = originalText;
        button.textContent = '⏳ Loading...';
      } else {
        button.textContent = button.dataset.originalText || originalText;
      }
    }
  }
  
  private hideLoading() {
    const loading = document.getElementById('loading');
    if (loading) {
      loading.style.display = 'none';
    }
  }
  
  private showError(message: string) {
    const errorEl = document.getElementById('error');
    if (errorEl) {
      errorEl.textContent = message;
      errorEl.classList.add('show');
      
      // Auto-hide after 5 seconds
      setTimeout(() => {
        errorEl.classList.remove('show');
      }, 5000);
    }
  }
  
  private escapeHtml(text: string): string {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
  
  private bindModalEvents() {
    // Close modal buttons
    document.getElementById('modalClose')?.addEventListener('click', () => {
      this.closeTextModal();
    });
    
    document.getElementById('modalClose2')?.addEventListener('click', () => {
      this.closeTextModal();
    });
    
    // Close modal when clicking overlay
    document.getElementById('textModal')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) {
        this.closeTextModal();
      }
    });
    
    // Go to source from modal
    document.getElementById('modalGoToSource')?.addEventListener('click', () => {
      const modal = document.getElementById('textModal');
      const textId = modal?.dataset.currentTextId;
      if (textId) {
        this.navigateToSource(textId);
        this.closeTextModal();
      }
    });
    
    // Close modal with Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.closeTextModal();
      }
    });
  }
  
  private openTextModal(textId: string) {
    const text = this.texts.find(t => t.id === textId);
    if (!text) return;
    
    const modal = document.getElementById('textModal');
    if (!modal) return;
    
    // Store current text ID for actions
    modal.dataset.currentTextId = textId;
    
    // Populate modal content
    const modalTitle = document.getElementById('modalTitle');
    const modalText = document.getElementById('modalText');
    const modalUrl = document.getElementById('modalUrl') as HTMLAnchorElement;
    const modalContext = document.getElementById('modalContext');
    const modalDomain = document.getElementById('modalDomain');
    const modalDate = document.getElementById('modalDate');
    const modalLength = document.getElementById('modalLength');
    
    if (modalTitle) modalTitle.textContent = text.title;
    if (modalText) modalText.textContent = text.text;
    if (modalUrl) {
      modalUrl.href = text.url;
      modalUrl.textContent = text.url;
    }
    if (modalContext) modalContext.textContent = text.context.detected || 'General';
    if (modalDomain) modalDomain.textContent = text.metadata.domain;
    if (modalDate) {
      const date = new Date(text.timestamp);
      modalDate.textContent = date.toLocaleDateString() + ' at ' + date.toLocaleTimeString();
    }
    if (modalLength) modalLength.textContent = `${text.text.length} characters`;
    
    // Show modal
    modal.classList.add('show');
    document.body.style.overflow = 'hidden'; // Prevent background scrolling
  }
  
  private closeTextModal() {
    const modal = document.getElementById('textModal');
    if (modal) {
      modal.classList.remove('show');
      modal.dataset.currentTextId = '';
      document.body.style.overflow = ''; // Restore scrolling
    }
  }
  
  private getTotalPages(): number {
    return Math.ceil(this.filteredTexts.length / this.itemsPerPage);
  }
  
  private renderPagination() {
    const pagination = document.getElementById('pagination');
    const paginationInfo = document.getElementById('paginationInfo');
    const paginationPages = document.getElementById('paginationPages');
    const prevButton = document.getElementById('prevPage') as HTMLButtonElement;
    const nextButton = document.getElementById('nextPage') as HTMLButtonElement;
    
    if (!pagination || !paginationInfo || !paginationPages || !prevButton || !nextButton) return;
    
    const totalItems = this.filteredTexts.length;
    const totalPages = this.getTotalPages();
    
    // Hide pagination if only one page or no items
    if (totalPages <= 1) {
      pagination.style.display = 'none';
      return;
    }
    
    pagination.style.display = 'block';
    
    // Update info
    const startItem = (this.currentPage - 1) * this.itemsPerPage + 1;
    const endItem = Math.min(this.currentPage * this.itemsPerPage, totalItems);
    paginationInfo.textContent = `Showing ${startItem}-${endItem} of ${totalItems} texts`;
    
    // Update button states
    prevButton.disabled = this.currentPage === 1;
    nextButton.disabled = this.currentPage === totalPages;
    
    // Generate page numbers
    this.renderPageNumbers();
  }
  
  private renderPageNumbers() {
    const paginationPages = document.getElementById('paginationPages');
    if (!paginationPages) return;
    
    const totalPages = this.getTotalPages();
    const maxVisiblePages = 5;
    let startPage = Math.max(1, this.currentPage - Math.floor(maxVisiblePages / 2));
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);
    
    // Adjust start page if we're near the end
    if (endPage - startPage < maxVisiblePages - 1) {
      startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }
    
    let pagesHtml = '';
    
    // First page and ellipsis
    if (startPage > 1) {
      pagesHtml += `<button class="pagination-page" data-page="1">1</button>`;
      if (startPage > 2) {
        pagesHtml += `<span class="pagination-ellipsis">...</span>`;
      }
    }
    
    // Page numbers
    for (let i = startPage; i <= endPage; i++) {
      const isActive = i === this.currentPage ? ' active' : '';
      pagesHtml += `<button class="pagination-page${isActive}" data-page="${i}">${i}</button>`;
    }
    
    // Last page and ellipsis
    if (endPage < totalPages) {
      if (endPage < totalPages - 1) {
        pagesHtml += `<span class="pagination-ellipsis">...</span>`;
      }
      pagesHtml += `<button class="pagination-page" data-page="${totalPages}">${totalPages}</button>`;
    }
    
    paginationPages.innerHTML = pagesHtml;
    
    // Bind page number click events
    paginationPages.querySelectorAll('.pagination-page').forEach(button => {
      button.addEventListener('click', (e) => {
        const page = parseInt((e.target as HTMLElement).dataset.page || '1');
        if (page !== this.currentPage) {
          this.currentPage = page;
          this.render();
        }
      });
    });
  }
  
  private hidePagination() {
    const pagination = document.getElementById('pagination');
    if (pagination) {
      pagination.style.display = 'none';
    }
  }
}

// Initialize dashboard when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  new DashboardController();
});