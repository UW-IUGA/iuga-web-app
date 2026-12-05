/*
Purpose: Officer page for setting where and when buyers pick up shop orders. Checkout and the order confirmation
         show what is saved here, so a new board changes pickup days without a developer. A live preview shows the
         card students will see. Past days drop off on their own.
Authentication/Authorization Requirements: Logged in with the shop.purchases.review permission; the server checks
         it on every save.
Expected Request Information: GET /api/v1/shop/pickup to load, PUT /api/v1/shop/pickup { location, room, slots }
         to save.
Expected Response Information: { pickup: { location, room, slots: [{ date, startMinute, endMinute }] } }; a 400
         carries a message to show beside the form.
*/

import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { useAuthContext } from "../context/AuthContext";
import AdminBar from "../components/AdminBar";
import ShopPickupDetails from "../components/ShopPickupDetails";
import { PICKUP_API, minuteToTimeInput, timeInputToMinute } from "../utils/shopPickup";

const PERMISSION = "shop.purchases.review";
const DEFAULT_START = "12:00";
const DEFAULT_END = "16:00";

let nextRowId = 0;
function makeRow(date = "", start = DEFAULT_START, end = DEFAULT_END) {
  nextRowId += 1;
  return { id: nextRowId, date, start, end };
}

function todayInPacific() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function formFromPickup(pickup) {
  return {
    location: pickup?.location ?? "",
    room: pickup?.room ?? "",
    rows: (pickup?.slots ?? []).map((slot) =>
      makeRow(slot.date, minuteToTimeInput(slot.startMinute), minuteToTimeInput(slot.endMinute)),
    ),
  };
}

function rowSlot(row) {
  const startMinute = timeInputToMinute(row.start);
  const endMinute = timeInputToMinute(row.end);
  if (!row.date || startMinute === null || endMinute === null) return null;
  return { date: row.date, startMinute, endMinute: endMinute === 0 ? 1440 : endMinute };
}

function payloadFromForm(form) {
  return {
    location: form.location.trim(),
    room: form.room.trim(),
    slots: form.rows.map(rowSlot),
  };
}

async function readError(response, fallback) {
  try {
    const body = await response.json();
    return body?.message || body?.error || fallback;
  } catch {
    return fallback;
  }
}

