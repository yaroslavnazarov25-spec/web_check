"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const { signToken, verifyToken } = require("../jwt");
const SECRET = "test_secret_key";

test("should create and verify a valid token", () => {
    const token = signToken({ login: "admin" }, SECRET);
    const payload = verifyToken(token, SECRET);
    assert.strictEqual(payload.login, "admin");
    assert.ok(payload.iat);
    assert.ok(payload.exp);
    assert.strictEqual(payload.exp - payload.iat, 900);
});

test("should reject a token with a wrong secret", () => {
    const token = signToken({ login: "admin" }, SECRET);
    assert.throws(() => {
        verifyToken(token, "wrong_secret");
    });
});

test("should reject an expired token", () => {
    const token = signToken({ login: "admin" }, SECRET);
    const payload = JSON.parse(
        Buffer.from(token.split(".")[1], "base64url").toString()
    );
    assert.throws(() => {
        verifyToken(token, SECRET, payload.exp);
    });
});

test("should reject a malformed token", () => {
    assert.throws(() => {
        verifyToken("invalid.token", SECRET);
    });
});
