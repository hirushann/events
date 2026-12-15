import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
process.env.AUTH_SECRET = "test-secret";
const { decryptJson, encryptJson } = await import("./secrets");
const { notifyLk } = await import("./sms/notify-lk");

describe("credential encryption", () => {
  it("round-trips and rejects tampering or another key", () => {
    const box = encryptJson({ accessToken: "EAAB..." });
    expect(box).not.toContain("EAAB");
    expect(decryptJson(box)).toEqual({ accessToken: "EAAB..." });
    const parts = box.split(".");
    // Change the first character to a different one (the box is random: a fixed replacement sometimes changed nothing).
    const tampered = (parts[3][0] === "A" ? "B" : "A") + parts[3].slice(1);
    expect(decryptJson([...parts.slice(0, 3), tampered].join("."))).toBeNull();
    process.env.CREDENTIALS_KEY = "another";
    expect(decryptJson(box)).toBeNull();
    delete process.env.CREDENTIALS_KEY;
  });
});

describe("Notify.lk", () => {
  afterEach(() => vi.restoreAllMocks());
  const provider = notifyLk({ provider: "notifylk", userId: "123", apiKey: "key", senderId: "NotifyDEMO" });

  it("posts the message, marking Sinhala/Tamil text as unicode", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(JSON.stringify({ status: "success", data: "Sent" })));
    await provider.send("94771234567", "Hello");
    await provider.send("94771234567", "ආයුබෝවන්");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://app.notify.lk/api/v1/send");
    expect(Object.fromEntries(init!.body as URLSearchParams)).toEqual({ user_id: "123", api_key: "key", sender_id: "NotifyDEMO", to: "94771234567", message: "Hello" });
    expect((fetchMock.mock.calls[1][1]!.body as URLSearchParams).get("type")).toBe("unicode");
  });

  it("throws on an error response so the send is marked failed", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ status: "error", errors: ["Invalid API key"] }), { status: 401 }));
    await expect(provider.send("94771234567", "Hi")).rejects.toThrow("Invalid API key");
  });
});
