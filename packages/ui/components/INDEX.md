# UI primitives index

Every primitive in `packages/ui/components`. Check this list before you create a component or reach for raw HTML. `scripts/check-ui-index.mjs` (run by `pnpm lint`) fails when a primitive on disk is missing here or an entry names one that no longer exists.

Import each primitive from its own subpath, `ui/components/<Name>`. Never import from a barrel. An entry names the path when the file name differs from the export.

## Buttons and actions

- **Button.** The primary action. Variants: `default|outline|ghost|destructive|secondary|link|subtle|input|success|glass|vanilla|dotted`. Sizes: `xs|sm|default|lg|icon|icon-xxs|icon-xs|icon-sm|icon-lg`. Use `onPress`, not `onClick`.
- **ButtonGroup / ButtonGroupSeparator / ButtonGroupText / ButtonGroupLabel.** A horizontal group of `Button`s. `ButtonGroupSeparator` divides them. `ButtonGroupText` and `ButtonGroupLabel` put non-button text in the row.
- **LinkButton.** A TanStack Router `<Link>` styled as a button.
- **NativeLinkButton** (`ui/components/NativeButtonLink`). A react-aria `Link` (a plain `<a>`) styled as a button, for external links. Takes the `Button` variants and sizes.
- **DownloadButton.** A `Button` that downloads a file. Props: `url`, optional `filename`, and every `Button` variant. Defaults to `icon-sm`, `outline`, and a download icon. With no `label` or `children` it is named `Download`, unless the caller passes an `aria-label`.
- **Link.** A TanStack Router `<Link>` styled as text.
- **NativeLink.** A plain `<a>` styled as text, for external links.
- **ToggleButton.** An on/off button.
- **ToggleButtonGroup / ToggleButtonGroupItem.** A set of toggles with single or multiple selection. Its children are `ToggleButtonGroupItem`s, which take the group's variant and size.
- **RadioCardGroup / RadioCard.** Pick one of N, shown as cards. Built on react-aria `RadioGroup`. Handles hover, selected, pressed, and focus states, and dims the unselected cards once a choice is made. `gridClassName` sets the inner grid (default `grid grid-cols-2 gap-4`). Use it instead of `<Card onClick>` for an option picker.

## Form fields

