// The API answer shape (spec 7.4) for the email routes: { success, data, error }. Never cached.
export type ApiResult<T> = { success: true; data: T; error: null } | { success: false; data: null; error: string };

const NO_STORE = { "Cache-Control": "no-store" };

export function ok<T>(data: T, status = 200): Response {
  return Response.json({ success: true, data, error: null } satisfies ApiResult<T>, { status, headers: NO_STORE });
}

export function fail(error: string, status: number): Response {
  return Response.json({ success: false, data: null, error } satisfies ApiResult<never>, { status, headers: NO_STORE });
}
