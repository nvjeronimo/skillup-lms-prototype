# Changelog

## [Unreleased]

### Changed

- Video topics keep the transcript readable on short screens. While the player is undocked, it gives up height until the panel under it has 192px (the Language row, about three transcript lines and the like/dislike row), never below the docked height. At 1280×800 the player goes from 400 to 284 and the transcript list from 8px to 97px. Tall screens still open at 50dvh. Docking on scroll is unchanged.
- Player scrollbars follow the Ready for Dev placement. On desktop and tablet the sidebar bar stays 1px inside the sidebar and now starts with the module list (sidebar top + 188) and ends 8px above the bottom. The drawer bar is inset 4px on the right and 8px at the bottom. The main content bar is inset 4px, starts 8px down, and still stops at the footer nav. Transcript and downloads bars are inset 4px inside their lists. Width, colour, and scroll behaviour are unchanged.
