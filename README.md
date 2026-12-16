# DST Master Web Dashboard — Frontend

Frontend for the Dil Se Trader master dashboard, used to access dashboards and manage applications, staff and departments.

## Tech stack

- React 19 + Vite 8
- React Router 7
- Tailwind CSS 4
- Axios
- Lucide React icons
- ESLint 10

## Getting started

You need Node.js (`^20.19.0` or `>=22.12.0`) and the backend API running (by default at `http://localhost:5000`).

```bash
git clone https://github.com/Learnkaro-Education/Master_Web_Dashbaoard_Frontend.git
cd Master_Web_Dashbaoard_Frontend
npm install
```

Create a `.env` file in the project root:

```env
VITE_API_URL=http://localhost:5000
```

`VITE_API_URL` should always be set: the application service has no fallback value (the auth, staff and department services fall back to `http://localhost:5000`).

Start the dev server:

```bash
npm run dev
```

The app runs at `http://localhost:5176`. Vite also proxies `/api` requests to `http://localhost:5000`.

## Scripts

| Command           | Description                          |
| ----------------- | ------------------------------------ |
| `npm run dev`     | Start the development server         |
| `npm run build`   | Create a production build in `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint`    | Run ESLint                           |

## Routes

| Path                      | Page                   | Access      |
| ------------------------- | ---------------------- | ----------- |
| `/login`                  | Login                  | Public only |
| `/dashboard`              | Dashboard              | Protected   |
| `/dashboard/:dashboardId` | Specific dashboard     | Protected   |
| `/applications`           | Application management | Protected   |
| `/staff`                  | Staff management       | Protected   |
| `/departments`            | Department management  | Protected   |

`/` and any unknown path redirect to `/dashboard`.

## Project structure

```
src/
├── assets/       Images and SVGs
├── components/   Header, Sidebar, route guards
├── context/      Theme context
├── pages/        Route-level pages
├── services/     Backend API calls
├── utils/        Permissions and application icons
├── App.jsx       Route definitions
├── main.jsx      Entry point
└── index.css     Global styles
```
