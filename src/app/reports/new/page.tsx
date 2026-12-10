"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ArrowLeft, CheckCircle2, LoaderCircle } from "lucide-react";

const categories = [
  "Roads",
  "Water",
  "Electricity",
  "Sanitation",
  "Streetlights",
  "Other",
] as const;

type FieldName = "title" | "description" | "area" | "category";
type FieldErrors = Partial<Record<FieldName, string>>;
type FormValues = Record<FieldName, string>;

const initialValues: FormValues = {
  title: "",
  description: "",
  area: "",
  category: "",
};

const inputClass =
  "w-full rounded-xl border border-white/10 bg-[#0b1425] px-4 py-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-lime-300/60 focus:ring-2 focus:ring-lime-300/15";

export default function NewReportPage() {
  const router = useRouter();
  const submitting = useRef(false);
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  function validate() {
    const nextErrors: FieldErrors = {};
    if (!values.title.trim()) nextErrors.title = "Enter a short title for the issue.";
    if (!values.description.trim()) nextErrors.description = "Describe the issue and its impact.";
    if (!values.area.trim()) nextErrors.area = "Enter the neighborhood or area.";
    if (!categories.some((category) => category === values.category)) {
      nextErrors.category = "Choose a category for this issue.";
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  function updateField(field: FieldName, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setSubmitError("");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    setSubmitError("");
    if (!validate()) return;

    submitting.current = true;
    setLoading(true);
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
        }),
      });
    } catch {
      submitting.current = false;
      setSubmitError("Could not connect to CivicPulse. Check your connection and try again.");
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

    setSuccess(true);
    window.setTimeout(() => {
      router.replace("/dashboard");
      router.refresh();
    }, 700);
  }

  return (
    <main className="min-h-screen bg-[#080f1e] px-4 py-8 text-slate-100 sm:px-6 sm:py-12">
      <div className="mx-auto w-full max-w-3xl">
        <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-lime-200">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to dashboard
        </Link>

        <header className="mb-7 mt-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-lime-300">Community report</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">Submit an issue</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-slate-400">
            Share what needs attention in your area. Add enough detail to help your community understand the issue.
          </p>
        </header>

        <form onSubmit={handleSubmit} noValidate className="space-y-5 rounded-2xl border border-white/[0.08] bg-[#101a2c] p-5 sm:p-8">
          {success ? (
            <p role="status" className="flex items-center gap-2 rounded-xl border border-lime-300/20 bg-lime-300/[0.08] px-4 py-3 text-sm text-lime-100">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Issue submitted. Taking you to the dashboard…
            </p>
          ) : null}

          <div>
            <label htmlFor="title" className="mb-2 block text-sm font-medium text-slate-200">Issue title</label>
            <input id="title" name="title" required maxLength={160} value={values.title}
              onChange={(event) => updateField("title", event.target.value)}
              placeholder="e.g. Pothole on Maple Street" className={inputClass}
              aria-invalid={Boolean(errors.title)} aria-describedby={errors.title ? "title-error" : undefined} />
            {errors.title ? <p id="title-error" className="mt-1.5 text-xs text-rose-300">{errors.title}</p> : null}
          </div>

          <div>
            <label htmlFor="description" className="mb-2 block text-sm font-medium text-slate-200">Description</label>
            <textarea id="description" name="description" required rows={5} maxLength={3000}
              value={values.description} onChange={(event) => updateField("description", event.target.value)}
              placeholder="Describe what happened, where it is, and how it affects the community."
              className={`${inputClass} resize-y`} aria-invalid={Boolean(errors.description)}
              aria-describedby={errors.description ? "description-error" : undefined} />
            {errors.description ? <p id="description-error" className="mt-1.5 text-xs text-rose-300">{errors.description}</p> : null}
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="area" className="mb-2 block text-sm font-medium text-slate-200">Area</label>
              <input id="area" name="area" required maxLength={160} value={values.area}
                onChange={(event) => updateField("area", event.target.value)}
                placeholder="Neighborhood, street or landmark" className={inputClass}
                aria-invalid={Boolean(errors.area)} aria-describedby={errors.area ? "area-error" : undefined} />
              {errors.area ? <p id="area-error" className="mt-1.5 text-xs text-rose-300">{errors.area}</p> : null}
            </div>
            <div>
              <label htmlFor="category" className="mb-2 block text-sm font-medium text-slate-200">Category</label>
              <select id="category" name="category" required value={values.category}
                onChange={(event) => updateField("category", event.target.value)} className={inputClass}
                aria-invalid={Boolean(errors.category)} aria-describedby={errors.category ? "category-error" : undefined}>
                <option value="" disabled>Select a category</option>
                {categories.map((category) => <option key={category} value={category}>{category}</option>)}
              </select>
              {errors.category ? <p id="category-error" className="mt-1.5 text-xs text-rose-300">{errors.category}</p> : null}
            </div>
          </div>

          {submitError ? <p role="alert" className="rounded-xl border border-rose-300/20 bg-rose-300/[0.06] px-4 py-3 text-sm text-rose-200">{submitError}</p> : null}

          <div className="flex flex-col-reverse gap-3 border-t border-white/[0.07] pt-5 sm:flex-row sm:justify-end">
            <Link href="/dashboard" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-white/10 px-5 text-sm font-medium text-slate-300 transition hover:bg-white/[0.04] hover:text-white">Cancel</Link>
            <button type="submit" disabled={loading || success}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-lime-300 px-5 text-sm font-semibold text-[#10180a] transition hover:bg-lime-200 disabled:cursor-not-allowed disabled:opacity-60">
              {loading ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              {loading ? "Submitting…" : "Submit issue"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
