import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { assertReaderIdentityIsolatedFromZoamUser } from "./collision";

describe("ONE STORY reader privilege isolation", () => {
  it("documents separate identity planes", () => {
    expect(assertReaderIdentityIsolatedFromZoamUser()).toEqual({
      sharesUserTable: false,
      sharesAuthJsSession: false,
      inheritsZoamRoles: false,
      allowsSameEmail: true,
    });
  });

  it("authorize module never imports Auth.js or ZOAM admin guards", () => {
    const file = readFileSync(
      path.join(__dirname, "authorize.ts"),
      "utf8",
    );
    expect(file).not.toMatch(/from ["']@\/auth["']/);
    expect(file).not.toMatch(/requireAdminSession|isAdminRole|canSignInWithCredentials/);
    expect(file).not.toMatch(/UserRole/);
  });

  it("service never creates Auth.js sessions or collision-block emails", () => {
    const file = readFileSync(path.join(__dirname, "service.ts"), "utf8");
    expect(file).not.toMatch(/findPrivilegedZoamCollision|CollisionNotice/);
    expect(file).not.toMatch(/from ["']@\/auth["']/);
  });
});
