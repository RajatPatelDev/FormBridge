const API_VERSION = "1.0";

function jsonResponse(
  body: Record<string, unknown>,
  status: number
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/v1/health") {
      return jsonResponse(
        {
          success: true,
          data: {
            service: "formbridge-api",
            status: "ok"
          },
          meta: {
            apiVersion: API_VERSION,
            timestamp: new Date().toISOString()
          }
        },
        200
      );
    }

    return jsonResponse(
      {
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "The requested resource was not found."
        },
        meta: {
          apiVersion: API_VERSION
        }
      },
      404
    );
  }
};
