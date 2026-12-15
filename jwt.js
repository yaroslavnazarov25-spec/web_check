"use strict";

const crypto = require("crypto");
function encode(data) {
    return Buffer.from(JSON.stringify(data)).toString("base64url");
}

function createSignature(data, secret) {
    return crypto
        .createHmac("sha256", secret)
        .update(data)
        .digest("base64url");
}

function signToken(payload, secret) {
    const now = Math.floor(Date.now() / 1000);
    const header = {
        alg: "HS256",
        typ: "JWT"
    };
    const body = {
        ...payload,
        iat: now,
        exp: now + 15 * 60
    };
    const encodedHeader = encode(header);
    const encodedPayload = encode(body);
    const data = `${encodedHeader}.${encodedPayload}`;
    const signature = createSignature(data, secret);
    return `${data}.${signature}`;
}

function verifyToken(token, secret, now = Math.floor(Date.now() / 1000)) {
    const parts = token.split(".");
    if (parts.length !== 3) {
        throw new Error("Invalid token format");
    }
    const [encodedHeader, encodedPayload, signature] = parts;
    const header = JSON.parse(
        Buffer.from(encodedHeader, "base64url").toString()
    );

    if (header.alg !== "HS256" || header.typ !== "JWT") {
        throw new Error("Invalid token header");
    }

    const data = `${encodedHeader}.${encodedPayload}`;
    const expectedSignature = createSignature(data, secret);
    const actualBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expectedSignature);

    if (actualBuffer.length !== expectedBuffer.length ||
        !crypto.timingSafeEqual(actualBuffer, expectedBuffer)) {
        throw new Error("Invalid token signature");
    }
    const payload = JSON.parse(Buffer.from(encodedPayload, "base64url").toString());
    if (!Number.isInteger(payload.iat) ||
        !Number.isInteger(payload.exp) ||
        payload.exp <= now ||
        payload.iat > now) {
        throw new Error("Token expired or invalid");
    }

    return payload;
}

module.exports = {
    signToken,
    verifyToken
};
