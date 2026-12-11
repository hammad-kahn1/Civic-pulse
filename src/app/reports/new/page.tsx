"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { AlertTriangle, ArrowLeft, CheckCircle2, LoaderCircle, LocateFixed } from "lucide-react";

const categories = [
  "Roads",
  "Water",
  "Electricity",
  "Sanitation",
  "Streetlights",
  "Other",
] as const;
const priorities = ["Low", "Medium", "High"] as const;

type FieldName = "title" | "description" | "area" | "category" | "priority";
type FieldErrors = Partial<Record<FieldName, string>>;
type FormValues = Record<FieldName, string>;
type SimilarReport = { id: string; title: string; area: string; category: string; status: string | null; created_at: string | null; reasons: string[] };

const initialValues: FormValues = {
  title: "",
  description: "",
  area: "",
  category: "",
  priority: "",
};

const inputClass =
  "w-full rounded-xl border border-[#dce4e5] bg-white px-4 py-3 text-sm text-[#17394b] outline-none transition placeholder:text-[#91a0a6] focus:border-[#00668c]/60 focus:ring-2 focus:ring-[#43b7c5]/30";

export default function NewReportPage() {
  const router = useRouter();
  const submitting = useRef(false);
  const skipSimilarityCheck = useRef(false);
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState("");
  const [success, setSuccess] = useState(false);
  const [similarReports, setSimilarReports] = useState<SimilarReport[]>([]);
  const [similarityNote, setSimilarityNote] = useState("");
  const [reviewingMatches, setReviewingMatches] = useState(false);
  const [loading, setLoading] = useState(false);
  const [location, setLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locationMessage, setLocationMessage] = useState("");
  const [locationLoading, setLocationLoading] = useState(false);

  function captureLocation() {
    setLocationMessage("");
    if (!navigator.geolocation) {
      setLocationMessage("Location sharing is unavailable in this browser.");
      return;
    }
    setLocationLoading(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (Number.isFinite(coords.latitude) && Number.isFinite(coords.longitude) && Math.abs(coords.latitude) <= 90 && Math.abs(coords.longitude) <= 180) {
          setLocation({ latitude: coords.latitude, longitude: coords.longitude });
          setLocationMessage("Your location will be attached to this report.");
        } else {
          setLocationMessage("The location returned by your device was not valid.");
        }
        setLocationLoading(false);
      },
      () => {
        setLocationMessage("Location was not shared. You can submit without coordinates.");
        setLocationLoading(false);
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 },
    );
  }

  function validate() {
    const nextErrors: FieldErrors = {};
    if (!values.title.trim()) nextErrors.title = "Enter a short title for the issue.";
    if (!values.description.trim()) nextErrors.description = "Describe the issue and its impact.";
    if (!values.area.trim()) nextErrors.area = "Enter the neighborhood or area.";
    if (!categories.some((category) => category === values.category)) {
      nextErrors.category = "Choose a category for this issue.";
    }
    if (!priorities.some((priority) => priority === values.priority)) {
      nextErrors.priority = "Choose the urgency reported for this issue.";
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  function updateField(field: FieldName, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setSubmitError("");
    skipSimilarityCheck.current = false;
    setReviewingMatches(false);
    setSimilarReports([]);
    setSimilarityNote("");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    setSubmitError("");
    if (!validate()) return;

    submitting.current = true;
    setLoading(true);
    setSimilarityNote("");
    if (!skipSimilarityCheck.current) {
      try {
        const check = await fetch("/api/reports/similar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: values.title,
            description: values.description,
            area: values.area,
            category: values.category,
            ...(location ? { latitude: location.latitude, longitude: location.longitude } : {}),
          }),
        });
        const payload: unknown = await check.json().catch(() => null);
        if (check.status === 401) {
          router.replace("/login");
          return;
        }
        if (check.ok && typeof payload === "object" && payload !== null && "matches" in payload && Array.isArray(payload.matches)) {
          const matches = payload.matches.filter((item): item is SimilarReport => typeof item === "object" && item !== null &&
            "id" in item && typeof item.id === "string" && "title" in item && typeof item.title === "string" &&
            "area" in item && typeof item.area === "string" && "category" in item && typeof item.category === "string" &&
            "reasons" in item && Array.isArray(item.reasons) && item.reasons.every((reason: unknown) => typeof reason === "string"));
          if (matches.length) {
            submitting.current = false;
            setSimilarReports(matches);
            setReviewingMatches(true);
            setLoading(false);
            return;
          }
          if ("incomplete" in payload && payload.incomplete === true) setSimilarityNote("Some report sources could not be checked. You can still submit, but review the records before continuing.");
        } else {
          const message = typeof payload === "object" && payload !== null && "error" in payload && typeof payload.error === "string" ? payload.error : "Related reports could not be checked.";
          setSimilarityNote(`${message} You can still submit your report.`);
        }
      } catch {
        setSimilarityNote("Related reports could not be checked. You can still submit your report.");
      }
    }
    await sendReport();
  }

  async function sendReport() {
    let response: Response;
    try {
      response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: values.title,
          description: values.description,
          area: values.area,
          category: values.category,
          priority: values.priority,
          ...(location ? { latitude: location.latitude, longitude: location.longitude } : {}),
        }),
      });
    } catch {
      submitting.current = false;
      setSubmitError("Could not connect to URBIX. Check your connection and try again.");
      setLoading(false);
      return;
    }
    if (response.status === 401) {
      router.replace("/login");
      return;
    }
    if (!response.ok) {
      const result: unknown = await response.json().catch(() => null);
      const message = typeof result === "object" && result !== null && "error" in result && typeof result.error === "string"
        ? result.error
        : "We couldn’t submit your issue. Please try again.";
      submitting.current = false;
      setSubmitError(message);
      setLoading(false);
      return;
    }

    const result: unknown = await response.json().catch(() => null);
    if (typeof result === "object" && result !== null && "analysisNote" in result && typeof result.analysisNote === "string") {
      setSimilarityNote(result.analysisNote);
    }

    setSuccess(true);
    window.setTimeout(() => {
      router.replace("/dashboard");
      router.refresh();
    }, 700);
  }

  async function continueWithDistinctIssue() {
    if (submitting.current) return;
    submitting.current = true;
    skipSimilarityCheck.current = true;
    setReviewingMatches(false);
    setLoading(true);
    await sendReport();
  }

  return (
    <main className="page-transition min-h-screen bg-[#f6f4f2] px-4 py-8 text-[#17394b] sm:px-6 sm:py-12">
      <div className="mx-auto w-full max-w-3xl">
        <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm text-[#617986] transition hover:text-[#147b9a]">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to dashboard
        </Link>

        <header className="app-page-heading mb-7 mt-8">
          <p className="eyebrow"><span className="eyebrow-dot" />Community report</p>
          <h1 className="mt-3 text-4xl font-medium tracking-[-0.06em] text-[#17394b] sm:text-5xl">Submit an issue<span className="text-[#00668c]">.</span></h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-[#617986]">
            Share what needs attention in your area. Add enough detail to help your community understand the issue.
          </p>
        </header>

        <form onSubmit={handleSubmit} noValidate className="app-surface space-y-5 p-5 sm:p-8">
          {success ? (
            <p role="status" className="flex items-center gap-2 rounded-xl border border-[#00668c]/20 bg-[#00668c]/[0.08] px-4 py-3 text-sm text-[#186783]">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Issue submitted. Taking you to the dashboard…
            </p>
          ) : null}

          <div>
            <label htmlFor="title" className="mb-2 block text-sm font-medium text-[#17394b]">Issue title</label>
            <input id="title" name="title" required maxLength={160} value={values.title}
              onChange={(event) => updateField("title", event.target.value)}
              placeholder="e.g. Pothole on Maple Street" className={inputClass}
              aria-invalid={Boolean(errors.title)} aria-describedby={errors.title ? "title-error" : undefined} />
            {errors.title ? <p id="title-error" className="mt-1.5 text-xs text-[#963c34]">{errors.title}</p> : null}
          </div>

          <div>
            <label htmlFor="description" className="mb-2 block text-sm font-medium text-[#17394b]">Description</label>
            <textarea id="description" name="description" required rows={5} maxLength={3000}
              value={values.description} onChange={(event) => updateField("description", event.target.value)}
              placeholder="Describe what happened, where it is, and how it affects the community."
              className={`${inputClass} resize-y`} aria-invalid={Boolean(errors.description)}
              aria-describedby={errors.description ? "description-error" : undefined} />
            {errors.description ? <p id="description-error" className="mt-1.5 text-xs text-[#963c34]">{errors.description}</p> : null}
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="area" className="mb-2 block text-sm font-medium text-[#17394b]">Area</label>
              <input id="area" name="area" required maxLength={160} value={values.area}
                onChange={(event) => updateField("area", event.target.value)}
                placeholder="Neighborhood, street or landmark" className={inputClass}
                aria-invalid={Boolean(errors.area)} aria-describedby={errors.area ? "area-error" : undefined} />
              {errors.area ? <p id="area-error" className="mt-1.5 text-xs text-[#963c34]">{errors.area}</p> : null}
            </div>
            <div>
              <label htmlFor="category" className="mb-2 block text-sm font-medium text-[#17394b]">Category</label>
              <select id="category" name="category" required value={values.category}
                onChange={(event) => updateField("category", event.target.value)} className={inputClass}
                aria-invalid={Boolean(errors.category)} aria-describedby={errors.category ? "category-error" : undefined}>
                <option value="" disabled>Select a category</option>
                {categories.map((category) => <option key={category} value={category}>{category}</option>)}
              </select>
              {errors.category ? <p id="category-error" className="mt-1.5 text-xs text-[#963c34]">{errors.category}</p> : null}
            </div>
            <div>
              <label htmlFor="priority" className="mb-2 block text-sm font-medium text-[#17394b]">Reported urgency</label>
              <select id="priority" name="priority" required value={values.priority}
                onChange={(event) => updateField("priority", event.target.value)} className={inputClass}
                aria-invalid={Boolean(errors.priority)} aria-describedby={errors.priority ? "priority-error" : "priority-help"}>
                <option value="" disabled>How urgent does it seem?</option>
                {priorities.map((priority) => <option key={priority} value={priority}>{priority}</option>)}
              </select>
              {errors.priority ? <p id="priority-error" className="mt-1.5 text-xs text-[#963c34]">{errors.priority}</p> : <p id="priority-help" className="mt-1.5 text-xs leading-5 text-[#718993]">This is your assessment. Administrators make official priority decisions.</p>}
            </div>
          </div>

          {reviewingMatches ? <section aria-labelledby="similar-reports-heading" className="rounded-xl border border-[#eadbb5] bg-[#fffaf0] p-4 sm:p-5"><div className="flex items-start gap-3"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#98751e]" aria-hidden="true"/><div className="min-w-0 flex-1"><h2 id="similar-reports-heading" className="font-semibold text-[#17394b]">These reports may describe a related issue</h2><p className="mt-1 text-xs leading-5 text-[#617986]">The match is a heuristic based on report text, category, area, and available coordinates. It is not a decision and will not block a distinct report.</p><ul className="mt-3 space-y-2">{similarReports.map((match) => <li key={match.id} className="rounded-lg border border-[#eadbb5]/70 bg-white p-3"><Link href={`/reports/${encodeURIComponent(match.id)}`} target="_blank" className="font-medium text-sm text-[#147b9a] hover:text-[#00668c]">{match.title} ↗</Link><p className="mt-1 text-xs text-[#718993]">{match.area} · {match.category}{match.status ? ` · ${match.status}` : ""}</p><ul className="mt-2 flex flex-wrap gap-1.5">{match.reasons.map((reason) => <li key={reason} className="rounded-full bg-[#f7f2e5] px-2 py-1 text-[10px] text-[#765e2a]">{reason}</li>)}</ul></li>)}</ul><div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" onClick={() => { setReviewingMatches(false); setSimilarReports([]); }} className="min-h-10 rounded-lg border border-[#dce4e5] bg-white px-4 text-sm font-medium text-[#48606e]">Revise my report</button><button type="button" onClick={continueWithDistinctIssue} disabled={loading} className="min-h-10 rounded-lg bg-[#00668c] px-4 text-sm font-semibold text-white disabled:opacity-60">{loading ? "Submitting…" : "Continue, this is distinct"}</button></div></div></div></section> : null}
          {similarityNote ? <p role="status" className="rounded-lg border border-[#dce4e5] bg-white px-4 py-3 text-xs leading-5 text-[#617986]">{similarityNote}</p> : null}

          <section className="rounded-xl border border-[#dce4e5] bg-[#f7f9f8] p-4 sm:flex sm:items-center sm:justify-between sm:gap-4">
            <div>
              <h2 className="text-sm font-medium text-[#17394b]">Add a map location <span className="font-normal text-[#718993]">(optional)</span></h2>
              <p className="mt-1 text-xs leading-5 text-[#617986]">Your device location is only requested when you choose the button.</p>
              {location ? <p className="mt-1 text-xs text-[#186783]">Location attached: {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}</p> : null}
              {locationMessage ? <p role="status" className="mt-1 text-xs text-[#617986]">{locationMessage}</p> : null}
            </div>
            <div className="mt-3 flex shrink-0 gap-2 sm:mt-0">
              {location ? <button type="button" onClick={() => { setLocation(null); setLocationMessage("Location removed from this report."); }} className="min-h-10 rounded-lg border border-[#dce4e5] px-3 text-sm text-[#48606e] transition hover:bg-white">Remove</button> : null}
              <button type="button" onClick={captureLocation} disabled={locationLoading || loading || success} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[#00668c]/25 bg-white px-3 text-sm font-medium text-[#186783] transition hover:border-[#00668c]/45 disabled:opacity-60">
                {locationLoading ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <LocateFixed className="h-4 w-4" aria-hidden="true" />}
                {locationLoading ? "Getting location…" : location ? "Update location" : "Use my location"}
              </button>
            </div>
          </section>

          {submitError ? <p role="alert" className="rounded-xl border border-[#f1c4bd] bg-[#fff1ee] px-4 py-3 text-sm text-[#963c34]">{submitError}</p> : null}

          <div className="flex flex-col-reverse gap-3 border-t border-[#dce4e5] pt-5 sm:flex-row sm:justify-end">
            <Link href="/dashboard" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#dce4e5] px-5 text-sm font-medium text-[#48606e] transition hover:bg-[#edf2f2] hover:text-[#17394b]">Cancel</Link>
            <button type="submit" disabled={loading || success}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#00668c] px-5 text-sm font-semibold text-white transition hover:bg-[#0c7795] disabled:cursor-not-allowed disabled:opacity-60">
              {loading ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              {loading ? "Submitting…" : "Submit issue"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
