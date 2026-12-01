# Ganpati Computer – Management System

Student, course and fee management for Ganpati Computer Education Center, Beawar.

```bash
npm install
npm run dev      # http://localhost:5173  (login: admin / any password)
```

## Structure
- `src/data/*.json` – starting data: the real course list (fees still to be filled in) and institute details. No students/payments.
- `src/store/DataContext.jsx` – **the only data layer**. Swap its actions for Neon (Postgres) API calls later.
- `src/store/AuthContext.jsx` – temporary login; replace with real auth when Neon is added.
- `src/lib/fees.js` – fee engine: payments are applied to installments oldest-first, so part payments work automatically.
- `src/pages/` – Dashboard, Students, Student detail, Fee collection, Dues & reminders, Courses, Reports, Settings, Receipt.

## Planned Neon (Postgres) tables
`courses`, `students` (with `installments` as a child table or JSONB), `payments`, `institute_settings` – fields mirror the JSON files.
