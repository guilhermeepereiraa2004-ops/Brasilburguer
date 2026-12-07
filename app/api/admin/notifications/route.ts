export const dynamic = "force-dynamic";
function unavailable() { return Response.json({ error: "Este recurso não está disponível na prévia da Brasil Burguer.", code: "PREVIEW_ONLY" }, { status: 503, headers: { "Cache-Control": "no-store" } }); }
export function GET() { return unavailable(); }
export function POST() { return unavailable(); }
export function DELETE() { return unavailable(); }
