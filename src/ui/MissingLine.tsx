export function MissingLine({ as: Tag, material }: { as: 'span' | 'p'; material: string }) {
  return <Tag className="missing-line">Falta: {material}</Tag>
}