- **TextField.** A text input with a label and errors. Prefer it over a raw `<input>`.
- **Textarea.** Multiline text.
- **NumberField.** A numeric input with stepper arrows. `orientation="horizontal"` keeps the label on one line at the left and a compact input at the right, like a settings row with a `Switch`. `size` (`sm|default|lg`) sets the input height, as on `InputGroup`, in the default variant only. `variant="inline"` is the design-tool field for dense property panels. The label becomes a short prefix inside the input ("W", "X", "°", or an icon through `prefix`), the arrows go away, and dragging the prefix sideways scrubs the value (Shift steps by ten).
- **Checkbox / CheckboxGroup / CheckboxIndicator.** A boolean, or a multi-select set of checkboxes. `CheckboxIndicator` is the box alone, `isSelected` only, for a list row whose own control selects.
- **RadioGroup / Radio.** Pick one of N as plain react-aria radios. Props: `label`, `description`, `errorMessage` (a string or a `ValidationResult` function), `orientation` (`vertical` by default, or `horizontal`), and react-aria `value`, `defaultValue`, and `onChange`. Its children are `Radio`s, exported from the same file, each with a `value` and label children. They lay out in a `grid gap-3`. Use **RadioCardGroup** when the options deserve cards.
- **Switch.** A toggle.
- **Select / SelectRoot / SelectItem / SelectSection.** A single-select dropdown on react-aria `Select`. It has no multiple mode. For multi-select use **ListBox** or **ToggleButtonGroup**. Use `<SelectItem>` for options and `<SelectSection>` for groups. `SelectRoot` is the bare react-aria root for composing without the label and trigger. Pass `popoverTriggerRef` to line the list up under a wider element, such as a field the trigger sits inside, at that element's width.
- **ListBox / ListBoxItem / DropdownItem / DropdownSection.** A selectable list. `ListBoxItem` is the plain row. `DropdownItem` is the menu-style row with a check on the selected item, and `DropdownSection` groups those rows under a sticky title.
- **Slider.** A range input. `labelPosition="side"` puts the label, track, and value on one row (horizontal only). `trackBackground` paints the track instead of a filled range, for a slider whose two ends mean opposite things. `variant="bar"` makes the whole row the track: a bordered 36px field with the label at its left, the value at its right, a muted fill up to the value and a thin thumb line that shows on hover, focus or drag (single thumb, horizontal); clicking the value or double-clicking the bar types an exact value, clamped and snapped like a drag; disabled, it hides the fill. `size="sm"` makes the bar 32px tall, for a long stack of sliders. A stack of settings sliders in an inspector or side panel (adjustments, audio, relight) always uses `variant="bar" size="sm"`, so every panel reads the same way. `renderValue(value)` draws the value in place of the `formatOptions` text, such as `50%` for a 10 to 100 value, or a label with an icon.
- **Label.** A field label. Rarely used directly, because `TextField` and the other fields include one.
- **Description.** Helper text under a field.
- **Field / FieldLabel / FieldDescription / FieldError / FieldGroup / FieldSet / FieldLegend / FieldSeparator / FieldContent / FieldTitle.** The composition wrapper for a label, an input, a description, and an error. `FieldSet` with `FieldLegend` groups related fields, and `FieldGroup` stacks them.
- **Input.** The bare input. Prefer `TextField` unless you are composing.
- **InputGroup / InputGroupInput / InputGroupTextarea / InputGroupAddon / InputGroupText.** An input or textarea with an inline icon or addon. `variant="bar"` draws a flat card-coloured field with a hairline edge and no focus ring, like the header search bar, for a search that sits in a toolbar. `InputGroupText` goes inside an `InputGroupAddon`, and so does a button, which is a plain `Button` (`variant="ghost"`, `size="icon-xs"` or `"xs"`).
- **InputOTP / InputOTPGroup / InputOTPSlot / InputOTPSeparator.** A one-time-code input, such as a 6-digit verification code.
- **MentionTextarea** (`ui/components/MentionTextarea/MentionTextarea`). A textarea with `@mention` support.
- **NativeColorInput.** The browser's own colour picker, an `<input type="color">`. Props: `value` and `onChange(color)`, which receives the hex string, plus any input attribute. Give it an `aria-label`. `className` draws the box, or `opacity-0` hides it over a swatch you draw yourself.
- **ColorPicker.** A full colour picker inline: a saturation and brightness area, a hue slider and a hex field, on react-aria `ColorArea`, `ColorSlider` and `ColorField`. Props: `value` and `onChange(color)`, both `#rrggbb`, `onChangeEnd(color)` once a colour is chosen (the area let go or a hex entered, not the hue slider), `fieldAction` for a control beside the hex field, such as an eyedropper, and `className`. It is not wrapped in a trigger; put it in a `Popover` or a panel.
- **DayRangeCalendar.** A **RangeCalendar** that takes and returns a `DayRange` of `YYYY-MM-DD` strings, both ends included, so the caller needs no date library. Props: `value`, `onChange` (fires once both ends are picked), `aria-label` (required), `disableFuture`. `dayRangeLabel(range)` gives "Nov 4" or "Nov 1 – 3". Put it in a `Popover` for a field.
- **RangeCalendar.** A month calendar for picking a range of days: the first click starts it, the second ends it. react-aria `RangeCalendar` props, values from `@internationalized/date`. Use it bare only inline in a panel; for strings, use **DayRangeCalendar**.
- **PromptInput** (`ui/components/PromptInput/PromptInput`). The chat composer `<form>`. It has an auto-growing textarea, attachments, a tools row, and a submit button. It requires `onSubmit(message, event)`, where `message` is `{ text?, files? }`. It also takes `accept` (a comma-separated list of MIME types, `type/*` wildcards and `.ext` suffixes, read as a file picker reads it), `multiple`, `maxFiles`, `maxFileSize`, `onError` (codes `max_files`, `max_file_size`, `accept`, and `read` when an attachment cannot be read back at submit), `globalDrop` (accept files dropped anywhere on the document; off by default, and drops on the form itself always work), and `variant` (`default|outline|subtle|bar`, passed to `InputGroup`).
  - Sub-parts are flat names, each imported from its own file. `PromptInput/PromptInput` also has `PromptInputBody`, and `usePromptInputAttachments()`, which reads the attachments from inside the composer. `PromptInput/PromptInputTextarea` has `PromptInputTextarea`. `PromptInput/PromptInputFooter` has `PromptInputFooter` (`align` is `block-end` by default; `inline-end` keeps a one-line composer on one row until it has attachments), `PromptInputTools`, and `PromptInputSubmit`. `PromptInput/PromptInputAttachments` has `PromptInputAttachments` with `PromptInputAttachment`, and `PromptInputAttachButton`. `PromptInputAttachments` renders one `PromptInputAttachment` per file unless you pass a render function, and its `leading` slot puts other pictures, such as library picks, in the same row, as `leadingFiles` does for other files. `PromptInput/PromptInputThumbnail` has `PromptInputThumbnail`, the removable picture tile every composer uses, built on `MediaTile`. `PromptInput/PromptInputFileChip` has `PromptInputFileChip`, the removable chip with a file's icon and name, for a file that is not a picture, such as a PDF. A tool in the footer is a plain `Button` with `variant="ghost"` and `size="icon-sm"`, the size `PromptInputSubmit` and `PromptInputAttachButton` use.
  - `PromptInputSubmit` takes `status`, a `PromptInputStatus` with the values of the AI SDK `ChatStatus`, which swaps the icon: a spinning loader for `submitted`, a stop square for `streaming`, and an × for `error`.
  - The textarea submits on Enter, inserts a newline on Shift+Enter, and ignores Enter during IME composition. Backspace in an empty field removes the last attachment. Pasted files become attachments.
  - It manages its own state.
  - Its children render as direct children of `InputGroup`, so anchor popovers outside the form.
  - It is the composer of the chat kit. Pair it with **Message**.

