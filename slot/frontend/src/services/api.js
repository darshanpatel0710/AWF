// One helper for every backend call. Throws an Error that carries the HTTP status.
const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

export async function request(path, { method = 'GET', body, token } = {}) {
  const response = await fetch(BASE_URL + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    // response had no JSON body
  }

  if (!response.ok) {
    const error = new Error((data && data.message) || 'Request failed');
    error.status = response.status;
    throw error;
  }
  return data;
}
