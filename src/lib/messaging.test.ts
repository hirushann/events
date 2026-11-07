import { describe, expect, it } from "vitest";
import { advance, messagingScheduleSchema, optKeyword, parseReplyPayload, parseWebhook, replyPayload, toMsisdn } from "./messaging";

describe("messaging rules", () => {
  it("round-trips quick-reply payloads and rejects anything else", () => {
    expect(parseReplyPayload(replyPayload("yes", "cmabc123"))).toEqual({ action: "yes", messageId: "cmabc123" });
    expect(parseReplyPayload("rsvp:maybe:x")).toBeNull();
    expect(parseReplyPayload("rsvp:yes:bad id")).toBeNull();
    expect(parseReplyPayload(undefined)).toBeNull();
  });

  it("recognises STOP/START in English, Sinhala and Tamil", () => {
    expect(optKeyword(" STOP ")).toBe("stop");
    expect(optKeyword("Stop.")).toBe("stop");
    expect(optKeyword("නවත්වන්න")).toBe("stop");
    expect(optKeyword("நிறுத்து")).toBe("stop");
    expect(optKeyword("start")).toBe("start");
    expect(optKeyword("please stop by tomorrow")).toBeNull();
  });

  it("only moves statuses forward and keeps FAILED", () => {
    expect(advance("SENT", "DELIVERED")).toBe("DELIVERED");
    expect(advance("READ", "DELIVERED")).toBe("READ");
    expect(advance("DELIVERED", "FAILED")).toBe("FAILED");
    expect(advance("FAILED", "READ")).toBe("FAILED");
  });

  it("validates the schedule and normalises phone numbers", () => {
    expect(messagingScheduleSchema.parse({ reminderDays: ["2", "7", "7"], dayBefore: true })).toEqual({ reminderDays: [7, 2], dayBefore: true });
    expect(messagingScheduleSchema.safeParse({ reminderDays: [0], dayBefore: false }).success).toBe(false);
    expect(toMsisdn("077 123 4567")).toBe("94771234567");
    expect(toMsisdn("+44 7700 900123")).toBe("447700900123");
  });
});

describe("parseWebhook", () => {
  const wrap = (value: object) => ({ object: "whatsapp_business_account", entry: [{ id: "waba", changes: [{ field: "messages", value: { messaging_product: "whatsapp", ...value } }] }] });

  it("reads status updates with errors", () => {
    const body = wrap({
      statuses: [
        { id: "wamid.A", status: "read", timestamp: "1800000000", recipient_id: "94771234567" },
        { id: "wamid.B", status: "failed", timestamp: "1800000001", errors: [{ code: 131026, title: "Message undeliverable" }] },
      ],
    });
    expect(parseWebhook(body).statuses).toEqual([
      { providerMessageId: "wamid.A", status: "READ", at: new Date(1800000000 * 1000), error: undefined, errorCode: undefined },
      { providerMessageId: "wamid.B", status: "FAILED", at: new Date(1800000001 * 1000), error: "131026 Message undeliverable", errorCode: 131026 },
    ]);
  });

  it("reads template quick replies and text", () => {
    const body = wrap({
      contacts: [{ wa_id: "94771234567" }],
      messages: [
        { from: "94771234567", id: "wamid.in1", timestamp: "1", type: "button", button: { payload: "rsvp:yes:m1", text: "Attending" } },
        { from: "94771234567", id: "wamid.in2", timestamp: "2", type: "text", text: { body: "STOP" } },
      ],
    });
    expect(parseWebhook(body).inbound).toEqual([
      { from: "94771234567", id: "wamid.in1", payload: "rsvp:yes:m1", text: "Attending" },
      { from: "94771234567", id: "wamid.in2", payload: undefined, text: "STOP" },
    ]);
    expect(parseWebhook({ object: "page" })).toEqual({ statuses: [], inbound: [] });
  });
});