## Feedback

- **Toaster / toast** (`ui/components/Toast`). Sonner toasts. Import `{ toast }` and call `toast.success()`, `toast.error()`, and the rest. `Toaster` is the mount point. An app renders it once at its root.
- **Banner / BannerHeader / BannerTitle / BannerContent / BannerDescription / BannerFooter.** A card-style notice with a coloured header strip, a body, and an action row. Variants: `warning|destructive|success|info`, which colour the header. Compose your own `<Icon>` and `<BannerTitle>` in the header and `<Button>`s in the footer.
- **Alert / AlertIcon / AlertDescription / AlertLink / AlertActions / AlertClose.** A single-row inline notice: an icon, one line of copy, optional actions on the right, and an optional dismiss button. Variants: `info|warning|success|destructive|neutral`; `neutral` is grey, for a plain fact that is no warning. `appearance` is `card` by default (a raised row with the icon in a coloured badge) or `tinted` (the row washed in the variant colour with a bare icon, for a status line inside a panel). Put buttons in `<AlertActions>` and inline links in `<AlertLink>`. Pass `onDismiss` to `<Alert>` for the trailing ×, or compose `<AlertClose>` yourself. Use it for a lightweight page-level notice. Use **Banner** when you need a title, a multi-line body, and stacked buttons.
- **Tooltip / TooltipTrigger.** A hover hint. `TooltipTrigger` opens and closes with no delay by default. Pass `delay` where an instant tooltip would be noisy.
- **Spinner.** `IconLoader` with `animate-spin`, at `Icon` sizes.
- **Skeleton.** A placeholder block.
- **Loader.** A spinning 12-spoke indicator for a process the user just started, where no content shape exists to stand in for (the workspace-switch splash uses it). Props: `size` in pixels (default `16`) and div attributes. It takes its colour from `currentColor`. Choose between the three loading primitives this way: **Skeleton** while content that will fill the layout is fetching, **Spinner** for an `Icon`-scale glyph inline in a button or row, and `Loader` for a wait over a whole surface at any pixel size. Its spokes are an inline SVG inside the primitive. App code still never inlines SVG.
- **ProgressBar.** Determinate progress on react-aria `ProgressBar`. Pass `value` (with `minValue` and `maxValue`, or `valueLabel`) and an optional `label`. `layout="stacked"` (the default) puts the label and value over a fixed `w-64` track that does not stretch. `layout="inline"` drops the label, stretches the track, and puts the value at its end. Leave `value` off, or set `isIndeterminate`, for a sliding stripe. Use it only when you can report real progress. For an unknown wait use **Loader** or **Spinner**, and for content use **Skeleton**. `className` lands on the outer wrapper, not on the track.
- **LabelWithDots.** A label whose trailing dots cycle from `.` to `...` every 400ms ("Uploading..."), with the width reserved so the text does not shift. Props: `label` and `className`. Styled `text-white` for use over an image, as `ImageUploadZone` does. Override it with `className` on lighter surfaces.
- **PendingSlotLabel.** Cycles a generation verb ("Analyzing…", "Denoising…") every 10s under a pending image slot. It starts from a random verb so sibling tiles do not change in step. Its only prop is `completing`, which fixes the label to "Finalizing" during the swap to the final image. Fixed muted `text-xs`, no `className`. Use it for generation slots only. Other waits use **Skeleton** or **Loader**.
- **Badge / BadgeLink.** A small status pill. Variants: `default|secondary|success|warning|info|outline|destructive|glass`. Sizes: `default|xs|sm|lg`. `BadgeLink` is the same pill as an anchor.
- **Kbd / KbdGroup.** A keyboard-shortcut hint (`⌘K`). Sizes: `default|sm`. Inverts its colours inside a `Tooltip`. `KbdGroup` lays out a key sequence.
- **Indicator.** A coloured dot pinned to a corner or edge of whatever it wraps, like Mantine's `Indicator` with no label. Props: `color` (`amber|blue|cyan|emerald|rose|violet|primary|destructive|success|muted`), `position` (9 anchors such as `top-end` and `middle-center`), `size` (`xs|sm|default|lg`), `withBorder`, `processing` (pulses), `disabled` (hides the dot and keeps the layout), and `inline`. Wrap an avatar, a row, or a menu item. For a standalone dot in an icon slot, give the wrapper a fixed size and `position="middle-center"`.
- **Empty / EmptyHeader / EmptyMedia / EmptyTitle / EmptyDescription / EmptyContent.** The empty-state layout. Every empty state has media and a title, a short noun phrase such as "No team members". The description and an `EmptyContent` action are optional.
- **ErrorBoundary.** Wraps children and catches render errors.
- **FullPageError.** A full-page error screen with an optional retry.

