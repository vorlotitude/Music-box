import { useEffect, useMemo, useRef, useState } from "react";
import styled, { css } from "styled-components";
import { v4 as uuid } from "uuid";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Keyboard,
  Plus,
  Trash2,
  Copy,
  Play,
  Square,
  Circle,
  ArrowUp,
  ArrowDown,
  MessageSquare,
  Clock,
  Type,
  AlertTriangle,
  Sparkles,
  Check,
  Search,
  GripVertical,
  X,
  ListPlus,
  Scale,
} from "lucide-react";
import {
  buildQuickChatSteps,
  COMMON_KEYS,
  findTriggerConflict,
  formatAcceleratorLabel,
  isReservedAccelerator,
  keyboardEventToAccelerator,
  normalizeAccelerator,
  QUICK_CHAT_TEMPLATES,
  validateMacro,
  type Macro,
  type MacroStep,
  type MacroTextMode,
  type QuickChatTemplate,
} from "@core/macros/Macro";
import {
  Button,
  Card,
  ChapterTag,
  Muted,
  PageHeader,
  Pill,
  Row,
  StoryStage,
  Subtitle,
  Title,
  ToggleSwitch,
} from "../components/ui";
import { emitWorldBurst } from "../components/NarrativeWorld";
import { LegalModal } from "../components/LegalModal";
import { useApp } from "../state/useApp";
import { useT } from "../i18n";
import { bridge } from "../bridge";

function emptyDraft(defaultTrigger = ""): Macro {
  const now = Date.now();
  return {
    id: "",
    name: "",
    trigger: defaultTrigger,
    enabled: true,
    steps: [],
    stepDelayMs: 15,
    defaultTextMode: "unicode",
    createdAt: now,
    updatedAt: now,
  };
}

/** Pure helper: insert one or more steps at a specific index (clamped 0..steps.length). */
export function insertStepsAt(
  steps: readonly MacroStep[],
  index: number,
  added: readonly MacroStep[],
): MacroStep[] {
  const at = Math.max(0, Math.min(steps.length, index));
  return [...steps.slice(0, at), ...added, ...steps.slice(at)];
}

/** Pure helper: reorder steps by dragged item id and target item id. */
export function reorderMacroSteps(
  steps: readonly MacroStep[],
  activeId: string,
  overId: string,
): MacroStep[] {
  if (activeId === overId) return [...steps];
  const oldIndex = steps.findIndex((s) => s.id === activeId);
  const newIndex = steps.findIndex((s) => s.id === overId);
  if (oldIndex < 0 || newIndex < 0) return [...steps];
  return arrayMove([...steps], oldIndex, newIndex);
}

interface SortableStepItemProps {
  step: MacroStep;
  idx: number;
  total: number;
  defaultTextMode: MacroTextMode;
  capturing: boolean;
  highlighted: boolean;
  insertOpenBelow: boolean;
  onStartCaptureKey: () => void;
  onUpdateStep: (updater: (s: MacroStep) => MacroStep) => void;
  onMoveStep: (delta: -1 | 1) => void;
  onDuplicateStep: () => void;
  onToggleInsertBelow: () => void;
  onRemoveStep: () => void;
  autoFocusText?: boolean;
  t: (key: string, vars?: Record<string, string | number>) => string;
}

function SortableStepItem({
  step,
  idx,
  total,
  defaultTextMode,
  capturing,
  highlighted,
  insertOpenBelow,
  onStartCaptureKey,
  onUpdateStep,
  onMoveStep,
  onDuplicateStep,
  onToggleInsertBelow,
  onRemoveStep,
  autoFocusText,
  t,
}: SortableStepItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: step.id,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <StepRow
      ref={setNodeRef}
      style={style}
      $kind={step.type}
      $dragging={isDragging}
      $highlighted={highlighted}
      data-testid={`macro-step-${idx}`}
    >
      <DragHandle
        type="button"
        aria-label={t("macros.dragHandle")}
        title={t("macros.dragHandle")}
        {...attributes}
        {...listeners}
      >
        <GripVertical size={14} />
      </DragHandle>

      <StepIndex>{idx + 1}</StepIndex>
      <StepKindBadge $kind={step.type}>
        {step.type === "key"
          ? t("macros.stepKey")
          : step.type === "text"
            ? t("macros.stepText")
            : t("macros.stepDelay")}
      </StepKindBadge>

      <StepBody>
        {step.type === "key" && (
          <Row style={{ flex: 1, flexWrap: "wrap" }}>
            <StepKeyBtn type="button" $capturing={capturing} onClick={onStartCaptureKey}>
              {capturing ? t("macros.stepKeyCapture") : formatAcceleratorLabel(step.key)}
            </StepKeyBtn>
            <SmallSelect
              aria-label="Quick key"
              value={COMMON_KEYS.includes(step.key as any) ? step.key : ""}
              onChange={(e) => {
                if (e.target.value) {
                  onUpdateStep((s) => (s.type === "key" ? { ...s, key: e.target.value } : s));
                }
              }}
            >
              <option value="">…</option>
              {COMMON_KEYS.map((k) => (
                <option key={k} value={k}>
                  {formatAcceleratorLabel(k)}
                </option>
              ))}
            </SmallSelect>
          </Row>
        )}

        {step.type === "text" && (
          <Row style={{ flex: 1 }}>
            <TextInput
              autoFocus={autoFocusText}
              value={step.text}
              onChange={(e) =>
                onUpdateStep((s) => (s.type === "text" ? { ...s, text: e.target.value } : s))
              }
              placeholder={t("macros.stepTextPh")}
              style={{ flex: 1 }}
            />
            <ModeToggle
              type="button"
              $paste={(step.mode ?? defaultTextMode) === "clipboard"}
              onClick={() =>
                onUpdateStep((s) =>
                  s.type === "text"
                    ? {
                        ...s,
                        mode: (s.mode ?? defaultTextMode) === "clipboard" ? "unicode" : "clipboard",
                      }
                    : s,
                )
              }
              title={
                (step.mode ?? defaultTextMode) === "clipboard"
                  ? t("macros.modeClipboardDesc")
                  : t("macros.modeUnicodeDesc")
              }
            >
              {(step.mode ?? defaultTextMode) === "clipboard"
                ? t("macros.modeClipboard")
                : t("macros.modeUnicode")}
            </ModeToggle>
          </Row>
        )}

        {step.type === "delay" && (
          <Row>
            <DelayInput
              type="number"
              min={1}
              max={10000}
              value={step.ms}
              onChange={(e) =>
                onUpdateStep((s) =>
                  s.type === "delay" ? { ...s, ms: Math.max(1, Number(e.target.value) || 1) } : s,
                )
              }
            />
            <Muted style={{ fontSize: 12 }}>ms</Muted>
          </Row>
        )}
      </StepBody>

      <StepControls>
        <TinyIconBtn
          type="button"
          $accent={insertOpenBelow}
          onClick={onToggleInsertBelow}
          title={t("macros.insertBelow")}
          aria-label={t("macros.insertBelow")}
        >
          <Plus size={12} />
        </TinyIconBtn>
        <TinyIconBtn
          type="button"
          onClick={onDuplicateStep}
          title={t("macros.duplicateStep")}
          aria-label={t("macros.duplicateStep")}
        >
          <Copy size={11} />
        </TinyIconBtn>
        <TinyIconBtn
          type="button"
          disabled={idx === 0}
          onClick={() => onMoveStep(-1)}
          aria-label="Move up"
        >
          <ArrowUp size={12} />
        </TinyIconBtn>
        <TinyIconBtn
          type="button"
          disabled={idx === total - 1}
          onClick={() => onMoveStep(1)}
          aria-label="Move down"
        >
          <ArrowDown size={12} />
        </TinyIconBtn>
        <TinyIconBtn type="button" $danger onClick={onRemoveStep} aria-label="Remove step">
          <Trash2 size={12} />
        </TinyIconBtn>
      </StepControls>
    </StepRow>
  );
}

interface InsertDividerProps {
  index: number;
  open: boolean;
  onToggle: () => void;
  onInsertSingle: (type: MacroStep["type"]) => void;
  onInsertChatBlock: () => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
}

