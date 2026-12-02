---
default: patch
---

# Accessibility fixes from the UI audit

The keyboard shortcut sheet now takes focus, keeps Tab inside and returns focus when it closes. Placeholder text
and the light theme's tertiary text reach 4.5:1 contrast. A cover that fails to load no longer shows a broken image.
Banner close buttons and the columns button have a 24 px hit area, the smallest labels are 10 px instead of 9 px,
and pages have a proper heading outline (the breadcrumb's current page is the h1).