## Layout and structure

- **Card / CardHeader / CardTitle / CardDescription / CardAction / CardContent / CardFooter.** A content container. Variants: `default|outline|dashed|subtle|secondary|ghost-link|subtle-link`. `CardAction` is the header's trailing slot.
- **Separator.** A horizontal or vertical rule.
- **ScrollFade.** A scroller with no scrollbar whose content fades out against an edge only when more content lies past that edge. `orientation` is `vertical` (default) or `horizontal`. The fade is a mask, so it works on any background and over any content. It is a single `div`: `className`, `ref`, and every other prop land on the element that scrolls. When vertical, give it `min-h-0` or a height. `startInset` starts the leading fade below a pinned (`sticky`) first child. Never build edge fades by hand with scroll listeners.
- **ScaffoldContainer / ScaffoldTitle / ScaffoldDescription / ScaffoldSection** (`ui/components/Scaffold`). Page-scale layout helpers. There is no `Scaffold` root. Start from `ScaffoldContainer`, whose `size` (`small|default|large|full`) sets the max width. `ScaffoldSection` lays out a 12-column grid, or spans the container with `isFullWidth`.
- **Sidebar / SidebarProvider / SidebarTrigger / SidebarRail / SidebarInset / SidebarHeader / SidebarContent / SidebarFooter / SidebarSeparator / SidebarInput / SidebarGroup / SidebarGroupLabel / SidebarGroupAction / SidebarGroupContent / SidebarMenu / SidebarMenuItem / SidebarMenuButton / SidebarMenuLinkButton / SidebarMenuAction / SidebarMenuBadge / SidebarMenuSkeleton / SidebarMenuSub / SidebarMenuSubItem / SidebarMenuSubButton.** The app sidebar, in the shadcn shape. `useSidebar()` reads the open or collapsed state and the toggle. `SIDEBAR_HOTKEY` (`Mod+B`) is the toggle shortcut.
- **Avatar.** A user image, or initials from `name` when there is no image. Sizes: `2xs|xs|sm|md|lg|xl` (default `sm`). `fallback` replaces the initials.
- **Message.** One chat turn. `from` (`'user' | 'assistant' | 'system'`) on the root sets the `is-user` or `is-assistant` group class that every sub-part styles from. `system` renders as assistant. User turns cap at 80% width and assistant turns run full width. The composer is **PromptInput**.
  - `MessageContent` variants: `contained` (default; a primary-filled bubble for the user, full width for the assistant), `flat` (a tinted user bubble and unstyled assistant text), and `vanilla` (alignment and width only, for content that brings its own card).
  - `MessageAvatar` is an `Avatar` at `size="sm"` with a ring.

