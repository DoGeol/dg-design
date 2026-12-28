---
"@dg-design/react": minor
---

- New `useListMotion` (`@dg-design/react/list-motion`): attach the returned ref to the element that holds your items. Added items fade in, removed items fade out in place, and the rest move to their new spots. `List.Root` and `Sortable.Root` take `motion="auto"` for the same effect (off by default), and the chips of a searchable `MultiSelect` always use it. Nothing moves when more than five items change at once.
- Calendars slide in the direction you page when you click the arrow buttons. Keyboard use stays instant.
- `Tabs` fades in the new content when you pick a tab with a mouse or finger. `motion="none"` turns this off together with the underline.
- `Toast`: two or more toasts now stack, with the latest in front. Hover, focus or tap to spread them; none close while spread. If any toast has an `action` or is `critical`, all stay spread as before.
- All of these only fade when the user prefers reduced motion.
- Fixed: the drag handle cursor in `Sortable` and the arrow color in `TableOfContents` no longer depend on the order your bundler puts the CSS in.
