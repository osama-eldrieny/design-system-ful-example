# AGENTS.md — docs (Storybook)

See the root [AGENTS.md](../../AGENTS.md) first.

- Component pages are `src/components/{Name}.mdx` (patterns in `src/patterns/`) and use
  `<ComponentPage meta stories components anatomy optionStories behaviorStory matrix />`;
  content comes from `{Name}.meta.ts` and the stories, so edit those, not the MDX.
- The docs interface stays neutral; only component examples use the design-system themes.
- **Anatomy diagram:** the parts, their order and the CSS `selector` that finds each one in the
  example live in `meta.anatomy` (`{ name, description, selector?, optional? }`), so the diagram
  and the table cannot disagree. The MDX supplies only the example: `anatomy={{ example: <…/> }}`,
  or `anatomy={{ story: 'Playground' }}` to render one of the page's own stories. The example
  must show every part; a part it can't show (a hover-only layer) has no `selector` and the table
  marks it "Not shown". Overlays that render in a portal (Tooltip, Popover, DropdownMenu, Toast…)
  use a static, `inert` copy of their markup, or an `inline` prop where the component has one
  (Modal, Drawer).
- Markers are laid out by `blocks/anatomy-layout.ts`: each leader goes out the side of the
  example where it crosses the least content. Verify after changing a diagram, an example or a
  selector: `npm run build -w @ds/docs && npm run check:anatomy` (real-browser check: every
  selector matches, markers don't overlap, no leader crosses content). `meta.test.ts` checks the
  selectors are valid CSS and name classes the components really render.
