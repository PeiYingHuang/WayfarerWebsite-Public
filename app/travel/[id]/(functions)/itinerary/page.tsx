"use client";

import { use, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/app-provider";
import { useApi } from "@/lib/use-api";
import { uid } from "@/lib/format";
import type { ItineraryItem } from "@/types/domain";
import { ITINERARY_CATEGORIES, CATEGORY_MAP } from "@/lib/itinerary-categories";

// ── helpers ──────────────────────────────────────────────────────────────────

function buildDays(startDate: string, endDate: string): string[] {
  const days: string[] = [];
  const cur = new Date(startDate + "T00:00:00");
  const end = new Date(endDate + "T00:00:00");
  while (cur <= end) {
    const y = cur.getFullYear();
    const m = String(cur.getMonth() + 1).padStart(2, "0");
    const d = String(cur.getDate()).padStart(2, "0");
    days.push(`${y}-${m}-${d}`);
    cur.setDate(cur.getDate() + 1);
  }
  return days;
}

const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];

function formatDayLabel(date: string, index: number): string {
  const d = new Date(date + "T00:00:00");
  return `Day ${index + 1}｜${d.getMonth() + 1}/${d.getDate()}（${WEEKDAYS[d.getDay()]}）`;
}

type AddFormState = {
  startTime: string; endTime: string;
  durationHours: string; durationMinutes: string;
  title: string; location: string; notes: string; category: number | null;
};

const EMPTY_FORM: AddFormState = {
  startTime: "", endTime: "", durationHours: "", durationMinutes: "", title: "", location: "", notes: "", category: null,
};

function calcEndTime(startTime: string, hours: string, minutes: string): string {
  if (!startTime) return "";
  const total = (parseInt(hours || "0") * 60) + parseInt(minutes || "0");
  if (total <= 0) return "";
  const [h, m] = startTime.split(":").map(Number);
  const sum = h * 60 + m + total;
  return `${String(Math.floor(sum / 60) % 24).padStart(2, "0")}:${String(sum % 60).padStart(2, "0")}`;
}

function calcDuration(startTime: string, endTime: string): { hours: string; minutes: string } {
  if (!startTime || !endTime) return { hours: "", minutes: "" };
  const [sh, sm] = startTime.split(":").map(Number);
  const [eh, em] = endTime.split(":").map(Number);
  const diff = (eh * 60 + em) - (sh * 60 + sm);
  if (diff <= 0) return { hours: "", minutes: "" };
  return { hours: String(Math.floor(diff / 60)), minutes: String(diff % 60) };
}

// ── component ─────────────────────────────────────────────────────────────────

