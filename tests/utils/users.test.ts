import { describe, it, expect } from "@jest/globals";
import { includesUser } from "../../src/utils/users.ts";

describe("includesUser", () => {
  it("matches a username-only list as before, ignoring case", () => {
    const list = ["Alice", "bob"];
    expect(includesUser(list, "alice", 111)).toBe(true);
    expect(includesUser(list, "BOB")).toBe(true);
    expect(includesUser(list, "carol", 111)).toBe(false);
    expect(includesUser(list, undefined, 111)).toBe(false);
  });

  it.each([111, "111"])("matches the id entry %p in a mixed list", (entry) => {
    const list = ["alice", entry];
    expect(includesUser(list, "alice", 222)).toBe(true);
    expect(includesUser(list, "renamed", 111)).toBe(true);
    expect(includesUser(list, undefined, 111)).toBe(true);
    expect(includesUser(list, "carol", 222)).toBe(false);
    expect(includesUser(list, undefined, 222)).toBe(false);
    expect(includesUser(list, undefined)).toBe(false);
  });

  it("does not match an id entry against a username", () => {
    expect(includesUser([111], "111", 222)).toBe(false);
    expect(includesUser(["111"], "111")).toBe(false);
  });

  it("handles a missing list", () => {
    expect(includesUser(undefined, "alice", 111)).toBe(false);
  });
});