## Overlays

- **Modal.** The modal overlay shell. Pair it with `Dialog`.
- **Dialog / DialogHeader / DialogTitle / DialogDescription / DialogTrigger.** Dialog content.
- **ConfirmDialog.** A ready-made confirm modal. Props: `title`, `description`, `onConfirm`, `confirmLabel`, `cancelLabel`, and `variant` (`default|destructive`).
- **Sheet / SheetHeader / SheetContent / SheetFooter / SheetTitle / SheetDescription.** A side drawer.
- **Popover.** Floating content anchored to a trigger.
- **Menu / MenuItem / MenuSection / MenuSeparator / MenuTrigger.** A dropdown menu. With `selectionMode="multiple"` each item draws a checkbox before its label, and with `"single"` the picked item draws a check after it. For a submenu, wrap a `MenuItem` and a second `Menu`, or a `Popover`, in react-aria's `SubmenuTrigger`.
- **FilterMenuButton / FilterMenuRow / FilterMenuOptions** (`ui/components/FilterMenu`). The parts of a page's filter menu, as on Outputs and Skills. `FilterMenuButton` (`active`, the count of filters on) goes first in a `MenuTrigger`. Each filter is a react-aria `SubmenuTrigger` holding a `FilterMenuRow` (`label`, `value`) and its submenu, such as a `FilterMenuOptions` (`label`, `options`, `value`, `onChange`), a checkbox list that stays open between picks. `filterValueLabel(labels, noun)` spells a row's value as `Any`, one or two labels, or a count.
- **SearchToggle.** A search icon button that opens into a search field in place, for a toolbar. Controlled through `value` and `onChange`; `label` names both the button and the field. The X or Escape empties it, closes it, calls `onClose` and puts focus back on the button. It stays open while it holds text.
- **Command.** A command list you anchor anywhere, such as in a `Popover` or a panel. It is a search field over a filtered `ListBox`. The arrow keys walk the results while focus stays in the input, and Enter takes the top match. Never wrap it in a `Dialog` or `Modal`. The dialog's focus scope takes the focus from the input, and typing-first navigation stops working. For the modal ⌘K palette, use **CommandMenu**.
  - `Command` takes optional `inputValue` and `onInputChange`, to read or set what is typed.
  - `CommandInput` takes `autoFocus` (deferred two frames so an opening overlay cannot steal it), `label`, and `placeholder`.
  - `CommandList` takes `onAction`, `label`, and `renderEmptyState`. Put `onAction` here, not on the items, because Enter is delivered to the list.
  - `CommandGroup` takes `heading`. `CommandItem` and `CommandEmpty` complete the set.
