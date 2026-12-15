import { describe, expect, it } from "vitest";
import { ApiError, shouldRetry } from "@/api/http";

describe("shouldRetry", () => {
	it("never retries client errors", () => {
		expect(shouldRetry(0, new ApiError(401))).toBe(false);
		expect(shouldRetry(0, new ApiError(404))).toBe(false);
	});

	it("retries network and server errors twice", () => {
		expect(shouldRetry(0, new TypeError("network"))).toBe(true);
		expect(shouldRetry(1, new ApiError(503))).toBe(true);
		expect(shouldRetry(2, new ApiError(503))).toBe(false);
	});
});