export default function ShopSchedulePage() {
  const { isAuthenticated, user, signIn, can, permissionsLoading } = useAuthContext();
  const [view, setView] = useState("loading");
  const [form, setForm] = useState(() => formFromPickup(null));
  const [savedJson, setSavedJson] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const locationId = useId();
  const roomId = useId();
  const today = todayInPacific();

  const allowed = isAuthenticated && can(PERMISSION);

  useEffect(() => {
    if (!isAuthenticated) return setView("signedOut");
    if (permissionsLoading) return undefined;
    if (!allowed) return setView("forbidden");
    const controller = new AbortController();
    setView("loading");
    fetch(PICKUP_API, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return setView("error");
        const { pickup } = await response.json();
        const loaded = formFromPickup(pickup);
        setForm(loaded);
        setSavedJson(JSON.stringify(payloadFromForm(loaded)));
        setView("ready");
        return undefined;
      })
      .catch((failure) => {
        if (failure.name !== "AbortError") setView("error");
      });
    return () => controller.abort();
  }, [isAuthenticated, user, allowed, permissionsLoading, reloadKey]);

  const payload = useMemo(() => payloadFromForm(form), [form]);
  const dirty = JSON.stringify(payload) !== savedJson;
  const preview = useMemo(
    () => ({
      location: payload.location,
      room: payload.room,
      slots: payload.slots
        .filter((slot) => slot && slot.date >= today && slot.endMinute > slot.startMinute)
        .sort((a, b) => a.date.localeCompare(b.date) || a.startMinute - b.startMinute),
    }),
    [payload, today],
  );

  const setField = (field) => (event) => {
    const { value } = event.target;
    setForm((current) => ({ ...current, [field]: value }));
  };

  const setRow = (id, field) => (event) => {
    const { value } = event.target;
    setForm((current) => ({
      ...current,
      rows: current.rows.map((row) => (row.id === id ? { ...row, [field]: value } : row)),
    }));
  };

  const addRow = () => {
    setForm((current) => {
      const last = current.rows.at(-1);
      return { ...current, rows: [...current.rows, makeRow("", last?.start, last?.end)] };
    });
  };

  const removeRow = (id) => {
    setForm((current) => ({ ...current, rows: current.rows.filter((row) => row.id !== id) }));
  };

  const reset = useCallback(() => setReloadKey((key) => key + 1), []);

  const save = async (event) => {
    event.preventDefault();
    if (payload.slots.some((slot) => slot === null)) {
      setError("Choose a date, start time, and end time for every pickup day.");
      return;
    }
    setSaving(true);
    setError("");
    setStatus("");
    try {
      const response = await fetch(PICKUP_API, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (response.status === 401) return setView("signedOut");
      if (response.status === 403) return setView("forbidden");
      if (!response.ok) {
        setError(await readError(response, "The schedule wasn't saved. Try again."));
        return undefined;
      }
      const { pickup } = await response.json();
      const saved = formFromPickup(pickup);
      setForm(saved);
      setSavedJson(JSON.stringify(payloadFromForm(saved)));
      setStatus("Saved. Checkout now shows this schedule.");
    } catch {
      setError("Not saved. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
    return undefined;
  };

  return (
    <div className="shopAdmin">
      <AdminBar />
      <main className="shopAdmin__main">
        <div className="shopAdmin__heading">
          <h1 className="shopAdmin__title">Pickup schedule</h1>
          <p className="shopAdmin__muted">
            Set where and when students pick up orders. Checkout and the order confirmation show it right away.
          </p>
        </div>

        {view === "signedOut" && (
          <section className="shopAdmin__panel">
            <h2>Sign in to edit the pickup schedule</h2>
            <p>This page is for IUGA officers who run the shop.</p>
            <button type="button" className="shopAdmin__button shopAdmin__button--primary" onClick={signIn}>
              Sign in with UW NetID
            </button>
          </section>
        )}

        {view === "forbidden" && (
          <section className="shopAdmin__panel">
            <h2>No access to the pickup schedule</h2>
            <p>This page is for IUGA officers who run the shop.</p>
            <p>Ask an officer who manages roles to give you order review access.</p>
          </section>
        )}

        {view === "loading" && <p role="status">Loading the pickup schedule…</p>}

        {view === "error" && (
          <section className="shopAdmin__panel">
            <h2>The schedule didn&apos;t load</h2>
            <p>Check your connection and try again.</p>
            <button type="button" className="shopAdmin__button" onClick={reset}>
              Try again
            </button>
          </section>
        )}

        {view === "ready" && allowed && (
          <div className="shopSchedule">
            <form className="shopSchedule__form" onSubmit={save} noValidate>
              <fieldset className="shopSchedule__group">
                <legend>Location</legend>
                <label className="shopSchedule__field" htmlFor={locationId}>
                  <span>Building and floor</span>
                  <input
                    id={locationId}
                    value={form.location}
                    onChange={setField("location")}
                    placeholder="MGH 4th floor"
                    maxLength={80}
                    autoComplete="off"
                  />
                </label>
                <label className="shopSchedule__field" htmlFor={roomId}>
                  <span>
                    Room <span className="shopAdmin__muted">(optional)</span>
                  </span>
                  <input
                    id={roomId}
                    value={form.room}
                    onChange={setField("room")}
                    placeholder="iLounge (416)"
                    maxLength={80}
                    autoComplete="off"
                  />
                </label>
              </fieldset>

              <fieldset className="shopSchedule__group">
                <legend>Pickup days</legend>
                {form.rows.length === 0 && (
                  <p className="shopAdmin__muted">No pickup days. Students will see that pickup days are coming.</p>
                )}
                <ol className="shopSchedule__days">
                  {form.rows.map((row, index) => (
                    <li key={row.id} className="shopSchedule__day">
                      <label className="shopSchedule__field">
                        <span>Date</span>
                        <input type="date" value={row.date} min={today} onChange={setRow(row.id, "date")} />
                      </label>
                      <label className="shopSchedule__field">
                        <span>From</span>
                        <input type="time" step={900} value={row.start} onChange={setRow(row.id, "start")} />
                      </label>
                      <label className="shopSchedule__field">
                        <span>To</span>
                        <input type="time" step={900} value={row.end} onChange={setRow(row.id, "end")} />
                      </label>
                      <button
                        type="button"
                        className="shopAdmin__button shopSchedule__remove"
                        onClick={() => removeRow(row.id)}
                        aria-label={`Remove pickup day ${index + 1}`}
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ol>
                <button type="button" className="shopAdmin__button" onClick={addRow}>
                  Add a pickup day
                </button>
              </fieldset>

              {error && (
                <p className="shopSchedule__error" role="alert">
                  {error}
                </p>
              )}
              <p className="shopSchedule__status" role="status">
                {status}
              </p>

              <div className="shopSchedule__actions">
                <button
                  type="submit"
                  className="shopAdmin__button shopAdmin__button--primary"
                  disabled={!dirty || saving}
                >
                  {saving ? "Saving…" : "Save schedule"}
                </button>
                {dirty && !saving && (
                  <button type="button" className="shopAdmin__button" onClick={reset}>
                    Discard changes
                  </button>
                )}
              </div>
            </form>

            <aside className="shopSchedule__preview" aria-label="Preview">
              <p className="shopAdmin__muted">What students see</p>
              <ShopPickupDetails pickup={preview} headingLevel={2} />
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