function ItineraryTab({
  travelId,
  startDate,
  endDate,
}: {
  travelId: string;
  startDate: string;
  endDate: string;
}) {
  const router = useRouter();
  const {
    ready,
    itineraries,
    addItineraryItem, updateItineraryItem, swapItineraryItemOrder,
    deleteItineraryItem, setItinerariesForTravel,
  } = useApp();
  const apiHook = useApi();

  const days = useMemo(() => buildDays(startDate, endDate), [startDate, endDate]);
  const [selectedDay, setSelectedDay] = useState(-1);
  const [showForm, setShowForm] = useState(false);
  const [insertAtOrder, setInsertAtOrder] = useState<number | null>(null);
  const [form, setForm] = useState<AddFormState>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [dayTitles, setDayTitles] = useState<Record<string, string>>({});
  const [showAiModal, setShowAiModal] = useState(false);
  const [aiPreferences, setAiPreferences] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const dragItemIdRef = useRef("");
  const pendingNavRef = useRef("/dashboard");
  const loadedDatesRef = useRef<Set<string>>(new Set());
  const dirtyDatesRef = useRef<Set<string>>(new Set());
  const dayDate = days[selectedDay] ?? "";

  // load from API
  useEffect(() => {
    if (!ready) return; // Wait for AppProvider to be ready
    let cancelled = false;
    apiHook.getItinerary(travelId)
      .then((res) => {
        if (cancelled) return;
        const items: ItineraryItem[] = [];
        const titles: Record<string, string> = {};
        for (const day of res.data) {
          loadedDatesRef.current.add(day.travelDate);
          if (day.dayTitle) titles[day.travelDate] = day.dayTitle;
          for (const detail of day.details) {
            items.push({
              id: detail.id, travelId, date: day.travelDate,
              startTime: detail.startTime ?? undefined, endTime: detail.endTime ?? undefined,
              title: detail.title, location: detail.locationName ?? undefined,
              notes: detail.description ?? undefined, category: detail.category ?? undefined,
              order: detail.sortOrder,
            });
          }
        }
        setItinerariesForTravel(travelId, items);
        setDayTitles(titles);
      })
      .catch((err) => { if (!cancelled) setLoadError(String(err?.message ?? err)); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, travelId]);

  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  useEffect(() => {
    if (!isDirty) return;
    window.history.pushState(null, "", window.location.href);
    const handler = () => { window.history.pushState(null, "", window.location.href); setShowLeaveConfirm(true); };
    window.addEventListener("popstate", handler);
    return () => window.removeEventListener("popstate", handler);
  }, [isDirty]);

  // ── derived ──────────────────────────────────────────────────────────────

  const dayItems = useMemo(() => itineraries
    .filter((item) => item.travelId === travelId && item.date === dayDate)
    .sort((a, b) => {
      if (a.startTime && b.startTime) return a.startTime.localeCompare(b.startTime);
      if (a.startTime) return -1;
      if (b.startTime) return 1;
      return a.order - b.order;
    }), [itineraries, travelId, dayDate]);

  const noTimeItems = useMemo(() => dayItems.filter((i) => !i.startTime).sort((a, b) => a.order - b.order), [dayItems]);
  const maxOrder = useMemo(() => Math.max(0, ...dayItems.map((i) => i.order)), [dayItems]);

  // ── handlers ─────────────────────────────────────────────────────────────

  const updateDayTitle = (date: string, title: string) => {
    setDayTitles((prev) => ({ ...prev, [date]: title }));
    dirtyDatesRef.current.add(date);
    setIsDirty(true);
  };

  const saveItem = () => {
    if (!form.title.trim()) return;
    if (editingId) {
      const existing = itineraries.find((i) => i.id === editingId);
      if (existing) updateItineraryItem({ ...existing, startTime: form.startTime || undefined, endTime: form.endTime || undefined, title: form.title.trim(), location: form.location.trim() || undefined, notes: form.notes.trim() || undefined, category: form.category || undefined });
      setEditingId(null);
    } else {
      addItineraryItem({ id: uid("it"), travelId, date: dayDate, startTime: form.startTime || undefined, endTime: form.endTime || undefined, title: form.title.trim(), location: form.location.trim() || undefined, notes: form.notes.trim() || undefined, category: form.category || undefined, order: insertAtOrder ?? maxOrder + 1 });
    }
    setForm(EMPTY_FORM); setShowForm(false); setInsertAtOrder(null);
    dirtyDatesRef.current.add(dayDate); setIsDirty(true);
  };

  const startEdit = (item: ItineraryItem) => {
    setForm({ startTime: item.startTime ?? "", endTime: item.endTime ?? "", title: item.title, location: item.location ?? "", notes: item.notes ?? "", category: item.category ?? null, durationHours: "", durationMinutes: "" });
    setEditingId(item.id); setShowForm(true);
  };

  const cancelForm = () => { setForm(EMPTY_FORM); setEditingId(null); setShowForm(false); setInsertAtOrder(null); };
  const startInsert = (order: number) => { setEditingId(null); setForm(EMPTY_FORM); setInsertAtOrder(order); setShowForm(true); };

  const handleDrop = (targetId: string) => {
    const fromId = dragItemIdRef.current; dragItemIdRef.current = "";
    if (!fromId || fromId === targetId) { setDragOverId(null); return; }
    swapItineraryItemOrder(fromId, targetId);
    dirtyDatesRef.current.add(dayDate); setIsDirty(true); setDragOverId(null);
  };

  const handleDeleteItem = (itemId: string) => {
    const item = itineraries.find((i) => i.id === itemId);
    if (item) dirtyDatesRef.current.add(item.date);
    deleteItineraryItem(itemId); setIsDirty(true);
  };

  const handleSave = async () => {
    setSaving(true); setSaveError(null);
    try {
      const datesToSave = days.filter((d) => dirtyDatesRef.current.has(d));
      if (datesToSave.length > 0) {
        await apiHook.upsertItinerary(travelId, {
          days: datesToSave.map((date) => {
            const dateItems = itineraries.filter((i) => i.travelId === travelId && i.date === date).sort((a, b) => { if (a.startTime && b.startTime) return a.startTime.localeCompare(b.startTime); if (a.startTime) return -1; if (b.startTime) return 1; return a.order - b.order; });
            return { date, dayNumber: days.indexOf(date) + 1, dayTitle: dayTitles[date] || null, details: dateItems.map((item, idx) => ({ title: item.title, description: item.notes ?? null, startTime: item.startTime ?? null, endTime: item.endTime ?? null, locationName: item.location ?? null, category: item.category ?? null, sortOrder: idx + 1 })) };
          }),
        });
      }
      dirtyDatesRef.current = new Set(); setIsDirty(false);
      setSaveSuccess(true); setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) { setSaveError(err instanceof Error ? err.message : "儲存失敗，請再試一次"); }
    finally { setSaving(false); }
  };

  const handleGenerateAiItinerary = async () => {
    setAiLoading(true); setAiError(null);
    try {
      const res = await apiHook.generateAiItinerary(travelId, aiPreferences.trim());
      const items: ItineraryItem[] = [];
      const titles: Record<string, string> = {};
      for (const day of res.data) {
        loadedDatesRef.current.add(day.travelDate);
        dirtyDatesRef.current.add(day.travelDate);
        if (day.dayTitle) titles[day.travelDate] = day.dayTitle;
        for (const detail of day.details) {
          items.push({
            id: uid("it"), travelId, date: day.travelDate,
            startTime: detail.startTime ?? undefined, endTime: detail.endTime ?? undefined,
            title: detail.title, location: detail.locationName ?? undefined,
            notes: detail.description ?? undefined, category: detail.category ?? undefined,
            order: detail.sortOrder,
          });
        }
      }
      setItinerariesForTravel(travelId, items);
      setDayTitles(titles);
      setIsDirty(true);
      setShowAiModal(false);
      setAiPreferences("");
    } catch (err) { setAiError(err instanceof Error ? err.message : "生成失敗，請再試一次"); }
    finally { setAiLoading(false); }
  };

  // ── add/edit form ─────────────────────────────────────────────────────────

  const formBlock = showForm ? (
    <div className="add-item-form" style={{ margin: "0.75rem 0", position: "relative" }}>
      <button type="button" onClick={cancelForm} style={{ position: "absolute", top: "0.5rem", right: "0.5rem", background: "none", border: "none", cursor: "pointer", fontSize: "1.1rem", color: "var(--ink-muted)", lineHeight: 1, padding: "0.2rem" }}>✕</button>
      <p style={{ margin: "0 0 0.75rem", fontWeight: 600, fontSize: "0.9rem", color: "var(--ink-1)" }}>{editingId ? "編輯行程" : "新增行程"}</p>
      <div className="row">
        <div>
          <label className="label">開始時間（選填）</label>
          <input className="input" type="time" value={form.startTime} onChange={(e) => { const start = e.target.value; const auto = calcEndTime(start, form.durationHours, form.durationMinutes); setForm((prev) => ({ ...prev, startTime: start, endTime: auto || prev.endTime })); }} />
        </div>
        <div>
          <label className="label">結束時間（選填）</label>
          <input className="input" type="time" value={form.endTime} onChange={(e) => { const end = e.target.value; const { hours, minutes } = calcDuration(form.startTime, end); setForm((prev) => ({ ...prev, endTime: end, durationHours: hours, durationMinutes: minutes })); }} />
        </div>
        <div>
          <label className="label">時長（選填）</label>
          <div style={{ display: "flex", alignItems: "center", gap: "0.3rem" }}>
            <input className="input" type="number" min="0" max="23" placeholder="0" value={form.durationHours} style={{ width: "4rem", textAlign: "center" }} onChange={(e) => { const h = e.target.value; const auto = calcEndTime(form.startTime, h, form.durationMinutes); setForm((prev) => ({ ...prev, durationHours: h, endTime: auto !== "" ? auto : prev.endTime })); }} />
            <span style={{ fontSize: "0.82rem", color: "var(--ink-2)" }}>時</span>
            <input className="input" type="number" min="0" max="59" step="5" placeholder="0" value={form.durationMinutes} style={{ width: "4rem", textAlign: "center" }} onChange={(e) => { const mins = e.target.value; const auto = calcEndTime(form.startTime, form.durationHours, mins); setForm((prev) => ({ ...prev, durationMinutes: mins, endTime: auto !== "" ? auto : prev.endTime })); }} />
            <span style={{ fontSize: "0.82rem", color: "var(--ink-2)" }}>分</span>
          </div>
        </div>
      </div>
      <div className="mt">
        <label className="label">行程名稱</label>
        <input className="input" placeholder="例：參觀羅浮宮" value={form.title} onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))} />
      </div>
      <div className="mt">
        <label className="label">地點（選填）</label>
        <input className="input" placeholder="例：Musée du Louvre, Paris" value={form.location} onChange={(e) => setForm((prev) => ({ ...prev, location: e.target.value }))} />
      </div>
      <div className="mt">
        <label className="label">備註（選填）</label>
        <textarea className="textarea" placeholder="門票資訊、注意事項…" value={form.notes} onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))} />
      </div>
      <div className="mt">
        <label className="label">分類（選填）</label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", marginTop: "0.3rem" }}>
          {ITINERARY_CATEGORIES.map((cat) => {
            const active = form.category === cat.key;
            return (
              <button
                key={cat.value}
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, category: active ? null : cat.key }))}
                style={{
                  display: "flex", alignItems: "center", gap: "0.3rem",
                  padding: "0.3rem 0.7rem", borderRadius: "2rem", fontSize: "0.82rem",
                  cursor: "pointer", border: "1px solid",
                  borderColor: active ? "var(--primary)" : "var(--border)",
                  background: active ? "var(--primary-light, #e8f0fe)" : "transparent",
                  fontWeight: active ? 600 : 400,
                  color: active ? "var(--primary)" : "var(--ink-1)",
                }}
              >
                <span>{cat.icon}</span>
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="row mt">
        <button type="button" className="cta-btn" onClick={saveItem} disabled={!form.title.trim()}>{editingId ? "儲存" : "新增"}</button>
        <button type="button" className="ghost-btn" onClick={cancelForm}>取消</button>
      </div>
    </div>
  ) : null;

  // ── render ────────────────────────────────────────────────────────────────

  return (
    <>
      {days.length === 0 ? (
        <p className="text-muted">此旅程尚未設定有效日期範圍。</p>
      ) : (
        <>
          <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: "0.5rem", marginBottom: "0.75rem" }}>
            {loadError ? <p style={{ fontSize: "0.82rem", color: "var(--danger)", margin: 0 }}>載入失敗：{loadError}</p> : null}
            {saveSuccess ? <p style={{ fontSize: "0.82rem", color: "var(--success, #16a34a)", margin: 0 }}>✓ 儲存成功</p> : null}
            {saveError ? <p style={{ fontSize: "0.82rem", color: "var(--danger)", margin: 0 }}>{saveError}</p> : null}
            <button type="button" className="ghost-btn" onClick={() => { setAiError(null); setShowAiModal(true); }}>✨ AI 生成行程</button>
            <button type="button" className="cta-btn" onClick={handleSave} disabled={saving || !isDirty}>{saving ? "儲存中…" : "儲存"}</button>
          </div>
          <div className="day-list">
            {days.map((day, gi) => {
              const d = new Date(day + "T00:00:00");
              const isOpen = gi === selectedDay;
              const thisDayItems = itineraries.filter((i) => i.travelId === travelId && i.date === day).sort((a, b) => { if (a.startTime && b.startTime) return a.startTime.localeCompare(b.startTime); if (a.startTime) return -1; if (b.startTime) return 1; return a.order - b.order; });
              const previewTitles = thisDayItems.slice(0, 3).map((i) => i.title).join(" · ");
              const extraCount = Math.max(0, thisDayItems.length - 3);
              const customTitle = dayTitles[day];
              return (
                <div key={day} className={`day-accordion${isOpen ? " open" : ""}`}>
                  <button type="button" className="day-accordion-header" onClick={() => { if (gi === selectedDay) { setSelectedDay(-1); } else { setSelectedDay(gi); setShowForm(false); setEditingId(null); setForm(EMPTY_FORM); } }}>
                    <div className="day-accordion-date">
                      <span className="day-accordion-day">Day {gi + 1}</span>
                      <span className="day-accordion-label">{d.getMonth() + 1}/{d.getDate()}（{WEEKDAYS[d.getDay()]}）</span>
                    </div>
                    <div className="day-accordion-preview">
                      {customTitle ? <span>{customTitle}</span> : thisDayItems.length === 0 ? <span className="day-accordion-empty">尚無行程</span> : <span>{previewTitles}{extraCount > 0 ? ` +${extraCount} 項` : ""}</span>}
                    </div>
                    <div className="day-accordion-meta">
                      {thisDayItems.length > 0 ? <span className="day-badge">{thisDayItems.length}</span> : null}
                      <span className="day-accordion-chevron">{isOpen ? "▾" : "▸"}</span>
                    </div>
                  </button>
                  {isOpen ? (
                    <div className="day-accordion-body">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
                        <span style={{ fontSize: "0.88rem", fontWeight: 600, color: "var(--ink-1)" }}>{formatDayLabel(dayDate, selectedDay)}</span>
                        {!showForm ? <button type="button" className="cta-btn" style={{ padding: "0.4rem 0.9rem", fontSize: "0.85rem" }} onClick={() => { setEditingId(null); setForm(EMPTY_FORM); setInsertAtOrder(null); setShowForm(true); }}>＋ 新增行程</button> : null}
                      </div>
                      <input className="input" placeholder="今日行程摘要（選填）" value={dayTitles[day] ?? ""} onChange={(e) => updateDayTitle(day, e.target.value)} style={{ marginBottom: "0.75rem", fontSize: "0.88rem" }} />
                      {dayItems.length === 0 && !showForm ? <p className="text-muted">這天還沒有行程，點擊右上角新增吧。</p> : null}
                      {dayItems.length > 0 ? (
                        <div className="timeline">
                          {dayItems.filter((i) => i.startTime).map((item, idx, arr) => {
                            const nextItem = arr[idx + 1];
                            const insertOrderBottom = nextItem ? (item.order + nextItem.order) / 2 : item.order + 0.5;
                            const insertOrderTop = item.order - 0.5;
                            return (
                              <div key={item.id} className="timeline-insert-wrapper" style={{ position: "relative" }}>
                                {idx === 0 && showForm && insertAtOrder !== null && insertAtOrder <= insertOrderTop ? <>{formBlock}</> : null}
                                {idx === 0 ? <button type="button" className="timeline-insert-btn top" onClick={() => startInsert(insertOrderTop)}>＋</button> : null}
                                <div className="timeline-item" onDragOver={(e) => { e.preventDefault(); setDragOverId(item.id); }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOverId(null); }} onDrop={(e) => { e.preventDefault(); handleDrop(item.id); }} style={{ outline: dragOverId === item.id ? "2px dashed var(--primary)" : undefined, borderRadius: dragOverId === item.id ? "var(--radius-sm)" : undefined }}>
                                  <div className="drag-handle" draggable onDragStart={() => { dragItemIdRef.current = item.id; }} onDragEnd={() => { dragItemIdRef.current = ""; setDragOverId(null); }} title="拖曳排序">⠿</div>
                                  <div className="timeline-time">
                                    <span className="timeline-time-val">{item.startTime}</span>
                                    {item.endTime ? (<><span style={{ display: "block", textAlign: "center", color: "var(--ink-muted)", fontSize: "0.8rem", lineHeight: 1.2 }}>~</span><span className="timeline-time-end">{item.endTime}</span></>) : null}
                                  </div>
                                  <div className="timeline-body">
                                    <p className="timeline-title">{item.category && CATEGORY_MAP[item.category] ? <span style={{ marginRight: "0.3rem" }}>{CATEGORY_MAP[item.category].icon}</span> : null}{item.title}</p>
                                    {item.location ? <p className="timeline-meta">📍 <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.location)}`} target="_blank" rel="noopener noreferrer" style={{ color: "inherit", textDecoration: "underline", textDecorationStyle: "dotted" }}>{item.location}</a></p> : null}
                                    {item.notes ? <p className="timeline-notes">{item.notes}</p> : null}
                                  </div>
                                  <div className="timeline-actions">
                                    <button type="button" className="timeline-action-btn" onClick={() => startEdit(item)}>編輯</button>
                                    <button type="button" className="timeline-action-btn danger" onClick={() => handleDeleteItem(item.id)}>刪除</button>
                                  </div>
                                </div>
                                <button type="button" className="timeline-insert-btn bottom" onClick={() => startInsert(insertOrderBottom)}>＋</button>
                                {showForm && insertAtOrder !== null && insertAtOrder > item.order && (!nextItem || insertAtOrder < nextItem.order) ? <>{formBlock}</> : null}
                              </div>
                            );
                          })}
                          {noTimeItems.length > 0 ? (
                            <>
                              {dayItems.some((i) => i.startTime) ? <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", margin: "0.25rem 0" }}><hr style={{ flex: 1, border: "none", borderTop: "1px dashed var(--border-strong)" }} /><span style={{ fontSize: "0.75rem", color: "var(--ink-muted)" }}>未指定時間</span><hr style={{ flex: 1, border: "none", borderTop: "1px dashed var(--border-strong)" }} /></div> : null}
                              {noTimeItems.map((item, idx) => {
                                const nextItem = noTimeItems[idx + 1];
                                const insertOrderBottom = nextItem ? (item.order + nextItem.order) / 2 : item.order + 0.5;
                                const insertOrderTop = item.order - 0.5;
                                return (
                                  <div key={item.id} className="timeline-insert-wrapper" style={{ position: "relative" }}>
                                    {idx === 0 && !dayItems.some((i) => i.startTime) && showForm && insertAtOrder !== null && insertAtOrder <= insertOrderTop ? <>{formBlock}</> : null}
                                    {idx === 0 && !dayItems.some((i) => i.startTime) ? <button type="button" className="timeline-insert-btn top" onClick={() => startInsert(insertOrderTop)}>＋</button> : null}
                                    <div className="timeline-item" onDragOver={(e) => { e.preventDefault(); setDragOverId(item.id); }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOverId(null); }} onDrop={(e) => { e.preventDefault(); handleDrop(item.id); }} style={{ outline: dragOverId === item.id ? "2px dashed var(--primary)" : undefined, borderRadius: dragOverId === item.id ? "var(--radius-sm)" : undefined }}>
                                      <div className="drag-handle" draggable onDragStart={() => { dragItemIdRef.current = item.id; }} onDragEnd={() => { dragItemIdRef.current = ""; setDragOverId(null); }} title="拖曳排序">⠿</div>
                                      <div className="timeline-time"><span className="timeline-no-time">#{idx + 1}</span></div>
                                      <div className="timeline-body">
                                        <p className="timeline-title">{item.title}</p>
                                        {item.location ? <p className="timeline-meta">📍 <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.location)}`} target="_blank" rel="noopener noreferrer" style={{ color: "inherit", textDecoration: "underline", textDecorationStyle: "dotted" }}>{item.location}</a></p> : null}
                                        {item.notes ? <p className="timeline-notes">{item.notes}</p> : null}
                                      </div>
                                      <div className="timeline-actions">
                                        <button type="button" className="timeline-action-btn" onClick={() => startEdit(item)}>編輯</button>
                                        <button type="button" className="timeline-action-btn danger" onClick={() => handleDeleteItem(item.id)}>刪除</button>
                                      </div>
                                    </div>
                                    <button type="button" className="timeline-insert-btn bottom" onClick={() => startInsert(insertOrderBottom)}>＋</button>
                                    {showForm && insertAtOrder !== null && insertAtOrder > item.order && (!nextItem || insertAtOrder < nextItem.order) ? <>{formBlock}</> : null}
                                  </div>
                                );
                              })}
                            </>
                          ) : null}
                        </div>
                      ) : null}
                      {showForm && insertAtOrder === null ? formBlock : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </>
      )}

      {showLeaveConfirm ? (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div className="panel" style={{ maxWidth: "22rem", width: "90%", margin: 0 }}>
            <p style={{ fontWeight: 700, fontSize: "1rem", marginBottom: "0.5rem" }}>確定要離開嗎？</p>
            <p className="text-muted" style={{ fontSize: "0.88rem", marginBottom: "1.25rem" }}>你有尚未儲存的行程變更。建議按「儲存」後再離開。</p>
            <div className="row">
              <button type="button" className="ghost-btn" style={{ color: "var(--danger)", borderColor: "var(--danger)" }} onClick={() => { setIsDirty(false); setShowLeaveConfirm(false); router.push(pendingNavRef.current); }}>繼續離開</button>
              <button type="button" className="cta-btn" onClick={() => setShowLeaveConfirm(false)}>繼續編輯</button>
            </div>
          </div>
        </div>
      ) : null}

      {showAiModal ? (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div className="panel" style={{ maxWidth: "26rem", width: "90%", margin: 0, position: "relative" }}>
            <button type="button" onClick={() => { if (aiLoading) return; setShowAiModal(false); setAiError(null); }} style={{ position: "absolute", top: "0.5rem", right: "0.5rem", background: "none", border: "none", cursor: "pointer", fontSize: "1.1rem", color: "var(--ink-muted)", lineHeight: 1, padding: "0.2rem" }}>✕</button>
            <p style={{ fontWeight: 700, fontSize: "1rem", marginBottom: "0.5rem" }}>✨ AI 生成每日行程</p>
            <p className="text-muted" style={{ fontSize: "0.85rem", marginBottom: "0.75rem" }}>請輸入你的偏好或需求，例如：想去的景點、飲食習慣、步調快慢、預算等，AI 將依此為整趟旅程生成建議行程。</p>
            <textarea
              className="textarea"
              placeholder="例：喜歡美食和拍照景點，行程不要太趕，帶小孩同行…"
              rows={5}
              value={aiPreferences}
              onChange={(e) => setAiPreferences(e.target.value)}
              disabled={aiLoading}
            />
            {aiError ? <p style={{ fontSize: "0.82rem", color: "var(--danger)", margin: "0.5rem 0 0" }}>{aiError}</p> : null}
            <div className="row mt">
              <button type="button" className="cta-btn" onClick={handleGenerateAiItinerary} disabled={aiLoading}>{aiLoading ? "生成中…" : "生成行程"}</button>
              <button type="button" className="ghost-btn" onClick={() => { setShowAiModal(false); setAiError(null); }} disabled={aiLoading}>取消</button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

export default function ItineraryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { travels } = useApp();
  const travel = travels.find((t) => t.id === id);
  if (!travel) return null;
  return <ItineraryTab travelId={id} startDate={travel.startDate} endDate={travel.endDate} />;
}
