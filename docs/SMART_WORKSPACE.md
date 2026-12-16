# V3.5.3A — Command Palette

Read-only navigation convenience in the authenticated shell; no new API, dependencies, or migrations. Commands derive from the existing role-filtered navigation groups. Search supports Vietnamese accents/no accents, English aliases, group names, and route words. No employee records, network queries, stored search history, write actions, or bypass of existing route guards.

- Ctrl+K / Cmd+K is best effort because browsers may reserve it. Ctrl+Shift+K / Cmd+Shift+K is an alternate shortcut when delivered to the page. Both shortcuts operate outside editable controls and existing dialogs; the header search button is the reliable fallback. Mobile shows the search icon. Native modal dialog, Escape, keyboard selection, pointer activation and browser-managed modal focus. Existing mobile navigation or another open dialog blocks the shortcut.
- Test each role's allowed routes and forbidden routes, Vietnamese search, empty/long input, arrows wrap, Enter, Escape, Tab focus, mobile trigger, modal conflicts, and existing form editing. Verify navigation and route guards, not only the search list. No new data writes.
- V3.5.3B Smart Insights and V3.5.3C Dark Mode are intentionally separate. Browser QA and build required after applying patch. Mobile dialog width and height are viewport-bound; results scroll independently.
