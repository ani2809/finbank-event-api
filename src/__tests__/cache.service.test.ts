
import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockGet, mockSet, mockDel } = vi.hoisted(() => ({
  mockGet: vi.fn(),
  mockSet: vi.fn(),
  mockDel: vi.fn(),
}));

vi.mock("../config/redis.js", () => ({
  redisClient: {
    get: mockGet,
    set: mockSet,
    del: mockDel,
  },
}));

import {
  getCache,
  setCache,
  deleteCache,
} from "../services/cache.service.js";

describe("Cache Service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return cached data when the key exists", async () => {
    const customers = [{ id: "1", name: "Alice" }];

    mockGet.mockResolvedValue(JSON.stringify(customers));

    const result = await getCache<typeof customers>("customers:all");

    expect(result).toEqual(customers);
    expect(mockGet).toHaveBeenCalledWith("customers:all");
  });

  it("should return null when the key does not exist", async () => {
    mockGet.mockResolvedValue(null);

    const result = await getCache("customers:all");

    expect(result).toBeNull();
  });

  it("should store data with the specified expiry", async () => {
    const customers = [{ id: "1", name: "Alice" }];

    mockSet.mockResolvedValue("OK");

    await setCache("customers:all", customers, 60);

    expect(mockSet).toHaveBeenCalledWith(
      "customers:all",
      JSON.stringify(customers),
      { EX: 60 }
    );
  });

  it("should delete a cache entry", async () => {
    mockDel.mockResolvedValue(1);

    await deleteCache("customers:all");

    expect(mockDel).toHaveBeenCalledWith("customers:all");
  });

  it("should handle Redis read errors gracefully", async () => {
    mockGet.mockRejectedValue(new Error("Redis unavailable"));

    const result = await getCache("customers:all");

    expect(result).toBeNull();
  });

  it("should handle Redis write errors gracefully", async () => {
    mockSet.mockRejectedValue(new Error("Redis unavailable"));

    await expect(
      setCache("customers:all", [], 60)
    ).resolves.toBeUndefined();
  });

  it("should handle Redis delete errors gracefully", async () => {
    mockDel.mockRejectedValue(new Error("Redis unavailable"));

    await expect(
      deleteCache("customers:all")
    ).resolves.toBeUndefined();
  });
});
