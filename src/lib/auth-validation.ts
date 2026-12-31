export function passwordsMatch(password: string, confirmation: string) {
  return password === confirmation;
}

export function safeRedirectPath(value: string | null | undefined, fallback = "/dashboard") {
  if (!value) return fallback;

  try {
    const destination = new URL(value, "http://clientflow.local");
    if (destination.origin !== "http://clientflow.local" || destination.pathname === "/login") return fallback;
    return `${destination.pathname}${destination.search}${destination.hash}`;
  } catch {
    return fallback;
  }
}