function InsertDivider({
  index,
  open,
  onToggle,
  onInsertSingle,
  onInsertChatBlock,
  t,
}: InsertDividerProps) {
  return (
    <InsertSlot $open={open} data-testid={`insert-slot-${index}`}>
      {!open ? (
        <InsertTriggerBtn
          type="button"
          onClick={onToggle}
          title={t("macros.insertHere")}
          aria-label={`${t("macros.insertHere")} #${index + 1}`}
        >
          <Plus size={11} />
        </InsertTriggerBtn>
      ) : (
        <InsertMenu>
          <InsertMenuTag>#{index + 1}</InsertMenuTag>
          <InsertActionBtn type="button" onClick={() => onInsertSingle("key")}>
            <Keyboard size={11} />
            {t("macros.addKey")}
          </InsertActionBtn>
          <InsertActionBtn type="button" onClick={() => onInsertSingle("text")}>
            <Type size={11} />
            {t("macros.addText")}
          </InsertActionBtn>
          <InsertActionBtn type="button" onClick={() => onInsertSingle("delay")}>
            <Clock size={11} />
            {t("macros.addDelay")}
          </InsertActionBtn>
          <InsertActionBtn type="button" $warm onClick={onInsertChatBlock}>
            <MessageSquare size={11} />
            {t("macros.insertChatBlock")}
          </InsertActionBtn>
          <InsertCloseBtn type="button" onClick={onToggle} aria-label="Close insert bar">
            <X size={12} />
          </InsertCloseBtn>
        </InsertMenu>
      )}
    </InsertSlot>
  );
}

