# 🚀 Run Web Text Manager Extension

## Quick Start Guide

### 1. Load Extension in Chrome

1. Open Chrome and go to `chrome://extensions/`
2. Enable "Developer mode" (toggle in top right)
3. Click "Load unpacked"
4. Navigate to your project folder and select the `dist` folder
5. Extension should appear as "Web Text Manager"
6. Pin to toolbar (click puzzle piece icon → pin)

### 2. Test Core Features

#### Text Capture Test
1. Visit any website (Wikipedia, news site, etc.)
2. Select text (minimum 10 characters)
3. Right-click → "Save Text"
4. ✅ Should see green notification with context

#### Popup Test
1. Click extension icon in toolbar
2. ✅ Should show stats and "Open Dashboard" button

#### Dashboard Test
1. Click "Open Dashboard" from popup
2. ✅ Should show saved texts with search functionality

#### Source Navigation Test
1. In dashboard, click "Go to Source" on any saved text
2. ✅ Should open original page and highlight the text

### 3. Quick Feature Demo

```
🔥 DEMO SCRIPT:
1. Go to https://en.wikipedia.org/wiki/JavaScript
2. Select the first paragraph
3. Right-click → "Save Text" 
4. Should detect "General" or "Programming" context
5. Click extension icon → "Open Dashboard"
6. See your saved text with search functionality
7. Click "Go to Source" to return with highlighting
```

### 4. Troubleshooting

**Extension won't load?**
- Make sure you selected the `dist` folder, not the root folder
- Check that manifest.json exists in dist folder
- Enable "Developer mode" toggle

**Context menu not showing?**
- Select at least 10 characters of text
- Try refreshing the page
- Check extension is enabled

**Dashboard not opening?**
- Check browser console for errors (F12)
- Try reloading the extension

### 5. Development Commands

```bash
# Rebuild after changes
npm run build

# Reload extension in Chrome
# Go to chrome://extensions/ → Click reload button
```

### 6. Success Indicators

✅ **Extension is working when:**
- Context menu shows "Save Text" on text selection
- Popup shows saved text count
- Dashboard displays saved texts with search
- Source navigation highlights original text
- Export downloads JSON file

### 7. What to Test

- **Text Capture**: Try different websites and text types
- **Context Detection**: See if it detects Programming, News, Documentation contexts
- **Search**: Use dashboard search to find saved texts  
- **Export/Import**: Backup and restore your data
- **Source Navigation**: Return to original pages

### 8. Next Steps After Testing

1. Try saving texts from various websites
2. Test context detection accuracy
3. Use search and filtering features
4. Test export/import functionality
5. Verify source navigation works consistently

**The extension is now ready for daily use! 🎉**

Save interesting snippets from articles, documentation, code examples, and more. Use the dashboard to organize and find your saved content easily.