import crypto from "node:crypto";
import { safeEqual } from "./security.mjs";

export function twilioSignature(token, url, params) {
  const e = [...params.entries()].sort((
    a,
    b,
  ) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0));
  return crypto.createHmac("sha1", token).update(url + e.map(([k, v]) => k + v).join("")).digest("base64");
}

export function verifyTwilio({ token, url, params, signature }) {
  return !!token && typeof signature === "string" && signature.length < 200 &&
    safeEqual(signature, twilioSignature(token, url, params));
}

export function twiml(text) {
  const t = String(text).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c],
    );
  return '<?xml version="1.0" encoding="UTF-8"?><Response><Message>' + t + "</Message></Response>";
}