export function MacrosPage() {
  const t = useT();
  const macros = useApp((s) => s.macros);
  const macroStatus = useApp((s) => s.macroStatus);
  const settings = useApp((s) => s.settings);
  const saveSettings = useApp((s) => s.saveSettings);
  const saveMacro = useApp((s) => s.saveMacro);
  const removeMacro = useApp((s) => s.removeMacro);
  const setMacroStatus = useApp((s) => s.setMacroStatus);
  const pushNotice = useApp((s) => s.pushNotice);

  const [selectedId, setSelectedId] = useState<string | null>(() => macros[0]?.id ?? null);
  const [draft, setDraft] = useState<Macro>(() =>
    macros[0] ? structuredClone(macros[0]) : emptyDraft(),
  );
  const [search, setSearch] = useState("");
  const [legalOpen, setLegalOpen] = useState(false);

  // Key capture states
  const [capturingTrigger, setCapturingTrigger] = useState(false);
  const [capturingStepId, setCapturingStepId] = useState<string | null>(null);
  const [recordingSequence, setRecordingSequence] = useState(false);

  // Inline middle-insert & drag state
  const [insertAtIndex, setInsertAtIndex] = useState<number | null>(null);
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Quick-chat builder fields inside the editor
  const [qcOpenKey, setQcOpenKey] = useState("Y");
  const [qcMessage, setQcMessage] = useState("");
  const [qcSendKey, setQcSendKey] = useState("Enter");
  const [qcMode, setQcMode] = useState<MacroTextMode>("unicode");

  // 3-second countdown test state
  const [testCountdown, setTestCountdown] = useState<number | null>(null);
  const testTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // Refresh runtime status on mount
  useEffect(() => {
    void bridge
      .macroStatus()
      .then((s) => {
        if (s) setMacroStatus(s);
      })
      .catch(() => {});
  }, [setMacroStatus]);

  // Suspend global macro triggers whenever user is capturing a key or recording
  const isCapturingAny = capturingTrigger || capturingStepId !== null || recordingSequence;
  useEffect(() => {
    void bridge.macroSetSuspended(isCapturingAny);
    return () => {
      if (isCapturingAny) void bridge.macroSetSuspended(false);
    };
  }, [isCapturingAny]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (testTimerRef.current) clearInterval(testTimerRef.current);
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    };
  }, []);

  // Global keydown capture listener for trigger capture, step key capture, and sequence recording
  useEffect(() => {
    if (!isCapturingAny) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (capturingTrigger) {
        if (e.key === "Escape" && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey) {
          setCapturingTrigger(false);
          return;
        }
        const acc = keyboardEventToAccelerator(e);
        if (acc) {
          setDraft((prev) => ({ ...prev, trigger: acc }));
          setCapturingTrigger(false);
        }
        return;
      }

      if (capturingStepId) {
        if (e.key === "Escape" && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey) {
          setCapturingStepId(null);
          return;
        }
        const acc = keyboardEventToAccelerator(e);
        if (acc) {
          setDraft((prev) => ({
            ...prev,
            steps: prev.steps.map((s) =>
              s.id === capturingStepId && s.type === "key" ? { ...s, key: acc } : s,
            ),
          }));
          setCapturingStepId(null);
        }
        return;
      }

      if (recordingSequence) {
        const acc = keyboardEventToAccelerator(e);
        if (acc) {
          setDraft((prev) => ({
            ...prev,
            steps: [...prev.steps, { id: uuid(), type: "key", key: acc }],
          }));
        }
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [isCapturingAny, capturingTrigger, capturingStepId, recordingSequence]);

  const filteredMacros = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return macros;
    return macros.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        formatAcceleratorLabel(m.trigger).toLowerCase().includes(q) ||
        m.steps.some((s) => s.type === "text" && s.text.toLowerCase().includes(q)),
    );
  }, [macros, search]);

  const enabledCount = useMemo(() => macros.filter((m) => m.enabled).length, [macros]);
  const failedSet = useMemo(
    () => new Set(macroStatus?.failedMacroIds ?? []),
    [macroStatus?.failedMacroIds],
  );

  const selectedSaved = useMemo(
    () => (selectedId ? macros.find((m) => m.id === selectedId) ?? null : null),
    [macros, selectedId],
  );

  const hasUnsavedChanges = useMemo(() => {
    if (!selectedSaved) {
      return draft.name.trim().length > 0 || draft.trigger.length > 0 || draft.steps.length > 0;
    }
    return (
      draft.name !== selectedSaved.name ||
      normalizeAccelerator(draft.trigger) !== normalizeAccelerator(selectedSaved.trigger) ||
      draft.enabled !== selectedSaved.enabled ||
      draft.stepDelayMs !== selectedSaved.stepDelayMs ||
      (draft.defaultTextMode ?? "unicode") !== (selectedSaved.defaultTextMode ?? "unicode") ||
      JSON.stringify(draft.steps) !== JSON.stringify(selectedSaved.steps)
    );
  }, [draft, selectedSaved]);

  const flashHighlight = (stepId: string) => {
    setRecentlyAddedId(stepId);
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => {
      setRecentlyAddedId(null);
    }, 1100);
  };

  const selectMacro = (m: Macro) => {
    setCapturingTrigger(false);
    setCapturingStepId(null);
    setRecordingSequence(false);
    setInsertAtIndex(null);
    setSelectedId(m.id);
    setDraft(structuredClone(m));
    const firstKey = m.steps.find((s) => s.type === "key");
    if (firstKey && firstKey.type === "key" && ["Y", "U", "Enter", "Shift+Enter", "T"].includes(firstKey.key)) {
      setQcOpenKey(firstKey.key);
    }
    const firstText = m.steps.find((s) => s.type === "text");
    setQcMessage(firstText && firstText.type === "text" ? firstText.text : "");
    setQcMode(m.defaultTextMode ?? "unicode");
  };

  const startNewMacro = (tpl?: QuickChatTemplate) => {
    setCapturingTrigger(false);
    setCapturingStepId(null);
    setRecordingSequence(false);
    setInsertAtIndex(null);
    setSelectedId(null);

    if (!tpl) {
      setDraft(emptyDraft());
      setQcOpenKey("Y");
      setQcMessage("");
      setQcSendKey("Enter");
      return;
    }

    const usedTriggers = new Set(macros.map((m) => normalizeAccelerator(m.trigger)));
    const candidate = usedTriggers.has(normalizeAccelerator(tpl.sampleTrigger))
      ? ""
      : tpl.sampleTrigger;

    const steps =
      tpl.openKey || tpl.sampleMessage || tpl.sendKey
        ? buildQuickChatSteps({
            openKey: tpl.openKey,
            openDelayMs: tpl.openDelayMs,
            message: tpl.sampleMessage,
            sendDelayMs: tpl.sendDelayMs,
            sendKey: tpl.sendKey,
            mode: "unicode",
            makeId: () => uuid(),
          })
        : [{ id: uuid(), type: "key" as const, key: "Y" }];

    setDraft({
      ...emptyDraft(candidate),
      name: t(tpl.nameKey),
      steps,
    });
    setQcOpenKey(tpl.openKey);
    setQcMessage(tpl.sampleMessage);
    setQcSendKey(tpl.sendKey);
    setQcMode("unicode");
  };

  const buildChatStepsFromQuickForm = () =>
    buildQuickChatSteps({
      openKey: qcOpenKey,
      openDelayMs: 90,
      message: qcMessage,
      sendDelayMs: 45,
      sendKey: qcSendKey,
      mode: qcMode,
      makeId: () => uuid(),
    });

  const handleApplyQuickChat = () => {
    const steps = buildChatStepsFromQuickForm();
    if (steps.length === 0) return;
    setInsertAtIndex(null);
    setDraft((prev) => ({
      ...prev,
      name: prev.name.trim() ? prev.name : qcMessage.slice(0, 18) || prev.name,
      defaultTextMode: qcMode,
      steps,
    }));
  };

  const handleAppendQuickChat = () => {
    const steps = buildChatStepsFromQuickForm();
    if (steps.length === 0) return;
    setInsertAtIndex(null);
    setDraft((prev) => ({
      ...prev,
      name: prev.name.trim() ? prev.name : qcMessage.slice(0, 18) || prev.name,
      defaultTextMode: qcMode,
      steps: [...prev.steps, ...steps],
    }));
    const textStep = steps.find((s) => s.type === "text") ?? steps[0];
    if (textStep) flashHighlight(textStep.id);
  };

  const triggerConflict = useMemo(
    () => findTriggerConflict(macros, draft.trigger, draft.id || undefined),
    [macros, draft.trigger, draft.id],
  );
  const triggerReserved = useMemo(() => isReservedAccelerator(draft.trigger), [draft.trigger]);

  const handleSave = async (e?: React.MouseEvent) => {
    const errKey = validateMacro(draft);
    if (errKey) {
      pushNotice({ kind: "warn", text: t(errKey) });
      return;
    }
    if (draft.enabled && triggerConflict) {
      pushNotice({
        kind: "warn",
        text: t("macros.conflictMacro", { name: triggerConflict.name }),
      });
      return;
    }
    const normalized: Macro = {
      ...draft,
      name: draft.name.trim(),
      trigger: normalizeAccelerator(draft.trigger),
    };
    const saved = await saveMacro(normalized);
    setSelectedId(saved.id);
    setDraft(structuredClone(saved));
    if (e) emitWorldBurst(e.clientX, e.clientY, "#d8ff00");
    pushNotice({
      kind: "info",
      text: t("macros.saved", {
        name: saved.name,
        trigger: formatAcceleratorLabel(saved.trigger),
      }),
    });
  };

  const handleToggleMacro = async (m: Macro, enabled: boolean) => {
    const next = { ...m, enabled };
    await saveMacro(next);
    if (selectedId === m.id) {
      setDraft((prev) => ({ ...prev, enabled }));
    }
  };

  const handleDuplicate = async (m: Macro) => {
    const copy: Macro = {
      ...structuredClone(m),
      id: "",
      name: t("macros.copySuffix", { name: m.name }),
      trigger: "",
      enabled: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    const saved = await saveMacro(copy);
    selectMacro(saved);
  };

  const handleDelete = async (m: Macro) => {
    await removeMacro(m.id);
    pushNotice({ kind: "info", text: t("macros.deleted", { name: m.name }) });
    if (selectedId === m.id) {
      const remaining = macros.filter((x) => x.id !== m.id);
      if (remaining[0]) selectMacro(remaining[0]);
      else startNewMacro();
    }
  };

  const handleTest = async () => {
    if (testCountdown !== null || draft.steps.length === 0) return;
    setTestCountdown(3);
    let left = 3;
    testTimerRef.current = setInterval(() => {
      left -= 1;
      if (left > 0) {
        setTestCountdown(left);
      } else {
        if (testTimerRef.current) clearInterval(testTimerRef.current);
        testTimerRef.current = null;
        setTestCountdown(null);
      }
    }, 1000);

    const res = await bridge.macroTest({
      draft: {
        name: draft.name || "Test Macro",
        trigger: draft.trigger || "P",
        steps: draft.steps,
        stepDelayMs: draft.stepDelayMs,
        defaultTextMode: draft.defaultTextMode,
      },
      delayMs: 3000,
    });
    if (testTimerRef.current) {
      clearInterval(testTimerRef.current);
      testTimerRef.current = null;
    }
    setTestCountdown(null);
    if (res.ok) {
      pushNotice({ kind: "info", text: t("macros.testDone") });
    } else {
      pushNotice({ kind: "error", text: t("macros.testFail", { msg: res.error ?? "unknown" }) });
    }
  };

  const makeBlankStep = (type: MacroStep["type"]): MacroStep =>
    type === "key"
      ? { id: uuid(), type: "key", key: "Enter" }
      : type === "text"
        ? { id: uuid(), type: "text", text: "", mode: draft.defaultTextMode ?? "unicode" }
        : { id: uuid(), type: "delay", ms: 40 };

  const addStep = (type: MacroStep["type"]) => {
    const step = makeBlankStep(type);
    setDraft((prev) => ({ ...prev, steps: [...prev.steps, step] }));
    flashHighlight(step.id);
  };

  const insertSingleStepAt = (index: number, type: MacroStep["type"]) => {
    const step = makeBlankStep(type);
    setDraft((prev) => ({ ...prev, steps: insertStepsAt(prev.steps, index, [step]) }));
    setInsertAtIndex(null);
    flashHighlight(step.id);
  };

  const insertChatBlockAt = (index: number) => {
    const mode = draft.defaultTextMode ?? qcMode;
    const textStepId = uuid();
    const block: MacroStep[] = [];
    if (qcOpenKey) {
      block.push({ id: uuid(), type: "key", key: qcOpenKey });
      block.push({ id: uuid(), type: "delay", ms: 90 });
    }
    block.push({ id: textStepId, type: "text", text: "", mode });
    if (qcSendKey) {
      block.push({ id: uuid(), type: "delay", ms: 45 });
      block.push({ id: uuid(), type: "key", key: qcSendKey });
    }
    setDraft((prev) => ({ ...prev, steps: insertStepsAt(prev.steps, index, block) }));
    setInsertAtIndex(null);
    flashHighlight(textStepId);
  };

  const duplicateStepAt = (index: number) => {
    const source = draft.steps[index];
    if (!source) return;
    const clone: MacroStep = { ...structuredClone(source), id: uuid() };
    setDraft((prev) => ({ ...prev, steps: insertStepsAt(prev.steps, index + 1, [clone]) }));
    flashHighlight(clone.id);
  };

  const updateStep = (id: string, updater: (s: MacroStep) => MacroStep) => {
    setDraft((prev) => ({
      ...prev,
      steps: prev.steps.map((s) => (s.id === id ? updater(s) : s)),
    }));
  };

  const moveStep = (index: number, delta: -1 | 1) => {
    setDraft((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.steps.length) return prev;
      const next = [...prev.steps];
      [next[index], next[target]] = [next[target], next[index]];
      return { ...prev, steps: next };
    });
  };

  const removeStep = (id: string) => {
    setInsertAtIndex(null);
    setDraft((prev) => ({
      ...prev,
      steps: prev.steps.filter((s) => s.id !== id),
    }));
  };

  const handleDragStart = (event: DragStartEvent) => {
    setInsertAtIndex(null);
    setActiveDragId(String(event.active.id));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveDragId(null);
    if (!over || active.id === over.id) return;
    setDraft((prev) => ({
      ...prev,
      steps: reorderMacroSteps(prev.steps, String(active.id), String(over.id)),
    }));
  };

  const activeDragStep = useMemo(
    () => (activeDragId ? draft.steps.find((s) => s.id === activeDragId) ?? null : null),
    [activeDragId, draft.steps],
  );
  const activeDragIndex = useMemo(
    () => (activeDragId ? draft.steps.findIndex((s) => s.id === activeDragId) : -1),
    [activeDragId, draft.steps],
  );

  const statusTone = (): "ok" | "accent" | "bad" | "dim" => {
    if (!settings.macrosEnabled) return "dim";
    if (macroStatus?.pauseReason === "safe-mode") return "bad";
    if (macroStatus?.active) return "ok";
    return "accent";
  };

  const statusLabel = () => {
    if (!settings.macrosEnabled) return t("macros.statusDisabled");
    switch (macroStatus?.pauseReason) {
      case "safe-mode":
        return t("macros.statusSafeMode");
      case "window-focused":
        return t("macros.statusFocused");
      case "recording":
        return t("macros.statusRecording");
      case "executing":
        return t("macros.statusExecuting");
      case "disabled":
        return t("macros.statusDisabled");
      default:
        return t("macros.statusActive", {
          n: macroStatus?.registeredTriggers.length ?? enabledCount,
        });
    }
  };

  return (
    <StoryStage>
      <PageHeader>
        <div>
          <ChapterTag>
            <Keyboard size={11} />
            {t("macros.tag")}
          </ChapterTag>
          <Title>{t("macros.title")}</Title>
          <Subtitle>{t("macros.subtitle")}</Subtitle>
        </div>
        <Row style={{ gap: 12 }}>
          <MasterSwitchBox>
            <span>{t("macros.master")}</span>
            <ToggleSwitch
              aria-label={t("macros.master")}
              checked={settings.macrosEnabled}
              onChange={(e) => void saveSettings({ macrosEnabled: e.target.checked })}
            />
          </MasterSwitchBox>
          <Button onClick={() => startNewMacro()}>
            <Plus size={14} />
            {t("macros.new")}
          </Button>
        </Row>
      </PageHeader>

      {/* Runtime Status & Focus-Pause Strip */}
      <StatusStrip>
        <StatusLeft>
          <Pill tone={statusTone()}>{statusLabel()}</Pill>
          <Muted style={{ fontSize: 12 }}>
            {t("macros.count", { enabled: enabledCount, total: macros.length })}
          </Muted>
        </StatusLeft>
        <FocusGuardRow title={t("macros.suspendFocusedHint")}>
          <span>{t("macros.suspendFocused")}</span>
          <ToggleSwitch
            aria-label={t("macros.suspendFocused")}
            checked={settings.macroSuspendWhenFocused}
            onChange={(e) => void saveSettings({ macroSuspendWhenFocused: e.target.checked })}
          />
        </FocusGuardRow>
      </StatusStrip>

      {macroStatus?.lastError === "ELEVATED_TARGET" && (
        <UipiBanner>
          <AlertTriangle size={15} />
          <span>{t("macros.uipiBanner")}</span>
        </UipiBanner>
      )}

      <RiskBanner data-testid="macros-risk-banner">
        <AlertTriangle size={16} />
        <RiskText>
          <b>{t("macros.riskTitle")}</b>
          <p>{t("macros.riskBody")}</p>
        </RiskText>
        <RiskBtn type="button" onClick={() => setLegalOpen(true)}>
          <Scale size={12} /> {t("macros.riskReadLegal")}
        </RiskBtn>
      </RiskBanner>

      {/* One-click Quick Templates */}
      <TemplatesBar>
        <TemplatesLabel>
          <Sparkles size={13} />
          <span>{t("macros.templates")}</span>
        </TemplatesLabel>
        <TemplatesGrid>
          {QUICK_CHAT_TEMPLATES.map((tpl) => (
            <TemplateChip key={tpl.id} type="button" onClick={() => startNewMacro(tpl)}>
              <b>{t(tpl.nameKey)}</b>
              <span>{t(tpl.descKey)}</span>
            </TemplateChip>
          ))}
        </TemplatesGrid>
      </TemplatesBar>

      {/* Master-Detail Workspace */}
      <Workspace>
        {/* Left: Saved Macros List */}
        <ListPanel>
          <SearchBox>
            <Search size={14} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("macros.search")}
            />
          </SearchBox>

          {filteredMacros.length === 0 ? (
            <EmptyBox>
              <Keyboard size={28} />
              <p>{t("macros.empty")}</p>
            </EmptyBox>
          ) : (
            <MacroList>
              {filteredMacros.map((m) => {
                const selected = selectedId === m.id;
                const failed = failedSet.has(m.id);
                return (
                  <MacroItem
                    key={m.id}
                    $selected={selected}
                    $disabled={!m.enabled}
                    onClick={() => selectMacro(m)}
                  >
                    <MacroItemTop>
                      <Keycap $active={m.enabled && !failed} $warn={failed}>
                        {formatAcceleratorLabel(m.trigger) || "?"}
                      </Keycap>
                      <MacroMeta>
                        <b>{m.name}</b>
                        {failed && (
                          <WarnTag title={t("macros.regFailed")}>
                            <AlertTriangle size={11} />
                            <span>{t("macros.regFailed")}</span>
                          </WarnTag>
                        )}
                      </MacroMeta>
                      <div onClick={(e) => e.stopPropagation()}>
                        <ToggleSwitch
                          aria-label={m.name}
                          checked={m.enabled}
                          onChange={(e) => void handleToggleMacro(m, e.target.checked)}
                        />
                      </div>
                    </MacroItemTop>

                    <StepPreviewRow>
                      {m.steps.slice(0, 5).map((st) => (
                        <StepChip key={st.id} $kind={st.type}>
                          {st.type === "key"
                            ? formatAcceleratorLabel(st.key)
                            : st.type === "delay"
                              ? `${st.ms}ms`
                              : `“${st.text.length > 12 ? `${st.text.slice(0, 12)}…` : st.text}”`}
                        </StepChip>
                      ))}
                      {m.steps.length > 5 && <StepChip $kind="delay">+{m.steps.length - 5}</StepChip>}
                    </StepPreviewRow>

                    <ItemActions onClick={(e) => e.stopPropagation()}>
                      <IconBtn
                        type="button"
                        title={t("macros.copy")}
                        onClick={() => void handleDuplicate(m)}
                      >
                        <Copy size={12} />
                        <span>{t("macros.copy")}</span>
                      </IconBtn>
                      <IconBtn
                        type="button"
                        $danger
                        title={t("macros.delete")}
                        onClick={() => void handleDelete(m)}
                      >
                        <Trash2 size={12} />
                        <span>{t("macros.delete")}</span>
                      </IconBtn>
                    </ItemActions>
                  </MacroItem>
                );
              })}
            </MacroList>
          )}
        </ListPanel>

        {/* Right: Macro Editor */}
        <EditorCard>
          <EditorHeader>
            <EditorTitleGroup>
              <h3>{draft.id ? t("macros.editorEdit") : t("macros.editorNew")}</h3>
              {hasUnsavedChanges && <Pill tone="accent">{t("macros.unsaved")}</Pill>}
            </EditorTitleGroup>
            <Row>
              <Button
                variant="ghost"
                size="sm"
                disabled={draft.steps.length === 0 || testCountdown !== null}
                onClick={() => void handleTest()}
              >
                <Play size={13} />
                {testCountdown !== null
                  ? t("macros.testing", { s: testCountdown })
                  : t("macros.test3s")}
              </Button>
              <Button size="sm" onClick={(e) => void handleSave(e)}>
                <Check size={14} />
                {t("macros.save")}
              </Button>
            </Row>
          </EditorHeader>

          {/* Name + Trigger Hotkey */}
          <FormRow>
            <FieldBlock style={{ flex: 1.2 }}>
              <Label>{t("macros.name")}</Label>
              <TextInput
                value={draft.name}
                onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                placeholder={t("macros.namePh")}
              />
            </FieldBlock>

            <FieldBlock style={{ flex: 1 }}>
              <Label>{t("macros.trigger")}</Label>
              <TriggerCaptureBtn
                type="button"
                $capturing={capturingTrigger}
                $error={triggerReserved || (draft.enabled && !!triggerConflict)}
                onClick={() => {
                  setRecordingSequence(false);
                  setCapturingStepId(null);
                  setCapturingTrigger((v) => !v);
                }}
              >
                <Keyboard size={14} />
                <span>
                  {capturingTrigger
                    ? t("macros.triggerCapturing")
                    : draft.trigger
                      ? formatAcceleratorLabel(draft.trigger)
                      : t("macros.triggerEmpty")}
                </span>
              </TriggerCaptureBtn>
              <FieldHint>{t("macros.triggerHint")}</FieldHint>
              {triggerReserved && <ErrorHint>{t("macros.errReserved")}</ErrorHint>}
              {!triggerReserved && draft.enabled && triggerConflict && (
                <ErrorHint>{t("macros.conflictMacro", { name: triggerConflict.name })}</ErrorHint>
              )}
            </FieldBlock>
          </FormRow>

          {/* Quick Chat Helper */}
          <QuickChatBox>
            <QuickChatHeader>
              <MessageSquare size={14} />
              <b>{t("macros.quickChatTitle")}</b>
              <span>{t("macros.quickChatHint")}</span>
            </QuickChatHeader>
            <QuickChatRow>
              <MiniField>
                <label>{t("macros.openKey")}</label>
                <SmallSelect value={qcOpenKey} onChange={(e) => setQcOpenKey(e.target.value)}>
                  <option value="Y">Y (CS2 全体)</option>
                  <option value="U">U (CS2 队内)</option>
                  <option value="Enter">Enter</option>
                  <option value="Shift+Enter">Shift + Enter</option>
                  <option value="T">T</option>
                  <option value="">{t("macros.openKeyNone")}</option>
                </SmallSelect>
              </MiniField>

              <MiniField style={{ flex: 1, minWidth: 180 }}>
                <label>{t("macros.message")}</label>
                <TextInput
                  value={qcMessage}
                  onChange={(e) => setQcMessage(e.target.value)}
                  placeholder={t("macros.messagePh")}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleApplyQuickChat();
                    }
                  }}
                />
              </MiniField>

              <MiniField>
                <label>{t("macros.sendKey")}</label>
                <SmallSelect value={qcSendKey} onChange={(e) => setQcSendKey(e.target.value)}>
                  <option value="Enter">Enter</option>
                  <option value="">{t("macros.openKeyNone")}</option>
                </SmallSelect>
              </MiniField>

              <Row style={{ alignSelf: "flex-end" }}>
                <Button variant="ghost" size="sm" onClick={handleApplyQuickChat}>
                  <Sparkles size={13} />
                  {t("macros.applyQuickChat")}
                </Button>
                {draft.steps.length > 0 && (
                  <Button variant="ghost" size="sm" onClick={handleAppendQuickChat}>
                    <ListPlus size={13} />
                    {t("macros.appendQuickChat")}
                  </Button>
                )}
              </Row>
            </QuickChatRow>
          </QuickChatBox>

          {/* Action Steps Timeline (Sortable + Middle Insertion) */}
          <StepsHeaderGroup>
            <SectionBar>
              <StepsTitleCol>
                <Label style={{ marginBottom: 0 }}>
                  {t("macros.stepsTitle", { n: draft.steps.length })}
                </Label>
                {draft.steps.length > 0 && <StepsSubHint>{t("macros.stepsHint")}</StepsSubHint>}
              </StepsTitleCol>
              <Row style={{ flexWrap: "wrap" }}>
                <RecordBtn
                  type="button"
                  $recording={recordingSequence}
                  onClick={() => {
                    setCapturingTrigger(false);
                    setCapturingStepId(null);
                    setRecordingSequence((v) => !v);
                  }}
                >
                  {recordingSequence ? <Square size={11} /> : <Circle size={11} />}
                  <span>{recordingSequence ? t("macros.stopRecord") : t("macros.recordKeys")}</span>
                </RecordBtn>
                <SmallAddBtn type="button" onClick={() => addStep("key")}>
                  <Keyboard size={12} />
                  {t("macros.addKey")}
                </SmallAddBtn>
                <SmallAddBtn type="button" onClick={() => addStep("text")}>
                  <Type size={12} />
                  {t("macros.addText")}
                </SmallAddBtn>
                <SmallAddBtn type="button" onClick={() => addStep("delay")}>
                  <Clock size={12} />
                  {t("macros.addDelay")}
                </SmallAddBtn>
              </Row>
            </SectionBar>
          </StepsHeaderGroup>

          {recordingSequence && <RecordingBanner>{t("macros.recordingHint")}</RecordingBanner>}

          {draft.steps.length === 0 ? (
            <StepsEmpty>{t("macros.stepsEmpty")}</StepsEmpty>
          ) : (
            <StepsViewport>
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
                onDragCancel={() => setActiveDragId(null)}
              >
                <SortableContext
                  items={draft.steps.map((s) => s.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <StepsList>
                    {/* Top insertion slot (insert before step #1) */}
                    <InsertDivider
                      index={0}
                      open={insertAtIndex === 0}
                      onToggle={() => setInsertAtIndex((cur) => (cur === 0 ? null : 0))}
                      onInsertSingle={(type) => insertSingleStepAt(0, type)}
                      onInsertChatBlock={() => insertChatBlockAt(0)}
                      t={t}
                    />

                    {draft.steps.map((step, idx) => (
                      <StepGroup key={step.id}>
                        <SortableStepItem
                          step={step}
                          idx={idx}
                          total={draft.steps.length}
                          defaultTextMode={draft.defaultTextMode ?? "unicode"}
                          capturing={capturingStepId === step.id}
                          highlighted={recentlyAddedId === step.id}
                          insertOpenBelow={insertAtIndex === idx + 1}
                          autoFocusText={recentlyAddedId === step.id && step.type === "text"}
                          onStartCaptureKey={() => {
                            setCapturingTrigger(false);
                            setRecordingSequence(false);
                            setCapturingStepId((cur) => (cur === step.id ? null : step.id));
                          }}
                          onUpdateStep={(updater) => updateStep(step.id, updater)}
                          onMoveStep={(delta) => moveStep(idx, delta)}
                          onDuplicateStep={() => duplicateStepAt(idx)}
                          onToggleInsertBelow={() =>
                            setInsertAtIndex((cur) => (cur === idx + 1 ? null : idx + 1))
                          }
                          onRemoveStep={() => removeStep(step.id)}
                          t={t}
                        />
                        <InsertDivider
                          index={idx + 1}
                          open={insertAtIndex === idx + 1}
                          onToggle={() =>
                            setInsertAtIndex((cur) => (cur === idx + 1 ? null : idx + 1))
                          }
                          onInsertSingle={(type) => insertSingleStepAt(idx + 1, type)}
                          onInsertChatBlock={() => insertChatBlockAt(idx + 1)}
                          t={t}
                        />
                      </StepGroup>
                    ))}
                  </StepsList>
                </SortableContext>

                <DragOverlay dropAnimation={{ duration: 160, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }}>
                  {activeDragStep ? (
                    <DragGhost $kind={activeDragStep.type}>
                      <GripVertical size={14} />
                      <StepIndex>{activeDragIndex + 1}</StepIndex>
                      <StepKindBadge $kind={activeDragStep.type}>
                        {activeDragStep.type === "key"
                          ? t("macros.stepKey")
                          : activeDragStep.type === "text"
                            ? t("macros.stepText")
                            : t("macros.stepDelay")}
                      </StepKindBadge>
                      <DragGhostLabel>
                        {activeDragStep.type === "key"
                          ? formatAcceleratorLabel(activeDragStep.key)
                          : activeDragStep.type === "delay"
                            ? `${activeDragStep.ms} ms`
                            : activeDragStep.text || t("macros.stepTextPh")}
                      </DragGhostLabel>
                    </DragGhost>
                  ) : null}
                </DragOverlay>
              </DndContext>
            </StepsViewport>
          )}

          {/* Speed & Typing Mode Options */}
          <FooterOptions>
            <OptionItem>
              <div>
                <b>{t("macros.stepInterval")}</b>
                <span>{t("macros.stepIntervalHint")}</span>
              </div>
              <Row>
                <DelayInput
                  type="number"
                  min={0}
                  max={500}
                  value={draft.stepDelayMs}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      stepDelayMs: Math.max(0, Math.min(500, Number(e.target.value) || 0)),
                    }))
                  }
                />
                <Muted style={{ fontSize: 12 }}>ms</Muted>
              </Row>
            </OptionItem>

            <OptionItem>
              <div>
                <b>{t("macros.defaultTextMode")}</b>
                <span>
                  {draft.defaultTextMode === "clipboard"
                    ? t("macros.modeClipboardDesc")
                    : t("macros.modeUnicodeDesc")}
                </span>
              </div>
              <SmallSelect
                value={draft.defaultTextMode ?? "unicode"}
                onChange={(e) => {
                  const mode = e.target.value as MacroTextMode;
                  setQcMode(mode);
                  setDraft((prev) => ({ ...prev, defaultTextMode: mode }));
                }}
              >
                <option value="unicode">{t("macros.modeUnicode")} (Unicode)</option>
                <option value="clipboard">{t("macros.modeClipboard")} (Ctrl+V)</option>
              </SmallSelect>
            </OptionItem>
          </FooterOptions>
        </EditorCard>
      </Workspace>

      <LegalModal open={legalOpen} initialTab="disclaimer" onClose={() => setLegalOpen(false)} />
    </StoryStage>
  );
}

