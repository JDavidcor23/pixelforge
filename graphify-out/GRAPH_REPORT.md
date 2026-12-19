# Graph Report - game-creation-harness  (2026-12-14)

## Corpus Check
- 707 files · ~391,226 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 12 file(s) not represented in the graph (top: (none) 8, .toml 2, .pen 1)

## Summary
- 4923 nodes · 12397 edges · 282 communities (196 shown, 86 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 288 edges (avg confidence: 0.87)
- Token cost: 649,264 input · 0 output

## Graph Freshness
- Built from commit: `c7eec974`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- document.rs
- createEmptyBuffer
- ai-generation.ts
- CanvasArea.tsx
- timeline-ops.ts
- json
- LibrarySidebar.tsx
- ts-core.judgment-day.test.ts
- privacy/page.tsx
- useAnimateTab.hook.ts
- types/audio.ts
- mod.rs
- lib/timeline-view.ts
- animation-job-ledger.ts
- constants/index.ts
- WasmDocument
- src/types/index.ts
- sound-timeline.slice.ts
- useEditorUIStore
- pixel-core.ts
- animation.ts
- PixelKernels
- ColorPicker.tsx
- useCanvasInteraction.hook.ts
- useSpriteEditorStore
- LoginPage.tsx
- types/audio.ts
- catalog-subscription.test.ts
- QualitySamplePreview.tsx
- Document
- mascot-scene-state.ts
- animate.ts
- history.rs
- pixellab-animate-harness.ts
- useImportSpriteSheet.hook.ts
- editor/package.json
- document-asset-bus.service.ts
- motion.ts
- useCreateSound.hook.ts
- audio-engine.ts
- sound-library.ts
- build-screen.md
- createUISlice
- auth.service.ts
- timeline-player.ts
- src-ts/ts-core.ts
- useEditorPrefsStore
- useDeleteAccountDialog.hook.ts
- 0014 — Build screen: chat + live Phaser preview, one asset catalog
- index.test.ts
- SpriteEditorLayout.tsx
- downscale.rs
- document-persistence.controller.assets.test.ts
- useAssetsPanel.hook.ts
- types/timeline.ts
- animation.types.ts
- mascot-scene.ts
- audio-storage.service.ts
- startDocumentPersistence
- engineer-feature.js
- quantize.rs
- dependencies
- dirty_and_evicted_of
- persistence.ts
- collect-ai-jobs/index.ts
- constants/audio.ts
- PixelForge IA (AGENTS.md)
- assets.store.ts
- PixelCore
- audio-engine.test.ts
- ref_react
- TweakPanel.tsx
- useBottomToolbar.hook.ts
- useMascotScene.hook.ts
- document-persistence.controller.test.ts
- mascot-city.ts
- tokens/package.json
- document-persistence.controller.ts
- Deferred: scaling the sound editor
- core-config.ts
- scripts
- ai-generation.ts
- legacy-draft-migration.service.ts
- DocumentRepository port
- Synthetic Architect design system
- scripts
- core/ts-core.ts
- PixelBuffer
- Animation flow (PixelLab)
- resolve-document-repository.service.ts
- Zustand store (diagram node)
- Five-phase scaling plan
- Phase 7: Rust Document/History
- edit-history Capability
- core/package.json
- ref_node_fs
- pixel-core Capability
- 2026-11-07 — Why the asset catalog is rebuilt instead of saved
- file-menu.ts
- Sprite flow
- apps/editor/api/ai/ functions
- Phase 5: Rust Flood-Fill
- AssetType
- compilerOptions
- Game creation harness — engineering brief
- steps
- quantize.oracle-parity.test.ts
- devDependencies
- Phase 4: packages/core Rust Scaffold
- wasm-document-core.test.ts
- kernels.ts
- ai-jobs.store.ts
- mascot-font.ts
- useTopBar.hook.ts
- 2026-10-28 — Every sprite is a file from the moment you create it
- useSaveIndicator.hook.ts
- pack_rgba
- PixelForge Architecture Overview
- WasmPixelCore (diagram node, behind flag)
- bindings.rs (diagram node, only wasm-bindgen boundary)
- export-utils.ts
- GridBackground.tsx
- workspace-build Capability
- 0011 — Lock an explicit animation reference (canvas frame or Asset)
- quantize-downscale.fuzz.test.ts
- vercel-functions-dev.ts
- useReferencePicker.hook.ts
- mascot-sprite.ts
- useVariationsPanel.hook.ts
- 0008 — Lossless canvas resize with a cut-strips undo entry
- 0009 — Animation provider port and animation harness
- Deploy: server-owned animation jobs (`ai_jobs` + `collect-ai-jobs`)
- useWavePanel.hook.ts
- src-ts/index.ts
- check-bench.ts
- cleancode-agent definition
- animation-harness.ts
- 2026-10-15 — When "just add a note" quietly breaks your own animation
- build-level.md
- 2026-10-11 — Resizing a sprite without losing its layers
- useColorPicker.hook.ts
- index.tsx
- Game concept
- focus-ring.ts
- Handoff — after build screen phase 3 (sprite-asset-deep-link)
- HeroSection.tsx
- sprite-pipeline.ts
- bindings.rs
- pf.ts
- useDocumentPersistence.hook.ts
- Granular selector golden rule
- /implementar command
- D6: flat Rust API surface, u32 handles, no serde
- TimelineTracks.tsx
- Infinite Canvas pattern
- YouTube/Netflix MPEG-DASH/HLS precedent
- Characters
- tsconfig.json
- Reference to zustand-agent.md
- ADR template
- Learning-log template
- architecture-decision skill
- editor/postcss.config.mjs
- vercel.json
- Level design
- Narrative
- landing/postcss.config.mjs
- D1: PixelBuffer{w,h,data:Uint8ClampedArray}
- D3: core owns the document
- D11: DESIGN.md stays at repo root
- Client-side localStorage API key storage
- Scalable assets in the browser - research notes
- Figma dynamic page loading precedent
- Google Maps tiles/LOD precedent
- Reference counting
- /implementar command (Pencil -> code pipeline)
- Full review checklist
- No magic values rule
- Per-app navigation rules
- Component/hook/service separation
- rules-agent definition
- 5 Zustand antipatterns
- Store-of-slices pattern
- Reference to AGENTS.md as single source of truth
- cleancode-agent (referenced)
- Contextual Skill Loading rule
- design-agent (referenced)
- frontend-agent (referenced)
- CI job: test / bench / typecheck
- rules-agent
- zustand-agent
- Geist font Google Fonts <link>
- #root + main.tsx mount point
- NEXT_PUBLIC_EDITOR_URL var
- AI-notes vs owner-written authorship policy
- AI notes README
- pnpm workspaces (monorepo)
- React Server Components and 'use client'
- SPA (Single Page Application)
- SSR vs CSR
- Vite build tool
- Code map: where each piece lives
- flood-fill/quantize/downscale modules
- Content-addressable / immutable data
- Cursor-based pagination
- Flyweight pattern
- List virtualization / windowing
- LRU cache
- Memory budget
- Metadata / blob separation
- Performance budget
- Prefetching / read-ahead buffer
- Response streaming
- Shadow mode / dark launch
- Design tools guide (impeccable + Emil Kowalski skills + Pencil)
- Emil Kowalski motion/polish skills
- PixelForge vision lifecycle diagram (SVG)
- createAudioSynthSlice
- ref_vitest
- colors.ts / tokens.css sync requirement
- @theme inline Tailwind token mapping
- Game playback UI: implementation spec (T4 / S4)
- pixelforge-core
- pnpm workspace packages config
- PixelForge IA product purpose
- Sound editor capabilities
- Core mechanic
- Game feel and animation
- SoundEditorLayout.tsx
- PixelForge build manual
- useColorInputs
- .frame_paste
- 2026-10-14 — The canvas is a draft, Assets is the library: why "Save As" had nowhere to go
- PixelForge IA — Vision and milestones
- Playtest
- createIndexedDbAssetLibraryRepository
- createAudioUISlice
- Navbar.tsx
- types/timeline-view.ts
- makeFakeCanvasContext
- Build screen architecture — study notes
- (landing)/page.tsx
- quantize.ts
- useImportLibraryAssets.hook.ts
- createLayerSlice
- doc.resize command
- mascot.types.ts
- Four-step dark ladder palette
- Phased Migration Approach (0-7)
- document-persistence.controller.wasm-gate.test.ts
- createAudioPlaybackSlice
- PixelForge studio harness
- Handoff: game-creation harness (an isolated Claude that builds games in PixelForge)
- PixelKernels Interface
- launch.sh
- ADR 0006: DocumentRepository port + IndexedDB adapter
- Studio Director
- ADR 0002: Single dispatch(cmd) seam; core owns the document
- D6: Flat Rust API, No Serde Decision
- Stage 6: Publishing to AWS (planned)
- pnpm-workspace.yaml
- vite.config.ts
- useTipBar.hook.ts
- memoryStorage
- scripts
- Game creation harness
- Specs
- design-agent.md
- engineer-feature/SKILL.md
- .frame_remove

## God Nodes (most connected - your core abstractions)
1. `useSpriteEditorStore` - 98 edges
2. `useSoundsStore` - 95 edges
3. `createEmptyBuffer()` - 84 edges
4. `FOCUS_RING` - 69 edges
5. `MOTION` - 64 edges
6. `AssetType` - 53 edges
7. `useAssetsStore` - 49 edges
8. `Document` - 49 edges
9. `useEditorUIStore` - 44 edges
10. `putPixel()` - 42 edges

## Surprising Connections (you probably didn't know these)
- `Tasks` --references--> `buildAssetLibraryItems()`  [INFERRED]
  odd/tasks/animation-reference-lock.md → apps/editor/src/lib/asset-library-items.ts
- `Context` --references--> `useTimeline()`  [INFERRED]
  docs/adr/0014-build-screen-chat-preview-and-asset-catalog.md → apps/editor/src/sprites/hooks/useSpriteEditorStore.hook.ts
- `Decision` --references--> `AssetLibraryItem`  [INFERRED]
  docs/adr/0010-canvas-is-always-an-asset.md → apps/editor/src/types/ai-generation.ts
- `Log` --references--> `useBackToBuild()`  [INFERRED]
  odd/tasks/sprite-asset-deep-link.md → apps/editor/src/hooks/useBackToBuild.hook.ts
- `Tasks` --references--> `useBackToBuild()`  [INFERRED]
  odd/tasks/sprite-asset-deep-link.md → apps/editor/src/hooks/useBackToBuild.hook.ts

## Import Cycles
- 2-file cycle: `apps/editor/src/services/animation-provider.service.ts -> apps/editor/src/services/pixellab-animation.service.ts -> apps/editor/src/services/animation-provider.service.ts`
- 2-file cycle: `apps/editor/src/types/file-menu.types.ts -> apps/editor/src/types/index.ts -> apps/editor/src/types/file-menu.types.ts`
- 4-file cycle: `apps/editor/src/lib/core/core-config.ts -> apps/editor/src/lib/core/pixel-core.ts -> apps/editor/src/lib/core/ts-core.ts -> apps/editor/src/lib/core/kernels.ts -> apps/editor/src/lib/core/core-config.ts`
- 5-file cycle: `apps/editor/src/lib/core/core-config.ts -> apps/editor/src/lib/core/wasm-pixel-core-resolver.ts -> apps/editor/src/lib/core/pixel-core.ts -> apps/editor/src/lib/core/ts-core.ts -> apps/editor/src/lib/core/kernels.ts -> apps/editor/src/lib/core/core-config.ts`

## Hyperedges (group relationships)
- **Rust/Wasm core CI quality gates** — _github_workflows_ci_rust_core_job, _github_workflows_ci_wasm_size_budget, _github_workflows_ci_drift_check, _github_workflows_ci_cargo_deny_check [EXTRACTED 0.95]
- **Rust domain modules -> bindings.rs -> wasm-pack pkg/ build pipeline** — docs_architecture_svg_rust_document_rs, docs_architecture_svg_rust_history_rs, docs_architecture_svg_rust_pixels_mod_rs, docs_architecture_svg_rust_flood_fill_rs, docs_architecture_svg_rust_quantize_rs, docs_architecture_svg_rust_downscale_rs, docs_architecture_svg_rust_bindings_rs, docs_architecture_svg_wasm_pack_pkg [EXTRACTED 1.00]
- **Two-Seam Wasm Boundary Architecture** — openspec_changes_migrate_to_rust_core_design_pixelkernels_interface, openspec_changes_migrate_to_rust_core_design_document_struct, openspec_changes_migrate_to_rust_core_design_d5_two_seams [EXTRACTED 1.00]
- **Design-agent to frontend-agent to clean-code-agent pipeline** — agents_design_agent, agents_frontend_agent, agents_clean_code_agent [EXTRACTED 1.00]
- **Judgment-Day Review and Fix Cycle** — openspec_changes_migrate_to_rust_core_tasks_judgment_day_process, openspec_changes_migrate_to_rust_core_design_command_undoability_decision, packages_core_learning_trap_poisons_object [INFERRED 0.75]
- **Repository pattern shared across sprite and audio persistence** — docs_ai_notes_deferred_audio_repository_pattern, readme_documentrepository_port, docs_ai_notes_deferred_audio_adr0006_ref [INFERRED 0.75]
- **AnimationProvider port and PixelLab adapter pattern** — docs_adr_0009_animationprovider_port, docs_adr_0009_pixellab_adapter, apps_editor_src_lib_readme_animation_flow [INFERRED 0.85]
- **DocumentRepository port with IndexedDB (default) and Supabase (planned) adapters** — docs_architecture_svg_documentrepository_port, docs_architecture_svg_indexeddb_adapter, docs_architecture_svg_supabase_planned, docs_adr_0006_indexeddb_persistence_port_doc [INFERRED 0.85]
- **PixelCore port & adapters seam (TsPixelCore / WasmPixelCore / PixelKernels)** — docs_architecture_svg_pixelcore_port, docs_architecture_svg_tspixelcore, docs_architecture_svg_wasmpixelcore, docs_architecture_svg_pixelkernels [INFERRED 0.85]
- **Discovering the Real Wasm Boundary Performance Cost** — packages_core_learning_wasm_bindgen_copy_mechanism, packages_core_learning_scanline_rewrite_note, openspec_changes_migrate_to_rust_core_baseline_bench_phase5f_scanline_result [INFERRED 0.85]
- **Granular Zustand selector convention enforced across agents** — _claude_agents_frontend_agent_zustand_granular_selectors, _claude_agents_clean_code_agent_zustand_granular_selectors, _claude_agents_zustand_agent_granular_selector_pattern, _claude_agents_rules_agent_core_rules [INFERRED 0.85]

## Communities (282 total, 86 thin omitted)

### Community 0 - "document.rs"
Cohesion: 0.09
Nodes (38): CHANNELS, DEFAULT_FPS, DEFAULT_FRAME_DURATION_MS, DEFAULT_OPACITY, doc_replace_rejects_a_huge_frame_count_on_a_zero_sized_canvas_instead_of_attempting_a_multi_gb_allocation(), doc_replace_rejects_mismatched_buffer_length(), doc_replace_swaps_canvas_and_is_undoable(), doc_resize_1x1_edge_case_round_trips() (+30 more)

### Community 1 - "createEmptyBuffer"
Cohesion: 0.06
Nodes (61): TRANSPARENT_COLOR, makeFullBuffer(), rgbaToHex(), BucketStats, dominantColor(), downscalePixels(), downscaleTo(), EMPTY_BUFFER (+53 more)

### Community 2 - "ai-generation.ts"
Cohesion: 0.14
Nodes (20): clampSize(), handler(), json(), RetroDiffusionApiResponse, stripDataUri(), RETRO_DIFFUSION_DEFAULT_STRENGTH, RETRO_DIFFUSION_DEFAULT_STYLE, RETRO_DIFFUSION_ENDPOINT (+12 more)

### Community 3 - "CanvasArea.tsx"
Cohesion: 0.16
Nodes (18): getDrawOffset(), screenToPixel(), CanvasArea(), getDrawOffset(), GridOverlay(), GridOverlayProps, SelectionOverlay(), usePropertiesTab() (+10 more)

### Community 4 - "timeline-ops.ts"
Cohesion: 0.08
Nodes (50): DEFAULT_CLIP_GAIN_DB, DEFAULT_CLIP_SPEED, DEFAULT_TRACK_ID_PREFIX, DEFAULT_TRACK_KINDS, DEFAULT_TRACK_NAMES, DEFAULT_TRACK_VOLUME, GAIN_DB_MAX, GAIN_DB_MIN (+42 more)

### Community 5 - "json"
Cohesion: 0.06
Nodes (19): main(), main(), main(), respond(), classify(), decide(), last_studio_message(), main() (+11 more)

### Community 6 - "LibrarySidebar.tsx"
Cohesion: 0.12
Nodes (19): SoundEditorLayout(), DeleteSoundDialog(), LibraryEmptyState(), LibraryEmptyStateProps, LibraryFilters(), useLibraryFilters(), LibrarySearch(), useLibrarySearch() (+11 more)

### Community 7 - "ts-core.judgment-day.test.ts"
Cohesion: 0.05
Nodes (53): packPoints(), packRgba(), RGBA_BYTE_SHIFT, ContractCase, GREEN, implementations, makeDoc(), RED (+45 more)

### Community 8 - "privacy/page.tsx"
Cohesion: 0.21
Nodes (14): nextConfig, Footer(), LegalDocument(), Navbar(), Wordmark(), LEGAL_LAST_UPDATED, PRIVACY_POLICY_SECTIONS, TERMS_OF_USE_SECTIONS (+6 more)

### Community 9 - "useAnimateTab.hook.ts"
Cohesion: 0.05
Nodes (45): ANIMATION_ALREADY_RUNNING_ERROR, ANIMATION_ELAPSED_TICK_MS, ANIMATION_GENERATING_HINT, ANIMATION_GENERATING_LABEL, ANIMATION_HINT_SEPARATOR, ANIMATION_POLL_INTERVAL_MS, ANIMATION_POLL_MAX_CONSECUTIVE_ERRORS, ANIMATION_POLL_TIMEOUT_MS (+37 more)

### Community 10 - "types/audio.ts"
Cohesion: 0.10
Nodes (25): NewAssetInput, SoundDetailHeaderProps, dropListedSounds(), hydrateListedSounds(), HydrateListedSoundsDeps, mergeListedSounds(), WavePanelProps, asset (+17 more)

### Community 11 - "mod.rs"
Cohesion: 0.17
Nodes (37): buffer_len(), bytes_equal(), CHANNELS, clone_buffer(), clone_buffer_is_an_independent_copy(), diff_rect(), diff_rect_finds_the_tight_bounding_box(), diff_rect_identical_buffers_is_none() (+29 more)

### Community 12 - "lib/timeline-view.ts"
Cohesion: 0.08
Nodes (50): SNAP_GRID_SECONDS, ADD_TO_TIMELINE_KEY, CLIP_INSPECTOR, CLIP_WAVE, CLOCK_CENTISECONDS, FILES_DRAG_TYPE, OPEN_SOUND_KEY, PLAYHEAD_LARGE_STEP_MULTIPLIER (+42 more)

### Community 13 - "animation-job-ledger.ts"
Cohesion: 0.09
Nodes (48): ANIMATION_RECOVER_FAILED_PREFIX, ANIMATION_RECOVER_PROCESSING_STATE, ANIMATION_RECOVER_SUCCESS_NOTICE, ANIMATION_RECOVER_UNREACHABLE_STATE, ANIMATION_JOB_LEDGER_SETTLED_LIMIT, createLedgerRecoverDeps(), saveAnimationToAssets(), useAnimationJobRecovery() (+40 more)

### Community 14 - "constants/index.ts"
Cohesion: 0.05
Nodes (57): AI_QUALITY_SAMPLE_COPY_FEEDBACK_MS, AI_QUALITY_SAMPLE_NATIVE_SIZE, AI_QUALITY_SAMPLE_PROMPT, AI_QUALITY_SAMPLE_SEED, AI_QUALITY_SAMPLE_SRC, AI_SPRITE_DEFAULT_SIZE_BY_ASSET_TYPE, AI_SPRITE_SIZES, ALPHA_TRANSPARENT_THRESHOLD (+49 more)

### Community 16 - "src/types/index.ts"
Cohesion: 0.05
Nodes (46): SPRITE_EDITOR_DEFAULTS, SPRITE_EDITOR_PALETTE, SPRITE_EDITOR_TIMELINE, PREFS_STORAGE_KEY, fakeFloodFill, makeDoc(), makeLayer(), cloneFrames() (+38 more)

### Community 17 - "sound-timeline.slice.ts"
Cohesion: 0.08
Nodes (24): DEFAULT_PROJECT_NAME, DEFAULT_PX_PER_SECOND, ZOOM_STEP, isSameSnapshot(), pushHistory(), addClipFromAsset(), clipSourceSpan(), renameTrack() (+16 more)

### Community 18 - "useEditorUIStore"
Cohesion: 0.14
Nodes (28): BOTTOM_PANEL_TABS, CANVAS_MIN_SIZE, INSPECTOR_TABS, SPRITE_EDITOR_LAYOUT, useBottomPanel(), useSpriteEditorLayout(), useCreateTab(), useInspector() (+20 more)

### Community 19 - "pixel-core.ts"
Cohesion: 0.04
Nodes (42): Command, DispatchResult, DocMetaSnapshot, FrameMeta, LayerMeta, PixelCore, toLayerMeta(), toMetaSnapshot() (+34 more)

### Community 20 - "animation.ts"
Cohesion: 0.06
Nodes (57): handler(), json(), ANIMATION_BUSY_MESSAGE, ANIMATION_CANCEL_HINT, ANIMATION_CANCEL_LABEL, ANIMATION_CHECK_AGAIN_LABEL, ANIMATION_DISCARD_HINT, ANIMATION_DISCARD_LABEL (+49 more)

### Community 21 - "PixelKernels"
Cohesion: 0.05
Nodes (26): here, source, wasmPath, here, wasmPath, here, sourceCanvas, wasmPath (+18 more)

### Community 22 - "ColorPicker.tsx"
Cohesion: 0.11
Nodes (20): COLOR_PICKER, CollapsibleSection(), CollapsibleSectionProps, useCollapsibleSection(), ColorInputs(), ColorInputsProps, ColorPicker, HueSlider() (+12 more)

### Community 23 - "useCanvasInteraction.hook.ts"
Cohesion: 0.12
Nodes (30): SPRITE_EDITOR_KEYBOARD, SPRITE_EDITOR_VIEWPORT, ADR-0008, useCanvasSizePopover(), bresenhamLine(), KonvaPointerEvent, useCanvasInteraction(), KonvaPointerEvent (+22 more)

### Community 24 - "useSpriteEditorStore"
Cohesion: 0.14
Nodes (42): useLeftSidebar(), useLayerPanel(), getFrameAtClientX(), getFramesInViewportRange(), useTimelineBar(), useAnimationPlayback(), useAddFrame(), useAddLayer() (+34 more)

### Community 25 - "LoginPage.tsx"
Cohesion: 0.09
Nodes (23): App(), BuildScreen, ADR-0014, AuthForm(), AuthFormProps, SUBMIT_LABEL, SUBMITTING_LABEL, GoogleButton() (+15 more)

### Community 26 - "types/audio.ts"
Cohesion: 0.16
Nodes (19): DEFAULT_DECAY_SHARE, TWEAK_PARAMS, TWEAK_RANGES, TWEAK_SLIDER, clamp(), perturbSynthParams(), drift(), signed() (+11 more)

### Community 27 - "catalog-subscription.test.ts"
Cohesion: 0.06
Nodes (34): BUILD_PANEL_TAB_ITEMS, BUILD_PANEL_TABS, BUILD_SCREEN_COPY, LIBRARY_ACTIVE_FILTER, LIBRARY_FILTER_ITEMS, LIBRARY_FILTERS, ADR-0014, toAssetName() (+26 more)

### Community 28 - "QualitySamplePreview.tsx"
Cohesion: 0.17
Nodes (16): DeleteAccountDialog(), DeleteAccountDialogProps, AccountDeletedNotice(), useAccountDeletedNotice(), EditorLayout(), ModalPortal(), ApiKeyField(), ApiKeyFieldProps (+8 more)

### Community 29 - "Document"
Cohesion: 0.17
Nodes (5): DispatchResult, doc_resize_preserves_ids_and_metadata_across_multiple_frames_and_layers(), Document, stroke_lifecycle_writes_pixels_and_is_undoable(), undo_memory_reference_scenario_a_single_pixel_stroke_retains_8_bytes()

### Community 30 - "mascot-scene-state.ts"
Cohesion: 0.10
Nodes (33): AIR_BOLT_Y_OFFSET, CROUCH_HURTBOX_TOP_OFFSET_PX, DODGE_CLEARANCE_PX, DODGE_HOP_HEIGHT_PX, ENEMY_BOLT_OFFSCREEN_X, ENEMY_KNOCKBACK_PX, GROUND_BOLT_Y_OFFSET, GROUND_ENEMY (+25 more)

### Community 31 - "animate.ts"
Cohesion: 0.05
Nodes (63): describeDetail(), handler(), json(), PixelLabSubmitResponse, readEnv(), recordServerJob(), validBody, ADR-0009 (+55 more)

### Community 32 - "history.rs"
Cohesion: 0.10
Nodes (33): bytes_of_frame(), bytes_of_snapshot(), doc_resize_entry_bytes_is_the_sum_of_its_strips(), DocSnapshotRecord, entry_bytes(), eviction_drops_oldest_first_once_budget_exceeded(), eviction_enforces_max_entries(), eviction_never_drops_the_just_pushed_entry_even_if_it_alone_exceeds_budget() (+25 more)

### Community 33 - "pixellab-animate-harness.ts"
Cohesion: 0.12
Nodes (21): PIXELLAB_ANIMATE_PATHS, AnimationModel, args, BackgroundJob, Base64Image, benchmarkable, CaseResult, framesArg (+13 more)

### Community 34 - "useImportSpriteSheet.hook.ts"
Cohesion: 0.10
Nodes (29): IMPORT_SPRITE_SHEET_ERRORS, SPRITE_ANIMATION, SPRITE_IMPORT_MAX_FRAMES, SPRITE_IMPORT_MAX_NATIVE_SIZE, pixelBufferToDataUri(), decodeSheet(), decodeSingle(), FILE_READERS (+21 more)

### Community 35 - "editor/package.json"
Cohesion: 0.11
Nodes (25): devDependencies, babel-plugin-react-compiler@1.0.0, fake-indexeddb@^6.2.5, tailwindcss@^4, @tailwindcss/postcss@^4, @types/node@^20, @types/react@^19, @types/react-dom@^19 (+17 more)

### Community 36 - "document-asset-bus.service.ts"
Cohesion: 0.17
Nodes (18): ASSET_DEEP_LINK_PARAM, useSpriteAssetDeepLink(), openSoundDeepLink(), openSpriteDeepLink(), readAssetDeepLinkId(), SoundDeepLinkDeps, SpriteDeepLinkDeps, withoutAssetDeepLink() (+10 more)

### Community 37 - "motion.ts"
Cohesion: 0.11
Nodes (25): ANIMATION_REFERENCE_ASSETS_EMPTY, ANIMATION_REFERENCE_CANVAS_EMPTY, ANIMATION_REFERENCE_CHIP_PREFIX, ANIMATION_REFERENCE_CHIP_PROMPT, ANIMATION_REFERENCE_CLOSE_LABEL, ANIMATION_REFERENCE_PICKER_DESCRIPTION, ANIMATION_REFERENCE_PICKER_TITLE, ANIMATION_REFERENCE_SOURCE_ASSETS (+17 more)

### Community 38 - "useCreateSound.hook.ts"
Cohesion: 0.07
Nodes (46): DEFAULT_SOUND_KIND, DUPLICATE_NAME_SUFFIX, ELEVENLABS_DEFAULT_VOICE_ID, IMPORT_ACCEPT, IMPORT_ALLOWED_EXTENSIONS, IMPORT_ALLOWED_MIME_TYPES, MODE_TO_TAG, MPEG_MIME_TYPE (+38 more)

### Community 39 - "audio-engine.ts"
Cohesion: 0.14
Nodes (15): WAV_EXTENSION, AudioEngine, audioEngine, buildSynthChain(), calculateDefaultDuration(), createWhiteNoiseBuffer(), mapFilterType(), msToSec() (+7 more)

### Community 40 - "sound-library.ts"
Cohesion: 0.10
Nodes (34): DELETE_SOUND_KEYS, FALLBACK_SOUND_NAME, LIBRARY_FILTERS, LONG_DURATION_DECIMALS, LONG_DURATION_THRESHOLD_S, MINI_WAVE, MINI_WAVE_BAR_COUNT, PLACEHOLDER_PEAKS (+26 more)

### Community 41 - "build-screen.md"
Cohesion: 0.50
Nodes (3): Log, Specs, Tasks

### Community 42 - "createUISlice"
Cohesion: 0.08
Nodes (4): DEFAULT_QUALITY_TIER, RESIZABLE_PANELS, createUISlice(), EditorUIStore

### Community 43 - "auth.service.ts"
Cohesion: 0.05
Nodes (51): useAuthForm(), useLoginPage(), useResetPasswordPage(), useSettingsPanel(), UseSettingsPanelResult, getLandingUrl(), getSupabaseAnonKey(), getSupabaseUrl() (+43 more)

### Community 44 - "timeline-player.ts"
Cohesion: 0.14
Nodes (18): GAIN_SMOOTHING_S, MIX_EXPORT, PLAYBACK_SCHEDULE_LEAD_S, clipEnd(), dbToGain(), effectiveGain(), hasSoloTrack(), buildMixGraph() (+10 more)

### Community 45 - "src-ts/ts-core.ts"
Cohesion: 0.11
Nodes (25): buildPalette(), diffRect(), dist2(), dominantColor(), downscale(), DownscaleBucket, extractRect(), fillSpanRow() (+17 more)

### Community 46 - "useEditorPrefsStore"
Cohesion: 0.10
Nodes (20): CURSOR_POSITION_FALLBACK, SPRITE_EDITOR_CANVAS, CanvasOverlay(), useCanvasOverlay(), PositionFields(), usePositionFields(), UsePositionFieldsReturn, useCursorPixel() (+12 more)

### Community 47 - "useDeleteAccountDialog.hook.ts"
Cohesion: 0.24
Nodes (10): getFocusable(), useDeleteAccountDialog(), UseDeleteAccountDialogProps, ACCOUNT_DELETED_NOTICE_AUTO_DISMISS_MS, DELETE_ACCOUNT_CONFIRM_WORD, DELETE_ACCOUNT_DEFAULT_ERROR_MESSAGE, DELETE_ACCOUNT_ERROR_MESSAGES, isDeleteAccountConfirmed() (+2 more)

### Community 48 - "0014 — Build screen: chat + live Phaser preview, one asset catalog"
Cohesion: 0.04
Nodes (41): 0010 — The canvas is always a named Assets item, Consequences, Context, Decision, Implementation plan, Out of scope (this plan), Phase 1 — `Save As…` creates a named, typed Assets item, Phase 2 — Rename and recategorize an existing Assets item (+33 more)

### Community 49 - "index.test.ts"
Cohesion: 0.12
Nodes (17): DOCUMENT_SCHEMA_VERSION, StructuralDocSnapshot, timelineToDocumentPayload(), toStrokePoints, BLUE, GREEN, make2x2Buffer(), RED (+9 more)

### Community 50 - "SpriteEditorLayout.tsx"
Cohesion: 0.13
Nodes (17): ASSET_FOLDERS, BottomPanel(), ICON_MAP, ResizeHandle(), ResizeHandleProps, useResizeHandle(), SpriteEditorLayout(), AssetFolderTree() (+9 more)

### Community 51 - "downscale.rs"
Cohesion: 0.11
Nodes (31): alpha_127_vs_128_falls_on_opposite_sides_of_the_fallback_core_threshold(), ALPHA_OPAQUE, BLACK, BUCKET_SHIFT, BUCKET_SLOT_COUNT, BucketStats, build(), cell_range() (+23 more)

### Community 52 - "document-persistence.controller.assets.test.ts"
Cohesion: 0.09
Nodes (11): decodedPixels, makeBinding(), makeDeps(), makeFakeStore(), notify(), memoryStorage(), payloadWithAlpha(), ADR-0015 (+3 more)

### Community 53 - "useAssetsPanel.hook.ts"
Cohesion: 0.10
Nodes (20): DEFAULT_ASSET_TYPE, buildAssetLibraryItems(), ADR-0010, ADR-0011, composeHorizontalSheet(), computeHorizontalSheetLayout(), ADR-0009, downloadFromHref() (+12 more)

### Community 54 - "types/timeline.ts"
Cohesion: 0.11
Nodes (28): HISTORY_LIMIT, CLIP_KEY_SHORTCUTS, EMPTY_HISTORY, purgeAssetFromHistory(), purge(), redoHistory(), TimelineHistory, undoHistory() (+20 more)

### Community 55 - "animation.types.ts"
Cohesion: 0.09
Nodes (23): ANIMATION_GENERIC_ERROR, PIXELLAB_ANIMATE_ROUTE, PIXELLAB_JOB_ROUTE, AnimationProviderError, ADR-0009, createPixelLabAnimationProvider(), KNOWN_SERVER_ERROR_CODES, readJson() (+15 more)

### Community 56 - "mascot-scene.ts"
Cohesion: 0.16
Nodes (20): AIR_ENEMY, PARTICLE_BURST, PARTICLE_GRAVITY, PARTICLE_SPREAD_PX, PLATFORM, PLATFORM_Y, SQUASH_OFFSET_PX, SUBTITLE_BASELINE_Y (+12 more)

### Community 57 - "audio-storage.service.ts"
Cohesion: 0.08
Nodes (17): AUDIO_STORAGE_BUCKET, useSoundLibraryHydration(), supabase, buildFilePath(), generateId(), listAudioAssets(), StorageError, uploadAudio() (+9 more)

### Community 58 - "startDocumentPersistence"
Cohesion: 0.17
Nodes (20): startDocumentPersistence(), adoptRevision(), currentDocumentId(), discardPendingSaves(), documentFromLibraryAsset(), duplicateAsset(), flush(), handleAssetRemoved() (+12 more)

### Community 59 - "engineer-feature.js"
Cohesion: 0.08
Nodes (22): all, ANGLES, confirmed, DECISION, DEFAULT_SWEEPS, DESIGN, designs, evidence (+14 more)

### Community 60 - "quantize.rs"
Cohesion: 0.24
Nodes (21): alpha_threshold_boundary_is_inclusive_on_the_high_side(), build(), build_palette(), Centroid, colors_zero_still_yields_one_centroid_not_zero(), dist2(), empty_buffer_is_a_safe_no_op(), keeps_fully_transparent_pixels_transparent() (+13 more)

### Community 61 - "dependencies"
Cohesion: 0.10
Nodes (20): dependencies, konva@^10.2.5, lucide-react@^1.8.0, phaser@4.2.1, @pixelforge/core@workspace:*, @pixelforge/tokens@workspace:*, react@19.2.4, react-dom@19.2.4 (+12 more)

### Community 62 - "dirty_and_evicted_of"
Cohesion: 0.14
Nodes (21): clamp_rect_to_buffer(), Direction, After, Before, dirty_and_evicted_of(), DirtyRect, Frame, frame_index_by_id() (+13 more)

### Community 63 - "persistence.ts"
Cohesion: 0.12
Nodes (18): idb@^8.0.4, ANIMATION_JOB_LEDGER_STORAGE_KEY, ASSET_ANIMATIONS_STORE, ASSET_DB_NAME, ASSET_DB_VERSION, ASSET_GENERATIONS_STORE, ASSET_HYDRATE_WAIT_MS, DOCUMENT_DB_NAME (+10 more)

### Community 64 - "collect-ai-jobs/index.ts"
Cohesion: 0.11
Nodes (23): Admin, AiJobRow, assetName(), collectOne(), decodeBase64(), describeDetail(), fetchPixelLabJob(), frameFileName() (+15 more)

### Community 65 - "constants/audio.ts"
Cohesion: 0.08
Nodes (34): ADSR_DEFAULTS, ADSR_LIMITS, ADSR_VIEW, DEFAULT_VOLUME, ELEVENLABS_API_TIMEOUT, FILTER_DEFAULTS, FILTER_LIMITS, FILTER_TYPES (+26 more)

### Community 66 - "PixelForge IA (AGENTS.md)"
Cohesion: 0.12
Nodes (18): cargo-deny advisories/bans/licenses check, packages/core/pkg drift check, CI job: packages/core (Rust/Wasm), Wasm gzip size budget (<150KB), apps/editor, apps/landing, packages/core (Rust/Wasm), packages/tokens (+10 more)

### Community 67 - "assets.store.ts"
Cohesion: 0.05
Nodes (49): ANIMATION_HISTORY_LIMIT, ANIMATION_HISTORY_STORAGE_KEY, ANIMATION_PIPELINE_VERSION, GENERATION_HISTORY_LIMIT, GENERATION_HISTORY_STORAGE_KEY, ASSET_LIBRARY_LIMIT, isNonEmptyString(), isPngDataUri() (+41 more)

### Community 69 - "audio-engine.test.ts"
Cohesion: 0.33
Nodes (11): createMockAnalyserNode(), createMockAudioBuffer(), createMockBiquadFilterNode(), createMockBufferSourceNode(), createMockContextInstance(), createMockGainNode(), createMockOfflineInstance(), createMockOscillatorNode() (+3 more)

### Community 70 - "ref_react"
Cohesion: 0.09
Nodes (37): NAME_VISIBLE_TAIL_LENGTH, SOUND_NAME_MAX_LENGTH, MAX_PX_PER_SECOND, MIN_PX_PER_SECOND, ZOOM_SLIDER_STEP_PX, useSoundAssetDeepLink(), getAssetKind(), getAssetKindLabel() (+29 more)

### Community 71 - "TweakPanel.tsx"
Cohesion: 0.13
Nodes (19): FOCUS_RING, TransportProps, EnvelopeControls(), FILTER_LABELS, FilterControls(), useFilterControls(), OscillatorControls(), WAVEFORM_ICONS (+11 more)

### Community 72 - "useBottomToolbar.hook.ts"
Cohesion: 0.19
Nodes (14): SPRITE_EDITOR_TOOLS, BottomToolbar(), useBottomToolbar(), ColorSwatch(), ICON_MAP, ToolButton(), ToolButtonProps, useActiveTool() (+6 more)

### Community 73 - "useMascotScene.hook.ts"
Cohesion: 0.16
Nodes (16): MascotScene(), useMascotScene(), UseMascotSceneResult, clamp01(), computeAirDodgeOffset(), computeBolt(), computeEnemy(), computeLevelWipeY() (+8 more)

### Community 74 - "document-persistence.controller.test.ts"
Cohesion: 0.12
Nodes (11): LOCAL_DRAFT_DOCUMENT_ID, DocumentPersistenceController, emptyPayload(), fakeStorage, makeFakeStore(), draft(), payloadWithAlpha(), createInMemoryDocumentRepository() (+3 more)

### Community 75 - "mascot-city.ts"
Cohesion: 0.19
Nodes (15): computePlanePosition(), drawBuildingLayer(), drawBuildingWindows(), drawCityBackground(), drawGeometry(), drawPlane(), GEOMETRY_SHAPES, hashSeed() (+7 more)

### Community 76 - "tokens/package.json"
Cohesion: 0.12
Nodes (17): devDependencies, typescript@^5, vitest@^4.1.4, exports, ./colors, ./tokens.css, typescript, vitest (+9 more)

### Community 77 - "document-persistence.controller.ts"
Cohesion: 0.14
Nodes (24): blankDocument(), createUntitledSprite(), documentFromPixels(), documentHasContent(), documentPreview(), flattenDocumentFrame(), layer(), twoFrameDoc() (+16 more)

### Community 78 - "Deferred: scaling the sound editor"
Cohesion: 0.20
Nodes (9): Deferred: scaling the sound editor, docs/architecture/scalable-assets-research.md (cited), Scaling triggers, Cancel an in-flight AI generation, How to build it, What, What it affects, Why it waited (+1 more)

### Community 79 - "core-config.ts"
Cohesion: 0.12
Nodes (15): getPixelCoreEnvOverride(), isPixelCoreImpl(), PIXEL_CORE_OVERRIDE_KEY, PixelCoreImpl, readEnvOverride(), readLocalStorageOverride(), resolveCore(), resolveCoreImpl() (+7 more)

### Community 80 - "scripts"
Cohesion: 0.08
Nodes (26): devDependencies, @changesets/cli@^2.27.1, typescript@^5, typescript, license, name, packageManager, private (+18 more)

### Community 81 - "ai-generation.ts"
Cohesion: 0.14
Nodes (16): RETRO_DIFFUSION_ROUTE, estimateRetroDiffusionCost(), generateSpriteWithRetroDiffusion(), postToRetroDiffusion(), BODY, RESULT, GameTemplateId, QualityRecommendation (+8 more)

### Community 82 - "legacy-draft-migration.service.ts"
Cohesion: 0.10
Nodes (18): LEGACY_SPRITE_EDITOR_STORAGE_KEY, DocumentPersistenceDeps, LegacyFrame, LegacyLayer, legacyLayerToPayload(), LegacyMigrationResult, LegacyPersistedState, legacyStateToPayload() (+10 more)

### Community 83 - "DocumentRepository port"
Cohesion: 0.18
Nodes (7): AI-assisted sprites, docs/ARCHITECTURE.md, DocumentRepository port, PixelForge IA (root README), Roadmap, Sound editor feature, Sprite editor feature

### Community 84 - "Synthetic Architect design system"
Cohesion: 0.18
Nodes (13): clean-code-agent, design-agent, frontend-agent, graphify knowledge graph rules, CLAUDE.md (root), src/constants/COLORS.ts (canvas mirror), Component conventions, src/app/globals.css (source of truth) (+5 more)

### Community 85 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, bench, build, dev, preview, test, test:watch, typecheck

### Community 86 - "core/ts-core.ts"
Cohesion: 0.05
Nodes (82): unpackRgba(), bytesOfFrame(), bytesOfSnapshot(), canRedo(), canUndo(), createHistory(), entryBytes(), History (+74 more)

### Community 87 - "PixelBuffer"
Cohesion: 0.08
Nodes (15): DirtyRect, DocReplaceFrameInput, FrameId, LayerId, LayerMetaPatch, LayerRef, SerializedFrame, SerializedLayer (+7 more)

### Community 88 - "Animation flow (PixelLab)"
Cohesion: 0.14
Nodes (18): Animation flow (PixelLab), buildAnimationAction, PixelLab animation adapter, ANIMATION_HARNESS motion catalogue, AnimationProvider port, Async job pattern, buildAnimationAction, buildPrompt rules-first pattern (+10 more)

### Community 89 - "resolve-document-repository.service.ts"
Cohesion: 0.11
Nodes (10): DRAFT_MIGRATION_ASSET_STORAGE_KEY, OPEN_SPRITE_ASSET_STORAGE_KEY, clearLocalSpriteData(), ClearLocalSpriteDataDeps, fakeRepository(), fakeStorage(), createIndexedDbDocumentRepository(), ResolvedDocumentRepository (+2 more)

### Community 90 - "Zustand store (diagram node)"
Cohesion: 0.22
Nodes (9): packages/tokens, apps/landing (diagram node), DocumentRepository port (diagram node), Hooks layer (diagram node), IndexedDB adapter (diagram node, DEFAULT), packages/tokens (diagram node), Supabase project sync (diagram node, planned), UI layer (diagram node) (+1 more)

### Community 91 - "Five-phase scaling plan"
Cohesion: 0.29
Nodes (7): ADR 0006 (sprite drafts repository, cited), Audio chunking (10s segments), List virtualization, LRU cache + memory budget, Five-phase scaling plan, Repository pattern for audio persistence, Windowed rendering export

### Community 92 - "Phase 7: Rust Document/History"
Cohesion: 0.21
Nodes (8): PixelCore Interface, TrapSafePixelCore, TsPixelCore, WasmPixelCore, Phase 7: Rust Document/History, Document: Stateful Struct, Not Stateless Function, A Wasm Trap Poisons the Whole Object, wasm32 usize Is 32 Bits (Overflow Risk)

### Community 93 - "edit-history Capability"
Cohesion: 0.17
Nodes (10): Command Union Type, DispatchResult, DispatchResult.structureChanged Field (Phase 7g), edit-history Capability, Bounded History Retention Requirement, Bounded Undo Memory Requirement, Command-Based Mutation Requirement, Undo/Redo Correctness Requirement (+2 more)

### Community 94 - "core/package.json"
Cohesion: 0.12
Nodes (19): devDependencies, @types/node@^20, typescript@^5, vitest@^4.1.4, exports, @types/node, typescript, vitest (+11 more)

### Community 95 - "ref_node_fs"
Cohesion: 0.04
Nodes (38): coreEntryPath, coreRoot, kernelRows, pkgJsPath, require, wasmPath, here, instances (+30 more)

### Community 96 - "pixel-core Capability"
Cohesion: 0.22
Nodes (8): Phase 0 TS Baseline Benchmarks, core-parity-gate Capability, pixel-core Capability, Baseline Benchmarks Recorded Before Porting, CI Enforces Tests Benchmarks and Drift Check, Parity Tests Gate Default Implementation, Full Canvas Repaint Performance Requirement, Implementation-Agnostic Pixel Operations Requirement

### Community 97 - "2026-11-07 — Why the asset catalog is rebuilt instead of saved"
Cohesion: 0.25
Nodes (7): 2026-11-07 — Why the asset catalog is rebuilt instead of saved, Options and tradeoffs, Result, The problem (one paragraph, no jargon), What I decided and why, What I learned, What I researched

### Community 98 - "file-menu.ts"
Cohesion: 0.10
Nodes (30): ModalPortalProps, DIALOG_FOCUS_TRAP_KEY, DUPLICATE_COPY, DUPLICATE_FIELD_IDS, FILE_EXTENSION_PATTERN, FILE_MENU_COPY, FILE_MENU_DISMISS_KEY, FILE_MENU_ITEM_IDS (+22 more)

### Community 99 - "Sprite flow"
Cohesion: 0.22
Nodes (8): decodeGeneratedSprite, estimateRetroDiffusionCost, generateSpriteWithRetroDiffusion, Sprite Generation with Retro Diffusion, Sprite flow, AI sprite variations, Retro Diffusion num_images parameter, Sprite Studio v3 Create (AI-first) Pencil frame

### Community 100 - "apps/editor/api/ai/ functions"
Cohesion: 0.18
Nodes (11): Vercel Functions (server-side key proxy), AI Setup & Usage guide, ElevenLabs AI sound generation, Retro Diffusion sprite/animation generation, apps/editor/api/ai/ functions, apps/editor/api/ai Vercel Functions proxy (diagram node), ElevenLabs API (diagram node), Retro Diffusion API (diagram node) (+3 more)

### Community 101 - "Phase 5: Rust Flood-Fill"
Cohesion: 0.21
Nodes (4): Flood-Fill Performance Requirement, Phase 5: Rust Flood-Fill, u32 RGBA Packing/Unpacking, Vec<T> as an Explicit Stack

### Community 102 - "AssetType"
Cohesion: 0.10
Nodes (26): AssetGrid(), AssetGridProps, AssetTile(), AssetTileProps, ADR-0010, useAssetTile(), commitRename(), handleRenameKeyDown() (+18 more)

### Community 103 - "compilerOptions"
Cohesion: 0.04
Nodes (44): compilerOptions, jsx, lib, moduleDetection, noEmit, paths, target, types (+36 more)

### Community 104 - "Game creation harness — engineering brief"
Cohesion: 0.09
Nodes (21): Assumptions and unverified claims, Boundary, Correction 2026-12-14 (supersedes the flow above where they differ), Data format example, Decisions for the owner, Design, Flow, Game creation harness — engineering brief (+13 more)

### Community 105 - "steps"
Cohesion: 0.11
Nodes (21): name, runs-on, steps, jobs, gates, rust-core, name, on (+13 more)

### Community 106 - "quantize.oracle-parity.test.ts"
Cohesion: 0.15
Nodes (11): mockGetPixelCoreEnvOverride, KernelRow, KernelRow, coreEntryPath, coreRoot, KernelRow, kernelRows, pkgJsPath (+3 more)

### Community 107 - "devDependencies"
Cohesion: 0.08
Nodes (34): eslintConfig, dependencies, lucide-react@^1.8.0, next@16.2.3, @pixelforge/tokens@workspace:*, react@19.2.4, react-dom@19.2.4, devDependencies (+26 more)

### Community 108 - "Phase 4: packages/core Rust Scaffold"
Cohesion: 0.33
Nodes (4): Wasm Artifact Size Budget Requirement, Batching Amortizes the Fixed Per-Call Cost, Ownership & Borrowing (&[u8] vs Vec<u8>), wasm-bindgen Copy-In/Copy-Out Mechanism

### Community 109 - "wasm-document-core.test.ts"
Cohesion: 0.20
Nodes (7): setIdSeed(), baseDoc(), emptyBuffer(), freshDoc(), here, pkgAvailable, wasmPath

### Community 110 - "kernels.ts"
Cohesion: 0.26
Nodes (11): isWasmRuntimeError(), resetLoadFailureLogForTests(), resetRuntimeTrapDemotionForTests(), resolveKernels(), here, pkgAvailable, wasmPath, withRuntimeTrapFallback() (+3 more)

### Community 111 - "ai-jobs.store.ts"
Cohesion: 0.06
Nodes (32): AI_JOBS_STORAGE_KEY, ReferenceChipProps, AIJobsState, IDLE_ANIMATE_JOB, IDLE_JOB, IDLE, IDLE_ANIMATE, PENDING (+24 more)

### Community 112 - "mascot-font.ts"
Cohesion: 0.19
Nodes (13): rgbaToString(), GLYPH_FONT, GLYPH_SIZE, GLYPH_SPACING, SUBTITLE_TEXT, TITLE_TEXT, drawGlyph(), drawGlyphGlow() (+5 more)

### Community 113 - "useTopBar.hook.ts"
Cohesion: 0.20
Nodes (17): DUPLICATE_ERRORS, DUPLICATE_NAME_SUFFIX, FILE_MENU_ENTRY_KIND, FILE_MENU_LABELS, buildFileMenuEntries(), duplicateDefaultName(), isMenuDismissKey(), isOutsideMenu() (+9 more)

### Community 114 - "2026-10-28 — Every sprite is a file from the moment you create it"
Cohesion: 0.25
Nodes (7): 2026-10-28 — Every sprite is a file from the moment you create it, Options and tradeoffs, Result, The problem (one paragraph, no jargon), What I decided and why, What I learned, What I researched

### Community 115 - "useSaveIndicator.hook.ts"
Cohesion: 0.39
Nodes (6): SaveIndicator(), useSaveIndicator(), useIsPersistent(), useSaveError(), useSaveStatus(), SaveIndicator

### Community 116 - "pack_rgba"
Cohesion: 0.30
Nodes (17): bounded_stack_handles_a_large_fully_connected_canvas_without_overflow(), does_not_leak_diagonally_four_connectivity_only(), empty(), fill_span_row(), fills_the_whole_canvas_from_any_seed(), flood_fill(), holes_are_preserved_maze_shape(), pixel_matches() (+9 more)

### Community 117 - "PixelForge Architecture Overview"
Cohesion: 0.31
Nodes (9): ADR 0001: Flat pixel buffer, copy-on-write per batch, ADR 0003: Dirty-rect patches for undo history, ADR 0004: Rust/Wasm boundary shape, ADR 0005: pnpm monorepo split, The monorepo and Rust/WebAssembly migration, explained simply, Study guide: moving the editor from Next.js to Vite, Vercel monorepos (Root Directory, Ignored Build Step), PixelForge Architecture Overview (+1 more)

### Community 118 - "WasmPixelCore (diagram node, behind flag)"
Cohesion: 0.31
Nodes (8): WebAssembly JS<->Wasm boundary copy cost, src-ts/resolve-core.ts module, src-ts/wasm-core.ts module, PixelCore port (diagram node), PixelKernels (diagram node), TsPixelCore (diagram node, DEFAULT), wasm-pack -> pkg/ (diagram node), WasmPixelCore (diagram node, behind flag)

### Community 119 - "bindings.rs (diagram node, only wasm-bindgen boundary)"
Cohesion: 0.22
Nodes (8): packages/core/src Rust modules, bindings.rs (diagram node, only wasm-bindgen boundary), document.rs (diagram node), downscale.rs (diagram node), flood_fill.rs (diagram node), history.rs (diagram node), pixels/mod.rs (diagram node), quantize.rs (diagram node)

### Community 120 - "export-utils.ts"
Cohesion: 0.22
Nodes (14): renderPixelsToCanvas(), RenderPixelsToCanvasOptions, HistoryPatch, ResizeStrip, downloadCanvasAsPng(), exportFrameAsPng(), exportSpriteSheetAsPng(), layersToBase64() (+6 more)

### Community 121 - "GridBackground.tsx"
Cohesion: 0.26
Nodes (9): SPRITE_EDITOR_COLORS, hexToHsv(), hexToRgba(), hsvToHex(), getDrawOffset(), GridBackground(), GridBackgroundProps, renderCheckerboardToCanvas() (+1 more)

### Community 122 - "workspace-build Capability"
Cohesion: 0.22
Nodes (7): Sound Editor Feature-Parity Checklist, Sprite Editor Feature-Parity Checklist, workspace-build Capability, Developer Experience Budgets Requirement, Independent App Deployment Requirement, Server-Side Secrets Stay Server-Side Requirement, Phase 3: Monorepo Split + Vercel Deploy

### Community 123 - "0011 — Lock an explicit animation reference (canvas frame or Asset)"
Cohesion: 0.25
Nodes (7): 0011 — Lock an explicit animation reference (canvas frame or Asset), Consequences, Context, Decision, Implementation plan, Options considered, Prior art

### Community 124 - "quantize-downscale.fuzz.test.ts"
Cohesion: 0.25
Nodes (7): DOWNSCALE_SEEDS, here, pkgAvailable, QUANTIZE_SEEDS, randInt(), randomBuffer(), wasmPath

### Community 125 - "vercel-functions-dev.ts"
Cohesion: 0.24
Nodes (8): Handler, METHODS_WITHOUT_BODY, readBody(), sendWebResponse(), toWebRequest(), vercelFunctionsDev(), vite@^6.3.0, vite

### Community 126 - "useReferencePicker.hook.ts"
Cohesion: 0.25
Nodes (12): buildAssetReference(), buildCanvasReference(), canvasFrameReferenceLabel(), resolveAnimationReferenceImage(), ASSET, ADR-0011, CanvasFrameOption, getFocusable() (+4 more)

### Community 127 - "mascot-sprite.ts"
Cohesion: 0.21
Nodes (10): MASCOT_ARMS, MASCOT_COLORS, MASCOT_LEGS, MASCOT_SPRITE_SIZE, drawBlaster(), drawMascot(), createRecorder(), FillRectCall (+2 more)

### Community 128 - "useVariationsPanel.hook.ts"
Cohesion: 0.17
Nodes (13): AI_KIND_OPTIONS, NEW_SOUND_AUTOFOCUS, TAG_TO_MODE, VARIATION_COUNT, VariationCard(), useVariationsPanel(), VariationsPanel(), VariationsPanelProps (+5 more)

### Community 129 - "0008 — Lossless canvas resize with a cut-strips undo entry"
Cohesion: 0.25
Nodes (7): 0008 — Lossless canvas resize with a cut-strips undo entry, Consequences, Context, Decision, Options considered, Performance budget / acceptance, Prior art

### Community 130 - "0009 — Animation provider port and animation harness"
Cohesion: 0.25
Nodes (7): 0009 — Animation provider port and animation harness, Consequences, Context, Decision, Options considered, Performance budget / acceptance, Prior art

### Community 131 - "Deploy: server-owned animation jobs (`ai_jobs` + `collect-ai-jobs`)"
Cohesion: 0.25
Nodes (7): 1. Apply the migration, 2. Create the two Vault secrets (SQL editor, once), 3. Set the Edge Function secrets, 4. Deploy the function (no JWT check: it authorizes with the shared secret), 5. Vercel env vars (project "editor"), 6. Check it works, Deploy: server-owned animation jobs (`ai_jobs` + `collect-ai-jobs`)

### Community 132 - "useWavePanel.hook.ts"
Cohesion: 0.23
Nodes (11): formatDuration(), pad2(), SoundDetail(), useSoundDetail(), SoundDetailHeader(), Transport(), useWaveform(), Waveform() (+3 more)

### Community 133 - "src-ts/index.ts"
Cohesion: 0.07
Nodes (43): AnimationFrame, Command, DirtyRect, DispatchResult, DocMetaSnapshot, DocReplaceFrameInput, DocSnapshot, DocumentFramePayload (+35 more)

### Community 134 - "check-bench.ts"
Cohesion: 0.32
Nodes (7): Benchmark, BenchResults, findByPrefix(), Group, groupTitle(), main(), Thresholds

### Community 135 - "cleancode-agent definition"
Cohesion: 0.29
Nodes (7): cleancode-agent definition, test-agent (referenced), cleancode-agent (invoked when done), frontend-agent definition, Reference to clean-code-agent.md, Reference to frontend-agent.md, Reference to AGENTS.md build pipeline

### Community 136 - "animation-harness.ts"
Cohesion: 0.07
Nodes (29): PIXELLAB_MAX_FRAMES, PIXELLAB_MIN_FRAMES, ANIMATION_HARNESS, buildAnimationAction(), CHARACTER_MOTIONS, findAnimationMotion(), SUBJECT_MOTIONS, ADR-0012 (+21 more)

### Community 137 - "2026-10-15 — When "just add a note" quietly breaks your own animation"
Cohesion: 0.25
Nodes (7): 2026-10-15 — When "just add a note" quietly breaks your own animation, Options and tradeoffs, Result, The problem (one paragraph, no jargon), What I decided and why, What I learned, What I researched

### Community 138 - "build-level.md"
Cohesion: 0.50
Nodes (3): Log, Specs, Tasks

### Community 139 - "2026-10-11 — Resizing a sprite without losing its layers"
Cohesion: 0.17
Nodes (11): architecture-decision skill, 2026-10-11 — Resizing a sprite without losing its layers, Decision and why, Lessons, Resizing a sprite without losing its layers, Options and tradeoffs, Result, The problem (one paragraph, no jargon) (+3 more)

### Community 140 - "useColorPicker.hook.ts"
Cohesion: 0.23
Nodes (12): ColorPalette(), useColorPalette(), ActiveColorType, hexToRgba(), rgbaToHex(), useColorPicker(), usePalette(), usePrimaryColor() (+4 more)

### Community 141 - "index.tsx"
Cohesion: 0.23
Nodes (11): FeatureCard(), FeaturesSection(), LANDING_FEATURE_CARDS, LANDING_FEATURES, LANDING_FOOTER, LANDING_FOOTER_LINKS, FeatureCardProps, FooterLink (+3 more)

### Community 142 - "Game concept"
Cohesion: 0.13
Nodes (14): After writing, Closing check before handing off, Game concept, Generic examples (shape only, themes vary), Ground rules, How to ask (shape of one turn), Output: concept section of `design/game-design.md`, Pillar conflicts (+6 more)

### Community 143 - "focus-ring.ts"
Cohesion: 0.13
Nodes (19): DISABLED_STATE, MOTION, TONE_CLASSES, VariationCardProps, DescribeWithAISection(), ImportRow(), NewSoundPopover(), NewSoundPopoverProps (+11 more)

### Community 144 - "Handoff — after build screen phase 3 (sprite-asset-deep-link)"
Cohesion: 0.40
Nodes (4): Handoff — after build screen phase 3 (sprite-asset-deep-link), Minimal context, Owner's words, The idea / what is missing

### Community 145 - "HeroSection.tsx"
Cohesion: 0.18
Nodes (7): LANDING_HERO, LANDING_HERO_LABELS, WordmarkProps, geistMono, geistSans, metadata, BRAND

### Community 146 - "sprite-pipeline.ts"
Cohesion: 0.14
Nodes (26): AI_SPRITE_DEFAULT_SIZE, getActiveKernelsAsync(), base64ToNativePixels(), decodeGeneratedSprite(), asKernelView(), composeCentered(), contentBox(), cropRegion() (+18 more)

### Community 147 - "bindings.rs"
Cohesion: 0.14
Nodes (11): bytes_equal(), clone_buffer(), diff_rect(), downscale(), extract_rect(), flood_fill(), get_pixel(), put_pixel() (+3 more)

### Community 148 - "pf.ts"
Cohesion: 0.08
Nodes (25): BUILD_GAME, GAME_FORMAT, GAME_PLAYBACK, GAME_SLUG_PATTERN, LEVEL_CHECK, LEVEL_FORMAT, LEVEL_GRID, LEVEL_KEYS (+17 more)

### Community 149 - "useDocumentPersistence.hook.ts"
Cohesion: 0.19
Nodes (9): DOCUMENT_AUTOSAVE_DEBOUNCE_MS, createAssetBinding(), NOOP_OPEN_ASSET_STORAGE, ADR-0015, useDocumentPersistence(), UseDocumentPersistenceResult, FlushFn, registerDocumentPersistenceFlush() (+1 more)

### Community 150 - "Granular selector golden rule"
Cohesion: 0.40
Nodes (5): Zustand granular selector check, Zustand granular selectors always, Core rules shared by both apps, Granular selector golden rule, Konva layer / Zustand store sync

### Community 151 - "/implementar command"
Cohesion: 0.50
Nodes (4): /implementar command, Reference to find-animation-opportunities skill, Reference to impeccable skill, mcp__pencil__* tools usage

### Community 153 - "TimelineTracks.tsx"
Cohesion: 0.26
Nodes (10): AddTrackRow(), Playhead(), PlayheadProps, usePlayhead(), TimelineClip, TimelineTracks(), TimelineTracksProps, TrackHeader (+2 more)

### Community 156 - "Characters"
Cohesion: 0.15
Nodes (12): Characters, Checklist, Ground rules, Hero and villain must collide, Output, Pitfalls, Protagonist sheet, Question bank (+4 more)

### Community 164 - "Level design"
Cohesion: 0.15
Nodes (12): Difficulty curve by game length (relative scale, generic), Environmental storytelling (no text), Fair failure rules, Grid-writing recipes (fragments; `.` air, `#` solid, `=` thin, `^` spikes, `C` checkpoint), Ground rules, Iterating, Jump limits (copied from `pixelforge-build`, do not edit), Level design (+4 more)

### Community 165 - "Narrative"
Cohesion: 0.15
Nodes (12): Beat sheet (write one row per level in `design/game-design.md`), Cards, Checklist, Ground rules, Handoff, Narrative, Question bank (one at a time), Recurring villain beats (+4 more)

### Community 227 - "ref_vitest"
Cohesion: 0.20
Nodes (7): ElevenLabsMode, handler(), isValidMode(), json(), proxyToElevenLabs(), RequestBody, VALID_MODES

### Community 230 - "Game playback UI: implementation spec (T4 / S4)"
Cohesion: 0.17
Nodes (11): Checkpoints (in `LevelScene`), Decision: where the card renders, Error state (React, not Phaser), Files this touches (for frontend-agent's planning, not a prescription of logic), Flow timing and motion, Game playback UI: implementation spec (T4 / S4), Level HUD (game mode only, inside `LevelScene`), Open points for frontend-agent (+3 more)

### Community 236 - "Core mechanic"
Cohesion: 0.17
Nodes (11): Checklist, Core mechanic, Ground rules, Procedure, Question bank, Reference numbers, References (craft only), Teach -> test -> twist (+3 more)

### Community 237 - "Game feel and animation"
Cohesion: 0.17
Nodes (11): Animation spec template (`design/animation-spec.md`), Canvas and readability at 14x22 px, Checklist, Game feel and animation, Game feel (control, response, context), Ground rules, Honest status (tell the owner once, plainly), Palette rules (+3 more)

### Community 238 - "SoundEditorLayout.tsx"
Cohesion: 0.13
Nodes (19): BackToBuildButton(), BackToBuildButtonProps, BACK_TO_BUILD_COPY, ADR-0015, useBackToBuild(), KeyChip(), KeyChipProps, ShortcutsPopover() (+11 more)

### Community 239 - "PixelForge build manual"
Cohesion: 0.17
Nodes (11): Cards, Commands (run from the folder root), Common errors, Fix loop, Folder layout (run folder), Legend, Level source: `levels/<id>.grid.json`, Manifest: `game.json` (run-folder root) (+3 more)

### Community 240 - "useColorInputs"
Cohesion: 0.20
Nodes (5): colord@^2.9.3, useColorInputs(), UseColorInputsParams, useSaveColor(), colord

### Community 241 - ".frame_paste"
Cohesion: 0.21
Nodes (10): bounded_capacity(), decode_names(), encode_names(), frame_paste_inserts_fresh_frames_and_is_undoable(), frame_paste_rejects_zero_layer_frame(), from_payload_accepts_a_name_containing_a_literal_nul_byte(), from_payload_rejects_an_absurd_claimed_count_instead_of_attempting_a_multi_gb_allocation(), from_payload_rejects_mismatched_pixel_length() (+2 more)

### Community 242 - "2026-10-14 — The canvas is a draft, Assets is the library: why "Save As" had nowhere to go"
Cohesion: 0.25
Nodes (7): 2026-10-14 — The canvas is a draft, Assets is the library: why "Save As" had nowhere to go, Options and tradeoffs, Result, The problem (one paragraph, no jargon), What I decided and why, What I learned, What I researched

### Community 243 - "PixelForge IA — Vision and milestones"
Cohesion: 0.25
Nodes (7): Long-term vision, Method (from the Serudda video, 2026-10-24), Milestone 1 — From a text to a playable platformer, North-star use case, PixelForge IA — Vision and milestones, The plan (Freddy's format), Why this exists (the owner's pain)

### Community 244 - "Playtest"
Cohesion: 0.18
Nodes (10): Asking the owner for feedback, Ground rules, Playtest, Playtest report template (write to `design/playtests/<date>.md`), Procedure, Reading `pf check` output, Reading the level without playing (self-review), References (craft only) (+2 more)

### Community 245 - "createIndexedDbAssetLibraryRepository"
Cohesion: 0.29
Nodes (4): byNewest(), createIndexedDbAssetLibraryRepository(), putAll(), removeAll()

### Community 247 - "Navbar.tsx"
Cohesion: 0.29
Nodes (6): LANDING_CTA, LANDING_NAV, LANDING_NAV_LINKS, EDITOR_APP_URL, EDITOR_LOGIN_URL, ROUTES

### Community 248 - "types/timeline-view.ts"
Cohesion: 0.08
Nodes (36): ALT_KEY, ALT_KEY_LABEL, MAC_PLATFORM_PATTERN, MOD_KEY, MOD_KEY_LABEL, TIMELINE_SHORTCUTS, TRACK_COLOR, TRACK_KIND_ICON (+28 more)

### Community 249 - "makeFakeCanvasContext"
Cohesion: 0.33
Nodes (3): installFakeDom(), makeFakeCanvas(), makeFakeCanvasContext()

### Community 250 - "Build screen architecture — study notes"
Cohesion: 0.33
Nodes (5): After shipping, Build screen architecture — study notes, Readings (short, in this order), The four decisions in one line each, Words to use in an interview

### Community 251 - "(landing)/page.tsx"
Cohesion: 0.33
Nodes (7): CtaSection(), HeroSection(), PipelineSection(), PipelineStep(), LANDING_PIPELINE, LANDING_PIPELINE_STEPS, Home()

### Community 252 - "quantize.ts"
Cohesion: 0.39
Nodes (8): QUANTIZE_DEFAULTS, buildPalette(), Centroid, dist2(), nearest(), quantizePixels(), saturation(), WeightedPoint

### Community 253 - "useImportLibraryAssets.hook.ts"
Cohesion: 0.33
Nodes (7): readFileAsDataUrl(), readImageDimensions(), readLibraryImageFile(), stripExtension(), UseImportLibraryAssetsParams, UseImportLibraryAssetsReturn, ImportedLibraryImage

### Community 255 - "doc.resize command"
Cohesion: 0.32
Nodes (7): ADR 0003 dirty-rect undo history (cited), Command pattern (inverse operation), doc.replace command, doc.resize command, GIMP tile-based undo, History budget (32 MiB / 50 entries), Memento pattern (delta only)

### Community 256 - "mascot.types.ts"
Cohesion: 0.22
Nodes (8): BlasterBoltState, EnemyLifecycle, EnemyState, MascotHurtbox, MascotPose, MascotScenePhase, MascotSceneState, TitleLetterState

### Community 257 - "Four-step dark ladder palette"
Cohesion: 0.33
Nodes (3): Accent token system, Four-step dark ladder palette, --pf-* CSS custom properties

### Community 258 - "Phased Migration Approach (0-7)"
Cohesion: 0.25
Nodes (8): Lossless Pixel Round-Trip Requirement, Dirty-Pair Cache-Refresh Contract, Judgment-Day Blind-Judge Review Process, Phase 0: Gates (CI, Scripts, Characterization Tests), Phase 4: packages/core Rust Scaffold, Phase 6: Rust Quantize/Downscale, f64 Is Bit-Identical to JS number, Hexagonal Split: Domain Module vs bindings.rs

### Community 259 - "document-persistence.controller.wasm-gate.test.ts"
Cohesion: 0.29
Nodes (5): emptyPayload(), fakeStorage, makeFakeStore(), mockResolveCoreImpl, mockWaitForWasmModule

### Community 261 - "PixelForge studio harness"
Cohesion: 0.25
Nodes (7): Building and previewing, Credits, How a request flows, Launch, PixelForge studio harness, Swap to the API later, What isolation means

### Community 262 - "Handoff: game-creation harness (an isolated Claude that builds games in PixelForge)"
Cohesion: 0.25
Nodes (7): Direct authorization, Gotchas verified on 2026-12-14 (Claude Code 2.1.346, this Mac), Handoff: game-creation harness (an isolated Claude that builds games in PixelForge), Minimum context, Open decisions (his, not ours), The request, verbatim, What is missing

### Community 263 - "PixelKernels Interface"
Cohesion: 0.25
Nodes (4): IndexedDbDocumentRepository Adapter, PixelKernels Interface, Local Draft Recovery Requirement, Phase 1: Flatten Buffer + IndexedDB Persistence

### Community 264 - "launch.sh"
Cohesion: 0.33
Nodes (6): CLAUDE_CODE_DISABLE_AUTO_MEMORY, PATH, PIXELFORGE_GATE_DIR, PIXELFORGE_REPO, launch.sh script, usage()

### Community 265 - "ADR 0006: DocumentRepository port + IndexedDB adapter"
Cohesion: 0.29
Nodes (4): ADR 0006: DocumentRepository port + IndexedDB adapter, ADR 0007: Local-first persistence model, Local-first software, Repository pattern + Ports & Adapters

### Community 266 - "Studio Director"
Cohesion: 0.29
Nodes (6): Files, Hard rules, How work flows (one builder, checks in code), Language and tone, Studio Director, Workflow

### Community 267 - "ADR 0002: Single dispatch(cmd) seam; core owns the document"
Cohesion: 0.33
Nodes (4): ADR 0002: Single dispatch(cmd) seam; core owns the document, core/commands.ts module, core/history.ts module, src-ts/ts-core.ts module

### Community 268 - "D6: Flat Rust API, No Serde Decision"
Cohesion: 0.33
Nodes (4): Rust Document Struct, Option/Result at the FFI Boundary, Owning Data in Wasm Memory vs Copying Out, Slices and Bounds-Checking

### Community 269 - "Stage 6: Publishing to AWS (planned)"
Cohesion: 0.50
Nodes (4): Stage 4: Assets (planned), Stage 5: Game building (planned), Stage 6: Publishing to AWS (planned), Stage 7: Operations (planned)

### Community 270 - "pnpm-workspace.yaml"
Cohesion: 0.29
Nodes (6): allowBuilds, sharp, unrs-resolver, ignoredBuiltDependencies, onlyBuiltDependencies, packages

### Community 271 - "vite.config.ts"
Cohesion: 0.33
Nodes (4): vite-plugin-wasm@^3.6.0, @vitejs/plugin-react@^5.0.0, vite-plugin-wasm, @vitejs/plugin-react

### Community 272 - "useTipBar.hook.ts"
Cohesion: 0.47
Nodes (5): TIMELINE_TIPS, TIP_NOTICE_DURATION_MS, isClipDeletion(), selectTip(), useTipBar()

### Community 274 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, start, typecheck

### Community 275 - "Game creation harness"
Cohesion: 0.40
Nodes (4): Game creation harness, Log, Specs, Tasks

### Community 276 - "Specs"
Cohesion: 0.40
Nodes (4): Log, Specs, sprite-save-as, Tasks

### Community 277 - "design-agent.md"
Cohesion: 0.50
Nodes (3): Rules, Sources of truth, What you do

### Community 278 - "engineer-feature/SKILL.md"
Cohesion: 0.50
Nodes (3): Route the request, Rules, Why

### Community 279 - ".frame_remove"
Cohesion: 0.50
Nodes (3): frame_add_then_remove_roundtrips(), frame_remove_last_frame_is_a_no_op(), frame_to_record()

## Ambiguous Edges - Review These
- `ADR 0004: Rust/Wasm boundary shape` → `src-ts/resolve-core.ts module`  [AMBIGUOUS]
  docs/adr/0004-rust-wasm-boundary-shape.md · relation: references

## Knowledge Gaps
- **253 isolated node(s):** `ADR-0013`, `ADR-0009`, `ADR-0014`, `ADR-0009`, `ADR-0009` (+248 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1583 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **86 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `DocumentRepository port` connect `DocumentRepository port` to `Five-phase scaling plan`, `PixelKernels Interface`, `persistence.ts`?**
  _High betweenness centrality (0.057) - this node is a cross-community bridge._
- **What connects `ADR-0013`, `ADR-0009`, `ADR-0014` to the rest of the system?**
  _253 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `document.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.08672699849170437 - nodes in this community are weakly interconnected._
- **Why does `DocumentRepository port (load/save/remove)` connect `persistence.ts` to `DocumentRepository port`, `document-persistence.controller.ts`?**
  _High betweenness centrality (0.057) - this node is a cross-community bridge._
- **Should `createEmptyBuffer` be split into smaller, more focused modules?**
  _Cohesion score 0.05847803881511747 - nodes in this community are weakly interconnected._
- **Why does `IndexedDbDocumentRepository Adapter` connect `PixelKernels Interface` to `DocumentRepository port`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `ADR 0004: Rust/Wasm boundary shape` and `src-ts/resolve-core.ts module`?**
  _Edge tagged AMBIGUOUS (relation: references) - confidence is low._