# Changelog

## [Unreleased]

### Changed

- ORA follows SkillUp's live ORAs and Open edX (16 Dec 2026). The default layout is now the accordion, Open edX's own ORA view: numbered step rows that fold open, each with its due date (the Studio default, Jan 1, 2029) and status, a Status line on top and Your grade last. The stepper stays as option B (Demo menu › ORA layout), since it needs extra development and is still to be reviewed. New Peer + Staff template (SkillUp's Final Projects): the course team can grade before any peer review, the peer step then counts as done and each criterion shows the peer median as waiting. The response has one answer box per prompt, text required and the file optional, with Studio's PDF-and-images file types and a "Draft saved" line. The ORA completes when its grade is published, as in Open edX, not when the learner's steps are done. Demo menu › ORA availability shows Open edX's not-open, closed and cancelled messages.
- Video topics keep two lines of transcript text visible under the player. The player still opens at half the screen (22 Oct). When that leaves the transcript too short, the player gives up only what two lines need, never below its docked height. At 1280×800 the transcript list goes from 8px to two lines. Other tabs and docking on scroll are unchanged.
- Player scrollbars follow the Ready for Dev placement. On desktop and tablet the sidebar bar stays 1px inside the sidebar and now starts with the module list (sidebar top + 188) and ends 8px above the bottom. The drawer bar is inset 4px on the right and 8px at the bottom. The main content bar is inset 4px, starts 8px down, and still stops at the footer nav. Transcript and downloads bars are inset 4px inside their lists. Width, colour, and scroll behaviour are unchanged.
