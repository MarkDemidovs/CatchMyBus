import { neon } from "@neondatabase/serverless";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error(
    "DATABASE_URL is not set.\n" +
      "- Locally: add it to .env.local (see .env.example).\n" +
      "- Scripts: run them with node --env-file=.env.local.\n" +
      "- On Vercel: add it in the project's Environment Variables, then redeploy."
  );
}

export const sql = neon(databaseUrl);
