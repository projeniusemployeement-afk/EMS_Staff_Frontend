# ProJenius Staff Portal

The Staff Portal is a React and Vite single-page application. It authenticates against the ProJenius Express API using portal-specific HTTP-only cookies, CSRF tokens, and the `X-Portal: staff` request header.

## Local development

Requirements: Node.js 22 or newer and npm.

1. Install dependencies with `npm ci`.
2. Copy `.env.example` to `.env.local` and set `VITE_API_BASE_URL`. For local development, use `http://localhost:5000/api`.
3. Start the frontend with `npm run dev` (Vite serves the Staff Portal on port 5174).
4. Build for verification with `npm run build`; use `npm run preview` to serve the built files locally.

The API origin must also be allowed by the backend `CLIENT_ORIGINS` setting. Keep real secrets in the backend environment only; Vite variables are included in browser code.

## Deployment preparation

Deploy this repository as a Vercel Vite project with the repository root as the project root and `npm run build` as the build command. Set `VITE_API_BASE_URL` in Vercel to the backend API base URL, including `/api`. Configure the exact Staff Portal origin in the backend `CLIENT_ORIGINS`. With cross-site cookie authentication, configure backend cookies as `COOKIE_SAME_SITE=none` and `COOKIE_SECURE=true` over HTTPS. The included `vercel.json` sends client-side routes to `index.html`.

Deployment is not performed by this repository setup.