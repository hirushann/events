import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("./db", () => ({ db: {} }));

import { slugBeforeDelete, softDeletedEvent } from "./events";

describe("deleting an event and undoing it", () => {
  it("frees the link on delete and finds it again for Undo", () => {
    const event = { id: "evt123", slug: "amaya-and-dinuk" };
    const deleted = softDeletedEvent(event);
    expect(deleted.slug).not.toBe(event.slug);
    expect(deleted.deletedAt).toBeInstanceOf(Date);
    expect(slugBeforeDelete({ id: event.id, slug: deleted.slug })).toBe("amaya-and-dinuk");
  });

  it("leaves a link alone that was never renamed", () => {
    expect(slugBeforeDelete({ id: "evt123", slug: "our-day" })).toBe("our-day");
    // Another event's suffix is not this event's.
    expect(slugBeforeDelete({ id: "evt123", slug: "our-day--deleted-other" })).toBe("our-day--deleted-other");
  });
});