- **CommandMenu / CommandMenuList / CommandMenuSection / CommandMenuItem.** The ⌘K command palette. It is a modal with a search field and a result list, wired through react-aria `Autocomplete` so the arrow keys walk the results while typing continues in the input. It is controlled. Pass `isOpen` and `onOpenChange`, `inputValue` and `onInputValueChange`, a `label`, and a `filter` function. Render every item as a child and let `filter` hide the rest. Filtering through `filter` is what highlights the top match, so Enter works without arrowing down. `CommandMenuList` needs `onAction` and `label`. `CommandMenuItem` takes an `icon` and the row label as children. `CommandMenuSection` takes an optional `onTitlePress` and `titleExpanded` that turn the section title into a pressable expander ("Skills ›").
- **Disclosure / DisclosureHeader / DisclosurePanel / DisclosureGroup.** An expandable section. `DisclosureHeader` is the trigger row, and its optional `summary` previews the contents while collapsed. `DisclosurePanel` is the collapsible body. `DisclosureGroup` is an accordion of several.
- **EdgeFade.** A progressive blur with a gradient over it, placed absolutely on one edge of its positioned parent, so content blurs and fades into the surface there. Props: `side` (`top|bottom|left|right`), `color` (the surface, default `var(--color-card)`), `className` for its reach, such as `w-80` or `h-32`, and its layer. The Film Studio timeline edges and the My Outputs selection dock use it.
- **FloatingActionDock.** A bar floating at the bottom centre for state the user just created ("Unsaved changes", "3 selected"). `anchor="container"` centres it on the nearest positioned ancestor, such as a main column beside a sidebar, instead of the window. That ancestor must not be the scroller. `backdrop` draws behind the bar along the bottom edge and fades with it, such as an **EdgeFade**. Required props: `isOpen`, which drives a 200ms enter and exit and unmounts the dock once closed, and `label`, which names its `role="region"`. It provides only the layer and the motion. You supply the buttons inside, and you adjust the surface through `className`, not new variants. It sets `inert` while closed so focus leaves with it, and it reduces to a plain fade under `prefers-reduced-motion`.

## Navigation

- **Tabs / TabsList / TabsTrigger / TabPanel / TabsContent.** Tabbed navigation on react-aria-components. `TabsContent` is an alias for `TabPanel`.

## Data

- **DataTable / DataTableToolbar / DataTableTabs / DataTableSearch / DataTableBulkActions / DataTableContent / DataTableHeader / DataTableBody / DataTableRow / DataTableHead / DataTableCell / DataTableCheckbox / DataTableEmpty / DataTablePagination.** The full table kit. Never use a raw `<table>`.
  - `DataTableBody` takes `isRefreshing`, which dims the rows and sets `aria-busy` while a new result set loads. Filtering and paging then keep the toolbar mounted instead of swapping the page for a skeleton. Keep `DataTableSkeleton` for the first load, when there is nothing to dim.
  - `DataTableSearch` takes `children`, a status or an action pinned to the right end of the search row.
  - `DataTableEmpty` wraps an `Empty` inside the table layout.
