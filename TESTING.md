# Web Text Manager - Testing Guide

## Phase 1 MVP Testing Instructions

### Prerequisites
1. Chrome browser (version 88+ recommended)
2. Built extension in `dist/` directory
3. All source files compiled successfully

### Installing the Extension

1. **Open Chrome Extensions Page**
   - Go to `chrome://extensions/`
   - Enable "Developer mode" toggle (top right)

2. **Load Extension**
   - Click "Load unpacked"
   - Select the `dist/` directory from this project
   - Extension should appear in the extensions list

3. **Pin Extension** (recommended)
   - Click the puzzle piece icon in Chrome toolbar
   - Click the pin icon next to "Web Text Manager"

### Testing Core Functionality

#### 1. Text Capture Testing
**Test Case: Save text from any webpage**
1. Visit any website (e.g., Wikipedia, news site)
2. Select text (minimum 10+ characters)
3. Right-click on selected text
4. Click "Save Text" from context menu
5. **Expected**: Green notification appears confirming save with detected context

**Test Case: Context detection**
- Test on different types of sites:
  - GitHub.com (should detect "Programming")
  - StackOverflow (should detect "Programming") 
  - News sites (should detect "News")
  - Documentation sites (should detect "Documentation")
  - General sites (should detect "General")

#### 2. Popup Interface Testing
**Test Case: View stats and navigation**
1. Click the extension icon in toolbar
2. **Expected**: Popup shows:
   - Current count of saved texts
   - Number of contexts
   - "Open Dashboard" button
   - Export/Import options

**Test Case: Quick actions**
1. Click "Export Data" - should download JSON file
2. Click "Storage Info" - should show storage usage alert
3. Click "Open Dashboard" - should open full dashboard

#### 3. Dashboard Testing
**Test Case: View saved texts**
1. Open dashboard from popup or directly
2. **Expected**: Shows all saved texts with:
   - Page title (clickable)
   - Domain
   - Context badge
   - Text preview
   - Timestamp

**Test Case: Search functionality**
1. Type in search box
2. **Expected**: Real-time filtering of results
3. Search should work on text content, titles, and domains

**Test Case: Filtering**
1. Use context filter dropdown
2. Use sort options (Newest, Oldest, By Domain)
3. **Expected**: Results update accordingly

#### 4. Source Navigation Testing
**Test Case: Return to source**
1. Click "Go to Source" on any saved text
2. **Expected**: 
   - Opens original page in new tab
   - Page scrolls to approximate location
   - Text is highlighted temporarily (5 seconds)

#### 5. Data Management Testing
**Test Case: Export/Import**
1. Export data from dashboard or popup
2. **Expected**: Downloads JSON file with all texts
3. Import the file back
4. **Expected**: Shows import success message

**Test Case: Delete texts**
1. Click delete button on any text
2. Confirm deletion
3. **Expected**: Text removed from list immediately

### Edge Cases to Test

#### Storage Limits
1. Save many texts (try 50+)
2. **Expected**: Extension handles gracefully
3. Check storage info shows correct usage

#### Broken URLs
1. Save text from a page
2. Delete/move the source page
3. Try "Go to Source"
4. **Expected**: Opens URL but gracefully handles missing content

#### Special Characters
1. Save text with emojis, unicode, special characters
2. **Expected**: Text preserved correctly in dashboard

#### Long Text
1. Save very long text selections (1000+ characters)
2. **Expected**: Text truncated in preview but full text stored

### Performance Testing

#### Response Times
- Text save: Should complete in <200ms
- Dashboard load: Should load in <500ms
- Search: Should respond in <100ms

#### Memory Usage
- Check Chrome Task Manager
- Extension should use <50MB memory

### Troubleshooting Common Issues

#### Extension Not Loading
- Check all files are in `dist/` directory
- Ensure `manifest.json` is valid
- Check Chrome Developer Tools for errors

#### Context Menu Not Appearing
- Ensure text is selected (10+ characters)
- Check extension permissions in `chrome://extensions/`
- Try refreshing the page

#### Dashboard Not Opening
- Check for JavaScript errors in DevTools
- Ensure all `.js` files built correctly
- Try reloading the extension

#### Storage Issues
- Check Chrome extension storage limits
- Use "Storage Info" to monitor usage
- Export data before reaching limits

### Development Testing

#### Console Logging
- Check Browser DevTools Console for errors
- Background script logs: `chrome://extensions/` → Details → Inspect views: "background page"
- Content script logs: DevTools on any webpage
- Dashboard logs: DevTools on dashboard page

#### Hot Reloading
After code changes:
1. Run `npm run build`
2. Go to `chrome://extensions/`
3. Click reload button on extension
4. Test new functionality

### Success Criteria

✅ **Phase 1 MVP Complete When:**
- [ ] Text capture works on 95% of websites
- [ ] Context detection accuracy >70%
- [ ] Dashboard loads and displays all texts
- [ ] Search and filtering functional
- [ ] Export/import works correctly
- [ ] Source navigation success rate >90%
- [ ] No critical errors in console
- [ ] Extension uses <50MB memory
- [ ] Response times meet targets

### Next Steps
Once Phase 1 testing is complete:
1. Document any bugs or issues
2. Plan Phase 2 features (advanced context detection)
3. Consider user feedback and improvements
4. Prepare for Chrome Web Store submission (optional)

## Reporting Issues
When reporting issues, include:
- Chrome version
- Steps to reproduce
- Expected vs actual behavior
- Console errors (if any)
- Extension version/build info