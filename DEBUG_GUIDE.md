# 🔧 Debug Guide - "Unknown Error Occurred" Fix

## Updated Extension - Key Fixes Applied

✅ **Better Message Passing**: Fixed communication between content script and background worker
✅ **Detailed Logging**: Added comprehensive debug messages throughout the save process
✅ **Error Validation**: Validates all required fields before saving
✅ **Service Worker Reliability**: Improved background script handling

## How to Test the Fix

### 1. Reload the Extension
```
→ Go to chrome://extensions/
→ Find "Web Text Manager"
→ Click the reload button (circular arrow)
```

### 2. Open Debug Tools
```
→ Right-click on any webpage → Inspect (or press F12)
→ Go to Console tab
→ Keep this open while testing
```

### 3. Test Text Saving
```
→ Select text on any website (try Wikipedia first)
→ Right-click → "Save Text"
→ Watch the console messages
```

## What You Should See in Console

### ✅ **SUCCESS Flow:**
```
Starting save process for: [your text]...
Extracted text data: {textLength: 123, url: "...", domain: "...", context: "..."}
Sending message to background script...
Background: Received message: saveText from https://...
Background: Received saveText request with data
Background: Attempting to save text: {textLength: 123, url: "...", hasContext: true}
StorageManager: saveText called with: {hasText: true, textLength: 123, ...}
StorageManager: Created item with ID: abc-123-def
StorageManager: Successfully saved text with ID: abc-123-def
Background: Text saved successfully with ID: abc-123-def
Background response: {success: true, data: {id: "abc-123-def"}}
Text saved successfully with ID: abc-123-def
```

### ❌ **ERROR Flow (what to look for):**
```
Starting save process for: [your text]...
Extracted text data: {...}
Sending message to background script...
Runtime error: [specific error message]
OR
Background response: null
OR
Save failed: [specific error message]
```

## Specific Error Messages & Solutions

### Error: "No response from background script"
**Cause**: Service worker not responding
**Solution**: Reload extension, check service worker in chrome://extensions/

### Error: "Missing required fields: text, url, or title"
**Cause**: Text extraction failed
**Solution**: Try different text selection, check website compatibility

### Error: "Extension context invalidated"
**Cause**: Extension was reloaded/updated during operation
**Solution**: Refresh the webpage and try again

## Advanced Debug: Check Background Script

### 1. Open Background Script Console
```
→ Go to chrome://extensions/
→ Find "Web Text Manager"
→ Click "Details"
→ Click "Inspect views: background page" or "service worker"
→ New DevTools window opens for background script
```

### 2. Look for Background Messages
Background script should show:
```
Background: Received message: saveText from https://...
StorageManager: saveText called with: {...}
StorageManager: Successfully saved text with ID: ...
```

## Quick Test Sites

### Test these in order:
1. **Wikipedia** (simple, reliable): `https://en.wikipedia.org/wiki/JavaScript`
2. **GitHub** (code context): `https://github.com/microsoft/vscode`
3. **News Site** (dynamic content): `https://www.bbc.com/news`
4. **Reddit** (complex DOM): `https://old.reddit.com/r/programming`

## What to Report

If it still fails, please share:
1. **Console messages** (both content script and background script)
2. **Which website** you tested on
3. **What text** you selected
4. **Exact error message** shown

## Expected Result

After reload, you should see:
- ✅ Detailed console logging during save process
- ✅ Specific error messages instead of "Unknown error occurred"
- ✅ Green success notification when save works
- ✅ Texts appearing in dashboard

**The logging will tell us exactly where the issue occurs!**