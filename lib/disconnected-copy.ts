// This copy is a local, static catalog. Runtime database access is deliberately disabled.
export function blockExternalDatabase(): void {
  throw new Error("Esta cópia da Brasil Burguer não utiliza banco de dados.");
}