/* ————————————————————————— Styles ————————————————————————— */

const MasterSwitchBox = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 7px 12px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid ${({ theme }) => theme.glassBorder};
  span {
    font-size: 12.5px;
    font-weight: 600;
    color: ${({ theme }) => theme.textSoft};
  }
`;

const StatusStrip = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  padding: 11px 16px;
  margin-bottom: 14px;
  border-radius: 14px;
  background: #1a1c21;
  border: 1px solid ${({ theme }) => theme.glassBorder};
`;

const StatusLeft = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
`;

const FocusGuardRow = styled.label`
  display: inline-flex;
  align-items: center;
  gap: 9px;
  cursor: pointer;
  span {
    font-size: 12px;
    color: ${({ theme }) => theme.textSoft};
  }
`;

const UipiBanner = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 14px;
  margin-bottom: 14px;
  border-radius: 12px;
  background: rgba(255, 70, 85, 0.12);
  border: 1px solid rgba(255, 70, 85, 0.42);
  color: #ffb0be;
  font-size: 12.5px;
  line-height: 1.5;
  svg {
    flex: 0 0 auto;
    color: #ff8fa3;
  }
`;

const RiskBanner = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 11px;
  padding: 12px 14px;
  margin-bottom: 14px;
  border-radius: 12px;
  background: rgba(255, 90, 31, 0.10);
  border: 1px solid rgba(255, 90, 31, 0.38);
  color: ${({ theme }) => theme.textSoft};
  flex-wrap: wrap;
  > svg {
    flex: 0 0 auto;
    margin-top: 2px;
    color: #ff8b5e;
  }