- **DataTableSkeleton.** The loading state for `DataTable`.
- **DetailTable.** Label and value rows for a read-only detail view. Takes `{ title?, rows: { label, value }[] }` and renders nothing when `rows` is empty.
- **Editable / EditablePreview / EditableInput / EditableSubmit / EditableCancel.** Inline-editable text. `EditablePreview` is the read view. The other three form the edit mode. `inputVariant="subtle"` suits dense panels.
- **FilterBar** (`ui/components/FilterBar/FilterBar`). A search-and-filter bar in the Shopify style. Applied filters show as `Field is Value` tokens, and one caret opens either the field picker or that field's value editor. Built on react-aria `Autocomplete`, `ListBox`, and `Popover`.
  - It is controlled. Pass `fields`, `filters`, and `onFiltersChange`, and optionally `onSearchChange` for the free-text term.
  - `scope` and `actions` are slots. Saved views go on the left, and column, sort, and save controls go on the right.
  - `size="sm"` makes the bar 28px tall, the height of a `Button` at `size="sm"`, for a toolbar that shares a row with one.
  - Value editors come from a registry (`multiSelect`, `singleSelect`, `text`). Add your own with `editors={{ myKey: MyEditor }}` and point a field's `editor` at it. Never fork this component to add a field type.
  - `encodeFilters` and `decodeFilters` in `FilterBar/filter-codec` round-trip the filter set through one URL param.
  - For a custom bar or editor, import `FilterToken`, `FilterOptionList`, `useFilterBar` (`FilterBar/use-filter-bar`), and `useFilterOptions` (`FilterBar/use-filter-options`) from their own files. The types are in `FilterBar/types`.

## Media and upload

- **ImageStack.** A fanned pile of `MediaImage` cards that stands for a multi-selection in the space of one thumbnail. Adding an image deals a card out, and removing one pulls it back. Props: `images` (`{ key, src }[]`, front to back), `label` (required, because the cards are `aria-hidden` and the wrapper is the `role="img"`), `maxCards` (default `3`), `spread` (degrees per step, default `10`), `offset` (px per step, default `5`), and `className`. Fixed at `size-10` unless `className` says otherwise. Show the true count in adjacent text, not with more cards. Also exports `cardPose(depth, spread, offset)`.
- **HiddenFileInput.** The system file picker, a hidden `<input type="file">`. Open it with `ref.current?.click()` from a `Button`, a menu item, or a tile. Props: `ref`, `accept` (the comma-separated attribute string), `multiple`, `directory` (pick a whole folder), and `onSelect(files)`, which receives a `File[]` and is not called when nothing was picked. It clears itself after every pick, so the same file can be picked twice in a row.
- **ImageViewer.** One picture, full screen, on a dark overlay, with the same zoom as the studio lightbox. Props: `src`, `alt`, `isOpen`, and `onClose`. Escape, the close button, and a click outside the picture close it. The `=`, `-`, and `0` keys zoom in, zoom out, and reset. Use it where a page shows one picture and has no gallery, such as a docs screenshot. In the studio, open images through the lightbox gallery in `common/shared/ui/lightbox`, which adds stepping, editing, and download.
- **ImageZoomStage.** A picture that zooms inside its frame, and the stage that `ImageViewer` and the studio lightbox both render. Wheel, trackpad pinch, and touch pinch zoom around the pointer, a drag pans while zoomed, and a click toggles between fit and zoomed. It floats `ImageZoomControls` over the bottom edge of the picture. Pass `src`, `alt`, and the four values `useImageZoomState(src)` from `ui/hooks/useImageZoomState` returns (`zoom`, `setZoom`, `zoomSmooth`, `boundsRef`). Optional: `imageKey`, `attachImage`, `imageClassName`, `imageStyle`, `onLoad`, `onError`, and `className`. The pure zoom model is in `ui/lib/image-zoom`.
- **ImageZoomControls.** The zoom out, level, and zoom in pill. Props: `zoom` and `setZoom`. The level button resets to fit. `ImageZoomStage` already renders it.
- **ImageUploadZone.** A drag-and-drop image uploader.
- **MediaImage.** The `<img>` primitive. It reserves `aspectRatio` (default `'1'`, dropped once the image loads) and pulses `bg-secondary` until the bitmap arrives, so a loading image never shifts the layout. It requires `alt` and takes `src`, `ref`, and any img attribute. It sets `draggable={false}` and draws a `border-overlay` hairline, a contrast edge rather than a coloured ring. Never add a `border` on top of it.
  - `MediaTile` renders `MediaImage` inside itself, so a tile, thumbnail, cover, chip, or grid cell still goes through `MediaTile` with `MediaTileImage`. Use `MediaImage` directly only for a plain non-interactive picture that is not a tile: a detail or hero image, a small cover in a table cell, or the image inside a container that already owns focus, selection, and overlays.
  - It also exports `useDeferredImageSrc(src)`, which keeps the previous src until the next one has decoded, for swaps from a blob URL to a remote one.
