// Copy only the allowed fields from a request body.
// Anything else (id, _id, createdAt, updatedAt, __v, unknown keys) is ignored.
export default function pick(body, allowed) {
  const source = body !== null && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const result = {};
  for (const key of allowed) {
    if (Object.hasOwn(source, key)) {
      result[key] = source[key];
    }
  }
  return result;
}
