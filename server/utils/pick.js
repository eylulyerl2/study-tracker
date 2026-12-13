// Copies only the allowed fields from a request body. Everything else (id, _id, createdAt,
// updatedAt, unknown fields) is ignored, so a client can never set them.
export function pick(body, allowed) {
  const source = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const result = {};
  for (const field of allowed) {
    if (Object.hasOwn(source, field)) {
      result[field] = source[field];
    }
  }
  return result;
}