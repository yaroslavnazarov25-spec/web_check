"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const { signToken } = require("../jwt");
process.env.JWT_SECRET = "test_secret";
process.env.AUTH_LOGIN = "admin";
process.env.AUTH_PASSWORD = "password";
process.env.PRODUCTS_API_URL = "https://example.com/api/products";
process.env.PRODUCTS_API_KEY = "test_api_key";
const fastify = require("../server");

test("API Gateway should protect and proxy products requests", async (t) => {
    t.after(async () => {
        await fastify.close();
    });

    const unauthorizedResponse = await fastify.inject({
        method: "GET",
        url: "/api/products"
    });
    assert.strictEqual(unauthorizedResponse.statusCode, 401);

    const token = signToken({ login: "admin" }, process.env.JWT_SECRET);
    let fetchCalled = false;

    t.mock.method(globalThis, "fetch", async (url, options) => {
        fetchCalled = true;
        const requestedUrl = new URL(url);
        assert.strictEqual(requestedUrl.searchParams.get("page"), "2");
        assert.strictEqual(requestedUrl.searchParams.get("limit"), "10");
        assert.strictEqual(requestedUrl.searchParams.get("search"), "phone");
        assert.strictEqual(options.headers["x-api-key"], "test_api_key");
        return {
            ok: true,
            json: async () => ({
                data: [
                    { id: 1, name: "Test Phone", price: 500 }
                ],
                pagination: {
                    page: 2,
                    totalPages: 5,
                    hasPrev: true,
                    hasNext: true
                }
            })
        };
    });

    const response = await fastify.inject({
        method: "GET",
        url: "/api/products?page=2&limit=10&search=phone",
        headers: {
            authorization: `Bearer ${token}`
        }
    });
    assert.strictEqual(response.statusCode, 200);
    assert.strictEqual(fetchCalled, true);
    const result = response.json();
    assert.strictEqual(result.data.length, 1);
    assert.strictEqual(result.data[0].name, "Test Phone");
});