`;

const RiskText = styled.div`
  flex: 1;
  min-width: 240px;
  b {
    display: block;
    font-size: 12.5px;
    color: #ffb193;
    margin-bottom: 3px;
  }
  p {
    margin: 0;
    font-size: 11.5px;
    line-height: 1.55;
  }
`;

const RiskBtn = styled.button`
  flex: 0 0 auto;
  align-self: center;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 11px;
  border-radius: 8px;
  border: 1px solid rgba(255, 139, 94, 0.45);
  background: rgba(255, 90, 31, 0.16);
  color: #ffd3c2;
  font-size: 11.5px;
  font-weight: 700;
  &:hover {
    background: rgba(255, 90, 31, 0.28);
    color: #ffffff;
  }
`;

const TemplatesBar = styled.div`
  margin-bottom: 16px;
`;

const TemplatesLabel = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: ${({ theme }) => theme.accentWarm};
`;

const TemplatesGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  @media (max-width: 900px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`;

const TemplateChip = styled.button`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
  padding: 11px 13px;
  border-radius: 12px;
  text-align: left;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.03);
  color: ${({ theme }) => theme.text};
  transition: border-color 0.16s ease, background 0.16s ease, transform 0.14s ease;
  b {
    font-size: 12.5px;
    font-weight: 700;
  }
  span {
    font-size: 11px;
    color: ${({ theme }) => theme.textDim};
    font-family: ${({ theme }) => theme.fontMono};
  }
  &:hover {
    border-color: rgba(216, 255, 0, 0.38);
    background: rgba(216, 255, 0, 0.07);
    transform: translateY(-1px);
  }
