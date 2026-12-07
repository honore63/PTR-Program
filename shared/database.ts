export function databaseUrlFromEnv(
  env: Record<string, string | undefined> = process.env,
): string {
  const configuredUrl = env.DATABASE_URL?.trim();
  if (configuredUrl) return configuredUrl;

  const host = env.DB_HOST?.trim();
  const name = env.DB_NAME?.trim();
  const user = env.DB_USER?.trim();
  if (!host || !name || !user) return "";

  const port = env.DB_PORT?.trim() || "3306";
  const formattedHost = host.includes(":") && !host.startsWith("[") ? `[${host}]` : host;
  const credentials = `${encodeURIComponent(user)}:${encodeURIComponent(env.DB_PASSWORD ?? "")}`;
  return `mysql://${credentials}@${formattedHost}:${port}/${encodeURIComponent(name)}`;
}
