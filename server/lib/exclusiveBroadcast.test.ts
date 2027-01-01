import { describe, expect, it } from "vitest";
import { getExclusiveBroadcastConfig } from "./exclusiveBroadcast.js";

const now = Date.parse("2027-01-01T00:00:00Z");
const approved = {
  EXCLUSIVE_BROADCAST_ENABLED: "true",
  EXCLUSIVE_BROADCAST_RIGHTS_REFERENCE: "test-license",
  EXCLUSIVE_BROADCAST_RIGHTS_VALID_UNTIL: "2027-02-01T00:00:00Z",
  EXCLUSIVE_BROADCAST_HLS_URL: "https://video.example.test/authorized.m3u8",
  EXCLUSIVE_BROADCAST_ALLOWED_ORIGIN: "https://video.example.test",
};

describe("exclusive broadcast activation", () => {
  it("is disabled by default", () => expect(getExclusiveBroadcastConfig({}, now)).toEqual({ enabled: false }));
  it("requires explicit rights and a future expiry", () => {
    for (const patch of [{ EXCLUSIVE_BROADCAST_RIGHTS_REFERENCE: "" }, { EXCLUSIVE_BROADCAST_RIGHTS_VALID_UNTIL: "2027-01-01T00:00:00Z" }, { EXCLUSIVE_BROADCAST_ENABLED: "false" }]) {
      expect(getExclusiveBroadcastConfig({ ...approved, ...patch }, now)).toEqual({ enabled: false });
    }
  });
  it("rejects viewing pages, HTTP, credential-bearing URLs and different origins", () => {
    for (const url of ["https://video.example.test/watch", "http://video.example.test/authorized.m3u8", "https://user:pass@video.example.test/authorized.m3u8", "https://other.example.test/authorized.m3u8"]) {
      expect(getExclusiveBroadcastConfig({ ...approved, EXCLUSIVE_BROADCAST_HLS_URL: url }, now)).toEqual({ enabled: false });
    }
  });
  it("does not expose the license reference or imply monetization approval", () => {
    expect(getExclusiveBroadcastConfig(approved, now)).toEqual({ enabled: true, hlsUrl: approved.EXCLUSIVE_BROADCAST_HLS_URL, validUntil: "2027-02-01T00:00:00.000Z", adsAuthorized: false });
  });
  it("requires separate monetization authorization", () => {
    expect(getExclusiveBroadcastConfig({ ...approved, EXCLUSIVE_BROADCAST_ADS_AUTHORIZED: "true" }, now)).toMatchObject({ enabled: true, adsAuthorized: true });
  });
});
