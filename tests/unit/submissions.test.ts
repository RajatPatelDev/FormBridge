import { describe, expect, it } from "vitest";
import worker from "../../apps/api/src/index";

const validPayload = {
  name: "Rajat Patel",
  email: "visitor@example.com",
  subject: "Project enquiry",
  message: "I would like to discuss your project.",
  website: ""
};

function jsonRequest(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request("https://formbridge.test/v1/submissions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...headers
    },
    body: JSON.stringify(body)
  });
}

describe("POST /v1/submissions request handling", () => {
  it("rejects a non-JSON content type", async () => {
    const request = new Request("https://formbridge.test/v1/submissions", {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: "hello"
    });

    const response = await worker.fetch(request);

    expect(response.status).toBe(415);
    expect((await response.json()).error.code).toBe("UNSUPPORTED_MEDIA_TYPE");
  });


  it("rejects media types that merely begin with application/json", async () => {
    const request = new Request("https://formbridge.test/v1/submissions", {
      method: "POST",
      headers: { "Content-Type": "application/jsonp" },
      body: JSON.stringify(validPayload)
    });

    const response = await worker.fetch(request);

    expect(response.status).toBe(415);
    expect((await response.json()).error.code).toBe("UNSUPPORTED_MEDIA_TYPE");
  });

  it("rejects malformed JSON", async () => {
    const request = new Request("https://formbridge.test/v1/submissions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{invalid"
    });

    const response = await worker.fetch(request);

    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("INVALID_JSON");
  });

  it("rejects invalid fields with a normalized validation response", async () => {
    const response = await worker.fetch(jsonRequest({
      ...validPayload,
      email: "not-an-email"
    }));

    expect(response.status).toBe(422);

    const body = await response.json();
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.fields.email).toBe("Please enter a valid email address.");
  });

  it("does not claim success before a storage provider is configured", async () => {
    const response = await worker.fetch(jsonRequest(validPayload));

    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("PROVIDER_NOT_CONFIGURED");
  });

  it("rejects request bodies larger than 16 KiB", async () => {
    const response = await worker.fetch(jsonRequest({
      ...validPayload,
      message: "x".repeat(17_000)
    }));

    expect(response.status).toBe(413);
    expect((await response.json()).error.code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("allows a configured origin and returns CORS headers", async () => {
    const request = jsonRequest(validPayload, {
      Origin: "https://portfolio.example"
    });

    const response = await worker.fetch(request, {
      ALLOWED_ORIGINS: "https://portfolio.example"
    });

    expect(response.status).toBe(503);
    expect(response.headers.get("access-control-allow-origin"))
      .toBe("https://portfolio.example");
    expect(response.headers.get("vary")).toBe("Origin");
  });

  it("blocks an origin that is not allowlisted", async () => {
    const request = jsonRequest(validPayload, {
      Origin: "https://attacker.example"
    });

    const response = await worker.fetch(request, {
      ALLOWED_ORIGINS: "https://portfolio.example"
    });

    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe("ORIGIN_NOT_ALLOWED");
    expect(response.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("answers allowed CORS preflight requests", async () => {
    const request = new Request("https://formbridge.test/v1/submissions", {
      method: "OPTIONS",
      headers: {
        Origin: "https://portfolio.example",
        "Access-Control-Request-Method": "POST"
      }
    });

    const response = await worker.fetch(request, {
      ALLOWED_ORIGINS: "https://portfolio.example"
    });

    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-methods")).toBe("POST, OPTIONS");
  });
});
