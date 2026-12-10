# URBIX

**Better Cities. Built Together.**

URBIX helps communities report local issues, understand recurring concerns and coordinate civic action. The app uses Next.js, TypeScript, Tailwind CSS v4, shadcn/ui, Supabase and Lucide icons.

## Run locally

Install dependencies and start the development server:

```bash
npm install
npm run dev
```

Configure the existing Supabase project variables in `.env.local`:

```text
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

The service role key is server-only. `OPENAI_API_KEY` is optional; without it, URBIX uses its clearly labeled deterministic demo analysis. `OPENAI_MODEL` is optional and defaults to `gpt-4o-mini`.

Apply the SQL files in `supabase/migrations/` to the connected Supabase project before using voting and AI report analysis.

## Available commands

- `npm run dev` — start the local development server
- `npm run build` — build the production app
- `npm run lint` — run ESLint
- `npm start` — serve a production build
