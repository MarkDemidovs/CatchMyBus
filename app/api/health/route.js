import { connection } from "next/server";
import { sql } from "@/lib/db";

export async function GET() {
    // Run on every request, never pre-built at build time.
    await connection();
    try {
        await sql`SELECT 1`;
        return new Response("OK", { status: 200 });
    } catch (error) {
        console.error("Database connection error:", error);
        return new Response("Database connection error", { status: 500 });
    }
}