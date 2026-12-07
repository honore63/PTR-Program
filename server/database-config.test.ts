import { describe, expect, it } from "vitest";
import { databaseUrlFromEnv } from "../shared/database";

describe("databaseUrlFromEnv", () => {
  it("uses the shared DB_* settings and safely encodes credentials", () => {
    expect(databaseUrlFromEnv({
      DB_HOST: "localhost",
      DB_PORT: "3307",
      DB_NAME: "ptrp",
      DB_USER: "local user",
      DB_PASSWORD: "p@ss:word",
    })).toBe("mysql://local%20user:p%40ss%3Aword@localhost:3307/ptrp");
  });

  it("prefers an explicit DATABASE_URL", () => {
    expect(databaseUrlFromEnv({
      DATABASE_URL: "mysql://override@db.example/ptrp",
      DB_HOST: "localhost",
      DB_NAME: "ignored",
      DB_USER: "root",
    })).toBe("mysql://override@db.example/ptrp");
  });

  it("does not construct a URL from incomplete settings", () => {
    expect(databaseUrlFromEnv({ DB_HOST: "localhost", DB_NAME: "ptrp" })).toBe("");
  });
});
