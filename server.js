"use strict";

const fastify = require("fastify")({ logger: true });
const fastifyStatic = require("@fastify/static");
const path = require("path");
const dotenv = require("dotenv");
const { signToken, verifyToken } = require("./jwt");

dotenv.config();

const PORT = 3000;
const JWT_SECRET = process.env.JWT_SECRET;
const AUTH_LOGIN = process.env.AUTH_LOGIN;
const AUTH_PASSWORD = process.env.AUTH_PASSWORD;
const PRODUCTS_API_URL = process.env.PRODUCTS_API_URL;
const PRODUCTS_API_KEY = process.env.PRODUCTS_API_KEY;

if (!JWT_SECRET || !AUTH_LOGIN || !AUTH_PASSWORD || !PRODUCTS_API_URL) {
    throw new Error("Missing required environment variables");
}

fastify.register(fastifyStatic, {
    root: __dirname,
    serve: false
});
fastify.get("/", async (request, reply) => {
    return reply.sendFile("index.html");
});
fastify.get("/style.css", async (request, reply) => {
    return reply.sendFile("style.css");
});
fastify.get("/script.js", async (request, reply) => {
    return reply.sendFile("script.js");
});
fastify.post("/auth", async (request, reply) => {
    const { login, password } = request.body || {};

    if (login !== AUTH_LOGIN || password !== AUTH_PASSWORD) {
        return reply.code(401).send({
            error: "Invalid login or password"
        });
    }
    const token = signToken({ login }, JWT_SECRET);
    return { token };
});

fastify.addHook("preHandler", async (request, reply) => {
    if (!request.url.startsWith("/api/")) {
        return;
    }
    const authorization = request.headers.authorization;
    if (!authorization || !authorization.startsWith("Bearer ")) {
        return reply.code(401).send({
            error: "Missing or invalid authorization header"
        });
    }
    const token = authorization.slice(7);
    try {
        request.user = verifyToken(token, JWT_SECRET);
    }
    catch (error) {
        return reply.code(401).send({
            error: "Invalid or expired token"
        });
    }
});

fastify.get("/api/products", async (request, reply) => {
    try {
        const url = new URL(PRODUCTS_API_URL);
        const allowedParams = ["page", "limit", "search"];
        for (const param of allowedParams) {
            if (request.query[param] !== undefined) {
                url.searchParams.set(param, request.query[param]);
            }
        }
        const headers = {};
        if (PRODUCTS_API_KEY) {
            headers["x-api-key"] = PRODUCTS_API_KEY;
        }
        const response = await fetch(url, { headers });
        if (!response.ok) {
            return reply.code(502).send({
                error: "External API request failed"
            });
        }
        const data = await response.json();
        return data;
    }
    catch (error) {
        request.log.error(error);
        return reply.code(502).send({
            error: "External API is unavailable"
        });
    }
});

const start = async () => {
    try {
        await fastify.listen({ port: PORT, host: "0.0.0.0" });
        console.log(`Server is running at http://localhost:${PORT}`);
    } catch (error) {
        fastify.log.error(error);
        process.exit(1);
    }
};

if (require.main === module) {
    start();
}

module.exports = fastify;
