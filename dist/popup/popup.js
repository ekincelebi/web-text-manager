/******/ (() => { // webpackBootstrap
/******/ 	"use strict";
/*!****************************!*\
  !*** ./src/popup/popup.ts ***!
  \****************************/

class PopupController {
    constructor() {
        this.textCount = 0;
        this.contexts = new Set();
        this.init();
    }
    async init() {
        try {
            await this.loadStats();
            this.bindEvents();
            this.showMainContent();
        }
        catch (error) {
            console.error('Failed to initialize popup:', error);
            this.showError('Failed to load extension data');
        }
    }
    async loadStats() {
        try {
            const response = await chrome.runtime.sendMessage({ action: 'getAllTexts' });
            if (response.success && response.data) {
                const texts = Object.values(response.data);
                this.textCount = texts.length;
                // Extract unique contexts
                this.contexts = new Set();
                texts.forEach((text) => {
                    const context = text.context?.detected || 'General';
                    this.contexts.add(context);
                });
                this.updateStatsDisplay();
            }
            else {
                throw new Error(response.error || 'Failed to load texts');
            }
        }
        catch (error) {
            console.error('Failed to load stats:', error);
            this.textCount = 0;
            this.contexts = new Set(['General']);
            this.updateStatsDisplay();
        }
    }
    updateStatsDisplay() {
        const textCountEl = document.getElementById('textCount');
        const contextCountEl = document.getElementById('contextCount');
        if (textCountEl) {
            textCountEl.textContent = this.textCount.toString();
        }
        if (contextCountEl) {
            contextCountEl.textContent = this.contexts.size.toString();
        }
    }
    bindEvents() {
        // Open dashboard
        const openDashboardBtn = document.getElementById('openDashboard');
        openDashboardBtn?.addEventListener('click', () => {
            chrome.tabs.create({
                url: chrome.runtime.getURL('dashboard/dashboard.html')
            });
            window.close();
        });
        // Export data
        const exportBtn = document.getElementById('exportData');
        exportBtn?.addEventListener('click', () => {
            this.exportData();
        });
        // Import data
        const importBtn = document.getElementById('importData');
        importBtn?.addEventListener('click', () => {
            document.getElementById('fileInput')?.click();
        });
        // File input handler
        const fileInput = document.getElementById('fileInput');
        fileInput?.addEventListener('change', (e) => {
            const file = e.target.files?.[0];
            if (file) {
                this.importData(file);
            }
        });
        // View storage stats
        const viewStatsBtn = document.getElementById('viewStats');
        viewStatsBtn?.addEventListener('click', () => {
            this.showStorageInfo();
        });
    }
    async exportData() {
        try {
            this.setButtonLoading('exportData', true);
            const response = await chrome.runtime.sendMessage({ action: 'exportData' });
            if (response.success && response.data) {
                // Create and download file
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
                this.showSuccess('Data exported successfully!');
            }
            else {
                throw new Error(response.error || 'Export failed');
            }
        }
        catch (error) {
            console.error('Export failed:', error);
            this.showError('Export failed. Please try again.');
        }
        finally {
            this.setButtonLoading('exportData', false);
        }
    }
    async importData(file) {
        try {
            this.setButtonLoading('importData', true);
            const text = await file.text();
            const data = JSON.parse(text);
            const response = await chrome.runtime.sendMessage({
                action: 'importData',
                data
            });
            if (response.success && response.data) {
                const { imported, skipped } = response.data;
                this.showSuccess(`Import complete! ${imported} texts imported, ${skipped} skipped.`);
                // Refresh stats
                await this.loadStats();
            }
            else {
                throw new Error(response.error || 'Import failed');
            }
        }
        catch (error) {
            console.error('Import failed:', error);
            this.showError('Import failed. Please check the file format.');
        }
        finally {
            this.setButtonLoading('importData', false);
        }
    }
    async showStorageInfo() {
        try {
            const response = await chrome.runtime.sendMessage({ action: 'getStorageInfo' });
            if (response.success && response.data) {
                const { used, quota, percentage } = response.data;
                const usedMB = (used / (1024 * 1024)).toFixed(2);
                const quotaMB = (quota / (1024 * 1024)).toFixed(2);
                alert(`Storage Usage:\\n\\n` +
                    `Used: ${usedMB} MB\\n` +
                    `Quota: ${quotaMB} MB\\n` +
                    `Percentage: ${percentage}%\\n\\n` +
                    `Texts: ${this.textCount}\\n` +
                    `Contexts: ${this.contexts.size}`);
            }
        }
        catch (error) {
            console.error('Failed to get storage info:', error);
            this.showError('Failed to get storage information');
        }
    }
    setButtonLoading(buttonId, loading) {
        const button = document.getElementById(buttonId);
        if (button) {
            button.disabled = loading;
            if (loading) {
                button.textContent = button.textContent?.replace(/[📤📥📊]/, '⏳') || 'Loading...';
            }
            else {
                // Restore original text based on button ID
                const originalTexts = {
                    'exportData': '📤 Export Data',
                    'importData': '📥 Import Data',
                    'viewStats': '📊 Storage Info'
                };
                button.textContent = originalTexts[buttonId] || button.textContent;
            }
        }
    }
    showMainContent() {
        const loading = document.getElementById('loading');
        const mainContent = document.getElementById('main-content');
        if (loading)
            loading.style.display = 'none';
        if (mainContent)
            mainContent.style.display = 'block';
    }
    showError(message) {
        const errorEl = document.getElementById('error');
        if (errorEl) {
            errorEl.textContent = message;
            errorEl.classList.add('show');
            // Hide after 5 seconds
            setTimeout(() => {
                errorEl.classList.remove('show');
            }, 5000);
        }
    }
    showSuccess(message) {
        // Create a temporary success notification
        const successEl = document.createElement('div');
        successEl.style.cssText = `
      background: #e8f5e8;
      color: #2e7d32;
      padding: 8px 12px;
      border-radius: 4px;
      font-size: 12px;
      margin-bottom: 8px;
      border: 1px solid #c8e6c9;
    `;
        successEl.textContent = message;
        const mainContent = document.getElementById('main-content');
        const header = document.querySelector('.header');
        if (mainContent && header) {
            mainContent.insertBefore(successEl, header.nextSibling);
            // Remove after 3 seconds
            setTimeout(() => {
                if (successEl.parentNode) {
                    successEl.parentNode.removeChild(successEl);
                }
            }, 3000);
        }
    }
}
// Initialize popup when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    new PopupController();
});

/******/ })()
;
//# sourceMappingURL=popup.js.map