`;

const Workspace = styled.div`
  display: grid;
  grid-template-columns: minmax(280px, 340px) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
  @media (max-width: 920px) {
    grid-template-columns: 1fr;
  }
`;

const ListPanel = styled(Card)`
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const SearchBox = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 11px;
  border-radius: 10px;
  background: #0e0f12;
  border: 1px solid ${({ theme }) => theme.border};
  color: ${({ theme }) => theme.textDim};
  input {
    flex: 1;
    min-width: 0;
    background: transparent;
    border: none;
    outline: none;
    color: ${({ theme }) => theme.text};
    font-size: 12.5px;
  }
`;

const EmptyBox = styled.div`
  padding: 36px 16px;
  text-align: center;
  color: ${({ theme }) => theme.textDim};
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  p {
    font-size: 12.5px;
    line-height: 1.6;
    max-width: 260px;
  }
`;

const MacroList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 9px;
  max-height: 580px;
  overflow-y: auto;
`;

const MacroItem = styled.div<{ $selected: boolean; $disabled: boolean }>`
  padding: 12px;
  border-radius: 12px;
  cursor: pointer;
  border: 1px solid
    ${({ $selected }) => ($selected ? "rgba(216, 255, 0, 0.52)" : "rgba(255, 255, 255, 0.08)")};
  background: ${({ $selected }) =>
    $selected ? "rgba(216, 255, 0, 0.09)" : "rgba(255, 255, 255, 0.025)"};
  opacity: ${({ $disabled }) => ($disabled ? 0.65 : 1)};
  transition: border-color 0.16s ease, background 0.16s ease;
  &:hover {
    border-color: ${({ $selected }) =>
      $selected ? "rgba(216, 255, 0, 0.68)" : "rgba(255, 255, 255, 0.18)"};
  }
`;

const MacroItemTop = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
`;

const Keycap = styled.span<{ $active: boolean; $warn?: boolean }>`
  flex: 0 0 auto;
  min-width: 34px;
  padding: 4px 9px;
  border-radius: 8px;
  text-align: center;
  font-family: ${({ theme }) => theme.fontMono};
  font-size: 11.5px;
  font-weight: 750;
  color: ${({ $warn, $active }) =>
    $warn ? "#ff8fa3" : $active ? "#d8ff00" : "#a4aec2"};
  background: ${({ $warn, $active }) =>
    $warn
      ? "rgba(255, 70, 85, 0.14)"
      : $active
        ? "rgba(216, 255, 0, 0.14)"
        : "rgba(255, 255, 255, 0.06)"};
  border: 1px solid
    ${({ $warn, $active }) =>
      $warn
        ? "rgba(255, 70, 85, 0.42)"
        : $active
          ? "rgba(216, 255, 0, 0.42)"
          : "rgba(255, 255, 255, 0.14)"};
  box-shadow: inset 0 -2px 0 rgba(0, 0, 0, 0.32);
`;

const MacroMeta = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  b {
    font-size: 13px;
    font-weight: 650;
    color: ${({ theme }) => theme.text};
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
`;

