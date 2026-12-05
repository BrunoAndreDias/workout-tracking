export const acceptedVersion = <V extends number>(doc: Readonly<Record<string, unknown>>, versions: readonly V[]): V | undefined =>
  versions.find((v) => v === doc.version)

export const latestVersion = <V extends number>(versions: readonly [...V[], V]): V => versions[versions.length - 1]
