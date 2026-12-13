import { connection } from "next/server";
import { MIN_QUERY_LENGTH, searchStops } from "@/lib/stops";
import { cleanQuery } from "@/lib/search";

export async function GET(request) {
  await connection();

  const query = request.nextUrl.searchParams.get("q");

  if (cleanQuery(query).length < MIN_QUERY_LENGTH) {
    return Response.json(
      {
        error: `Add ?q= with at least ${MIN_QUERY_LENGTH} characters, e.g. /api/stops?q=sigulda`,
      },
      { status: 400 }
    );
  }

  try {
    const stops = await searchStops(query);
    return Response.json({ query, stops });
  } catch (error) {
    console.error("Stop search failed:", error);
    return Response.json({ error: "Stop search failed. Try again in a moment." }, { status: 500 });
  }
}