const WarnTag = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10.5px;
  color: #ff8fa3;
  span {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
`;

const StepPreviewRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 9px;
`;

const StepChip = styled.span<{ $kind: "key" | "text" | "delay" }>`
  padding: 2px 7px;
  border-radius: 6px;
  font-size: 10.5px;
  font-family: ${({ theme }) => theme.fontMono};
  color: ${({ $kind }) =>
    $kind === "key" ? "#b7c5ff" : $kind === "text" ? "#fbc583" : "#9aa5ba"};
  background: ${({ $kind }) =>
    $kind === "key"
      ? "rgba(24, 224, 194, 0.13)"
      : $kind === "text"
        ? "rgba(255, 90, 31, 0.13)"
        : "rgba(255, 255, 255, 0.06)"};
  border: 1px solid
    ${({ $kind }) =>
      $kind === "key"
        ? "rgba(24, 224, 194, 0.25)"
        : $kind === "text"
          ? "rgba(255, 90, 31, 0.25)"
          : "rgba(255, 255, 255, 0.08)"};
`;

const ItemActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 9px;
  padding-top: 8px;
  border-top: 1px solid rgba(255, 255, 255, 0.05);
`;

const IconBtn = styled.button<{ $danger?: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border-radius: 7px;
  border: 1px solid transparent;
  background: transparent;
  font-size: 11px;
  color: ${({ theme, $danger }) => ($danger ? "#ff8fa3" : theme.textDim)};
  &:hover {
    color: ${({ theme, $danger }) => ($danger ? "#ffb0be" : theme.text)};
    background: ${({ $danger }) =>
      $danger ? "rgba(255, 70, 85, 0.12)" : "rgba(255, 255, 255, 0.06)"};
  }
`;

const EditorCard = styled(Card)`
  display: flex;
  flex-direction: column;
  gap: 15px;
`;

const EditorHeader = styled.div`
  position: sticky;
  top: 0;
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin: -20px -22px 0;
  padding: 15px 22px 13px;
  border-radius: ${({ theme }) => theme.radius} ${({ theme }) => theme.radius} 0 0;
  background: #1a1c21;
  backdrop-filter: blur(14px);
  border-bottom: 1px solid ${({ theme }) => theme.borderSoft};
  h3 {
    font-size: 15px;
    font-weight: 750;
    color: ${({ theme }) => theme.text};
  }
`;

const EditorTitleGroup = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 9px;
`;

const FormRow = styled.div`
  display: flex;
  gap: 14px;
  flex-wrap: wrap;
`;

const FieldBlock = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 200px;
`;

const Label = styled.label`
  font-size: 11.5px;
  font-weight: 700;
  color: ${({ theme }) => theme.textSoft};
  letter-spacing: 0.02em;
`;

const TextInput = styled.input`
  background: #0e0f12;
  color: ${({ theme }) => theme.text};
  border: 1px solid ${({ theme }) => theme.border};
  border-radius: 10px;
  padding: 7px 11px;
  font-size: 13px;
  outline: none;
  &:focus {
    border-color: rgba(216, 255, 0, 0.55);
  }
  &::placeholder {
    color: ${({ theme }) => theme.textDim};
  }
`;

const TriggerCaptureBtn = styled.button<{ $capturing: boolean; $error?: boolean }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 36px;
  padding: 0 14px;
  border-radius: 10px;
  font-family: ${({ theme }) => theme.fontMono};
  font-size: 13px;
  font-weight: 700;
  color: ${({ $capturing, $error, theme }) =>
    $error ? "#ff8fa3" : $capturing ? "#071912" : theme.accent};
  background: ${({ $capturing, $error }) =>
    $error
      ? "rgba(255, 70, 85, 0.14)"
      : $capturing
        ? "#d8ff00"
        : "rgba(216, 255, 0, 0.10)"};
  border: 1px solid
    ${({ $capturing, $error }) =>
      $error
        ? "rgba(255, 70, 85, 0.55)"
        : $capturing
          ? "#d8ff00"
          : "rgba(216, 255, 0, 0.36)"};
  transition: background 0.16s ease, border-color 0.16s ease;
  &:hover {
    border-color: ${({ $error }) =>
      $error ? "rgba(255, 70, 85, 0.75)" : "rgba(216, 255, 0, 0.65)"};
  }
`;

const FieldHint = styled.span`
  font-size: 11px;
  color: ${({ theme }) => theme.textDim};
  line-height: 1.45;
`;

const ErrorHint = styled.span`
  font-size: 11.5px;
  font-weight: 600;
  color: #ff8fa3;
`;

const QuickChatBox = styled.div`
  padding: 13px 14px;
  border-radius: 12px;
  background: rgba(255, 90, 31, 0.06);
  border: 1px solid rgba(255, 90, 31, 0.22);
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const QuickChatHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
  color: #fbc583;
  b {
    font-size: 12.5px;
    font-weight: 700;
  }
  span {
    font-size: 11.5px;
    color: ${({ theme }) => theme.textDim};
  }
`;

const QuickChatRow = styled.div`
  display: flex;
  align-items: flex-end;
  gap: 10px;
  flex-wrap: wrap;
`;

const MiniField = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  label {
    font-size: 11px;
    color: ${({ theme }) => theme.textSoft};
  }
`;

const SmallSelect = styled.select`
  padding: 7px 10px;
  border-radius: 9px;
  border: 1px solid ${({ theme }) => theme.border};
  background: #0e0f12;
  color: ${({ theme }) => theme.text};
  font-size: 12px;
  outline: none;
  cursor: pointer;
  &:focus {
    border-color: rgba(216, 255, 0, 0.55);
  }
`;

const StepsHeaderGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const StepsTitleCol = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
`;

const StepsSubHint = styled.span`
  font-size: 11px;
  color: ${({ theme }) => theme.textDim};
`;

const SectionBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
`;

const RecordBtn = styled.button<{ $recording: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 9px;
  font-size: 11.5px;
  font-weight: 650;
  color: ${({ $recording }) => ($recording ? "#fff" : "#ff9fb1")};
  background: ${({ $recording }) =>
    $recording ? "rgba(255, 70, 85, 0.85)" : "rgba(255, 70, 85, 0.12)"};
  border: 1px solid
    ${({ $recording }) => ($recording ? "#ff8fa3" : "rgba(255, 70, 85, 0.35)")};
`;

const SmallAddBtn = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 10px;
  border-radius: 9px;
  font-size: 11.5px;
  font-weight: 600;
  color: ${({ theme }) => theme.textSoft};
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.11);
  &:hover {
    color: ${({ theme }) => theme.text};
    border-color: rgba(255, 255, 255, 0.24);
  }
`;

const RecordingBanner = styled.div`
  padding: 9px 12px;
  border-radius: 10px;
  background: rgba(255, 70, 85, 0.12);
  border: 1px solid rgba(255, 70, 85, 0.35);
  color: #ffb0be;
  font-size: 12px;
`;

const StepsEmpty = styled.div`
  padding: 24px 14px;
  border-radius: 12px;
  border: 1px dashed rgba(255, 255, 255, 0.14);
  text-align: center;
  font-size: 12.5px;
  color: ${({ theme }) => theme.textDim};
`;

const StepsViewport = styled.div`
  max-height: 460px;
  overflow-y: auto;
  padding: 2px 4px 4px 2px;
  margin: -2px -4px -4px -2px;
`;

const StepsList = styled.div`
  display: flex;
  flex-direction: column;
`;

const StepGroup = styled.div`
  display: flex;
  flex-direction: column;
`;

const kindAccentColor = (kind: "key" | "text" | "delay") =>
  kind === "key"
    ? "rgba(24, 224, 194, 0.72)"
    : kind === "text"
      ? "rgba(255, 90, 31, 0.78)"
      : "rgba(148, 163, 184, 0.45)";

const StepRow = styled.div<{
  $kind: "key" | "text" | "delay";
  $dragging: boolean;
  $highlighted: boolean;
}>`
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: ${({ $kind }) => ($kind === "delay" ? "6px 10px" : "8px 10px")};
  border-radius: 11px;
  background: ${({ $highlighted, $kind }) =>
    $highlighted
      ? "rgba(216, 255, 0, 0.13)"
      : $kind === "delay"
        ? "rgba(255, 255, 255, 0.02)"
        : "rgba(255, 255, 255, 0.035)"};
  border: 1px solid
    ${({ $highlighted, $dragging, theme }) =>
      $dragging
        ? "rgba(216, 255, 0, 0.55)"
        : $highlighted
          ? "rgba(216, 255, 0, 0.55)"
          : theme.borderSoft};
  border-left: 3px solid ${({ $kind }) => kindAccentColor($kind)};
  transition: background 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;

  ${({ $dragging }) =>
    $dragging &&
    css`
      opacity: 0.32;
      border-style: dashed;
      background: rgba(216, 255, 0, 0.06);
    `}

  &:hover {
    border-color: rgba(255, 255, 255, 0.16);
    border-left-color: ${({ $kind }) => kindAccentColor($kind)};
  }
`;

const DragHandle = styled.button`
  flex: 0 0 auto;
  width: 22px;
  height: 26px;
  border-radius: 6px;
  display: grid;
  place-items: center;
  border: none;
  background: transparent;
  color: ${({ theme }) => theme.textDim};
  cursor: grab;
  touch-action: none;
  transition: color 0.15s ease, background 0.15s ease;
  &:hover {
    color: ${({ theme }) => theme.accent};
    background: rgba(216, 255, 0, 0.10);
  }
  &:active {
    cursor: grabbing;
  }
`;

const DragGhost = styled.div<{ $kind: "key" | "text" | "delay" }>`
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 9px 13px;
  border-radius: 11px;
  background: rgba(18, 22, 34, 0.96);
  border: 1px solid rgba(216, 255, 0, 0.62);
  border-left: 3px solid ${({ $kind }) => kindAccentColor($kind)};
  box-shadow: 0 14px 32px rgba(0, 0, 0, 0.55), 0 0 18px rgba(216, 255, 0, 0.18);
  color: ${({ theme }) => theme.text};
  pointer-events: none;
`;

const DragGhostLabel = styled.span`
  font-size: 12.5px;
  font-weight: 600;
  color: ${({ theme }) => theme.text};
  max-width: 340px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const InsertSlot = styled.div<{ $open: boolean }>`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: ${({ $open }) => ($open ? "40px" : "14px")};
  padding: ${({ $open }) => ($open ? "5px 0" : "0")};

  &::before {
    content: "";
    position: absolute;
    left: 12px;
    right: 12px;
    top: 50%;
    height: 1px;
    background: ${({ $open }) =>
      $open ? "rgba(216, 255, 0, 0.32)" : "rgba(255, 255, 255, 0.05)"};
    transition: background 0.16s ease;
    pointer-events: none;
  }

  &:hover::before {
    background: rgba(216, 255, 0, 0.36);
  }
`;

const InsertTriggerBtn = styled.button`
  position: relative;
  z-index: 1;
  width: 18px;
  height: 18px;
  border-radius: 999px;
  display: grid;
  place-items: center;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(15, 18, 28, 0.96);
  color: ${({ theme }) => theme.textDim};
  opacity: 0.45;
  transform: scale(0.86);
  transition: opacity 0.14s ease, transform 0.14s ease, border-color 0.14s ease, color 0.14s ease,
    background 0.14s ease;

  ${InsertSlot}:hover &,
  &:focus-visible {
    opacity: 1;
    transform: scale(1);
    border-color: rgba(216, 255, 0, 0.58);
    color: #d8ff00;
    background: rgba(16, 36, 30, 0.98);
  }
`;

const InsertMenu = styled.div`
  position: relative;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  padding: 5px 8px;
  border-radius: 10px;
  background: rgba(14, 18, 28, 0.98);
  border: 1px solid rgba(216, 255, 0, 0.48);
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.42);
`;

const InsertMenuTag = styled.span`
  font-family: ${({ theme }) => theme.fontMono};
  font-size: 10.5px;
  font-weight: 700;
  color: ${({ theme }) => theme.accent};
  padding: 0 4px;
`;

const InsertActionBtn = styled.button<{ $warm?: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  border-radius: 7px;
  font-size: 11px;
  font-weight: 650;
  color: ${({ $warm, theme }) => ($warm ? "#fbc583" : theme.text)};
  background: ${({ $warm }) =>
    $warm ? "rgba(255, 90, 31, 0.12)" : "rgba(255, 255, 255, 0.06)"};
  border: 1px solid
    ${({ $warm }) => ($warm ? "rgba(255, 90, 31, 0.30)" : "rgba(255, 255, 255, 0.12)")};
  &:hover {
    border-color: ${({ $warm }) =>
      $warm ? "rgba(255, 90, 31, 0.62)" : "rgba(216, 255, 0, 0.55)"};
    background: ${({ $warm }) =>
      $warm ? "rgba(255, 90, 31, 0.20)" : "rgba(216, 255, 0, 0.14)"};
  }
`;

const InsertCloseBtn = styled.button`
  width: 22px;
  height: 22px;
  border-radius: 6px;
  display: grid;
  place-items: center;
  border: none;
  background: transparent;
  color: ${({ theme }) => theme.textDim};
  &:hover {
    color: ${({ theme }) => theme.text};
    background: rgba(255, 255, 255, 0.08);
  }
`;

const StepIndex = styled.span`
  width: 22px;
  height: 22px;
  flex: 0 0 auto;
  border-radius: 6px;
  display: grid;
  place-items: center;
  font-family: ${({ theme }) => theme.fontMono};
  font-size: 11px;
  font-weight: 700;
  color: ${({ theme }) => theme.textDim};
  background: rgba(255, 255, 255, 0.05);
`;

const StepKindBadge = styled.span<{ $kind: "key" | "text" | "delay" }>`
  flex: 0 0 auto;
  padding: 3px 8px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 650;
  color: ${({ $kind }) =>
    $kind === "key" ? "#b7c5ff" : $kind === "text" ? "#fbc583" : "#a4aec2"};
  background: ${({ $kind }) =>
    $kind === "key"
      ? "rgba(24, 224, 194, 0.14)"
      : $kind === "text"
        ? "rgba(255, 90, 31, 0.14)"
        : "rgba(255, 255, 255, 0.07)"};
`;

const StepBody = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
`;

const StepKeyBtn = styled.button<{ $capturing: boolean }>`
  min-width: 82px;
  padding: 5px 11px;
  border-radius: 8px;
  font-family: ${({ theme }) => theme.fontMono};
  font-size: 12px;
  font-weight: 700;
  color: ${({ $capturing }) => ($capturing ? "#071912" : "#dbe4ff")};
  background: ${({ $capturing }) => ($capturing ? "#d8ff00" : "rgba(24, 224, 194, 0.16)")};
  border: 1px solid
    ${({ $capturing }) => ($capturing ? "#d8ff00" : "rgba(24, 224, 194, 0.35)")};
`;

const ModeToggle = styled.button<{ $paste: boolean }>`
  flex: 0 0 auto;
  padding: 6px 9px;
  border-radius: 8px;
  font-size: 11px;
  font-weight: 650;
  color: ${({ $paste }) => ($paste ? "#fbc583" : "#d8ff00")};
  background: ${({ $paste }) =>
    $paste ? "rgba(255, 90, 31, 0.12)" : "rgba(216, 255, 0, 0.10)"};
  border: 1px solid
    ${({ $paste }) => ($paste ? "rgba(255, 90, 31, 0.32)" : "rgba(216, 255, 0, 0.28)")};
`;

const DelayInput = styled.input`
  width: 78px;
  background: #0e0f12;
  color: ${({ theme }) => theme.text};
  border: 1px solid ${({ theme }) => theme.border};
  border-radius: 8px;
  padding: 5px 9px;
  font-family: ${({ theme }) => theme.fontMono};
  font-size: 12px;
  outline: none;
  &:focus {
    border-color: rgba(216, 255, 0, 0.55);
  }
`;

const StepControls = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: 0 0 auto;
`;

const TinyIconBtn = styled.button<{ $danger?: boolean; $accent?: boolean }>`
  width: 25px;
  height: 25px;
  border-radius: 7px;
  display: grid;
  place-items: center;
  border: 1px solid
    ${({ $accent }) => ($accent ? "rgba(216, 255, 0, 0.52)" : "rgba(255, 255, 255, 0.08)")};
  background: ${({ $accent }) =>
    $accent ? "rgba(216, 255, 0, 0.16)" : "rgba(255, 255, 255, 0.03)"};
  color: ${({ theme, $danger, $accent }) =>
    $danger ? "#ff8fa3" : $accent ? "#d8ff00" : theme.textSoft};
  &:hover:not(:disabled) {
    background: ${({ $danger }) =>
      $danger ? "rgba(255, 70, 85, 0.16)" : "rgba(255, 255, 255, 0.09)"};
  }
  &:disabled {
    opacity: 0.3;
    cursor: default;
  }
`;

const FooterOptions = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  padding-top: 12px;
  border-top: 1px solid ${({ theme }) => theme.borderSoft};
  @media (max-width: 720px) {
    grid-template-columns: 1fr;
  }
`;

const OptionItem = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.025);
  border: 1px solid ${({ theme }) => theme.borderSoft};
  div {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  b {
    font-size: 12px;
    font-weight: 650;
    color: ${({ theme }) => theme.text};
  }
  span {
    font-size: 11px;
    color: ${({ theme }) => theme.textDim};
  }
`;