- **MediaTile.** A compound image tile for grids such as uploads, asset pickers, and galleries. Pass `selected` and `onSelect` on the root for a selectable tile. `onSelect` receives `{ toggle, range }` for Cmd/Ctrl and Shift clicks. A click or Enter on a nested button or link does not fire `onSelect`. `size` is `md` (default) or `sm` for tiles under about 120px. Sub-parts are exported as flat names:
  - `MediaTileImage` renders the picture. Pass `dimmed` to blur it whenever a status or error overlay sits on top. Nothing dims it automatically.
  - `MediaTileStatus` is a centred label over the tile, such as "Analysing".
  - `MediaTileError` is a failure label with an optional `onRetry`. `retryButtonProps` overrides the retry button.
  - `MediaTileSelectBadge` (variant `check` or `add`) reads `selected` from the root.
  - `MediaTileRemove` is the hover × button. It extends `ButtonProps`, so `variant`, `size`, and `children` can be overridden.
  - `MediaTileHoverActions` is the top-right slot for custom buttons.
  - `MediaTileBadge` is a corner slot for a `Badge` or a duration chip. `position` defaults to `bottom-right`, and the offset scales with the tile `size`.

## Icons

- **Icon.** The icon wrapper: `<Icon icon={IconName} size="xxs|xs|sm|md|lg|xl" />`, default `md`. Never render a raw icon component as JSX. Icons come from `@tabler/icons-react` only.
- **IconBadge.** A compact, non-interactive container for a leading or status icon. Variants: `subtle|primary|info|warning|outline`. Sizes: `xxs|xs|sm|default|lg`.

## Utilities

- **BlurredStagger.** Reveals a string one character at a time, each fading in from an 8px blur. Props: `text` (a plain string, not children), `duration` (per character, default `0.3`), and `className`. Renders a `<span>` in which every character is its own `motion.span`, so keep it to a headline-length string.
- **cn** from `ui/lib/utils`. Merges Tailwind classes. Use it for every conditional class.

## Rules

1. Check this file before you create a primitive. If something close exists, extend it or compose it. Do not rewrite it.
2. App code uses no raw interactive HTML: `<input>`, `<button>`, `<select>`, `<textarea>`, `<a>`, `<table>`. Use the primitive above. Structural elements such as `<div>`, `<span>`, `<p>`, `<h1>` to `<h6>`, `<img>`, and `<nav>` are fine.
3. Icons come from `@tabler/icons-react` only. Never use `lucide-react`, `@heroicons/*`, `react-icons`, or inline SVGs.
4. Use theme tokens only, never hex colours. Use Tailwind tokens such as `bg-primary` and `text-muted-foreground`.
5. Import from the direct subpath: `import { Button } from 'ui/components/Button'`, never `from 'ui'`.
