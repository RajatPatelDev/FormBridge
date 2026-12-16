import { describe, expect, it } from "vitest";
import worker from "../../apps/api/src/index";

describe("GET /v1/health", () => {
  it("returns a no-store JSON liveness response", async () => {
    const request = new Request("https://formbridge.test/v1/health");
    const response = await worker.fetch(request);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(response.headers.get("cache-control")).toBe("no-store");

    const body = await response.json() as {
      success: boolean;
      data: { service: string; status: string };
      meta: { apiVersion: string; timestamp: string };
    };

    expect(body.success).toBe(true);
    expect(body.data.service).toBe("formbridge-api");
    expect(body.data.status).toBe("ok");
    expect(body.meta.apiVersion).toBe("1.0");
    expect(Number.isNaN(Date.parse(body.meta.timestamp))).toBe(false);
  });
});

describe("unknown routes", () => {
  it("returns a normalized 404 response", async () => {
    const request = new Request("https://formbridge.test/not-a-route");
    const response = await worker.fetch(request);

    expect(response.status).toBe(404);

    const body = await response.json() as {
      success: boolean;
      error: { code: string };
    };

    expect(body.success).toBe(false);
    expect(body.error.code).toBe("NOT_FOUND");
  });
});
