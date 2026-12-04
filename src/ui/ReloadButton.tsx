export function ReloadButton({ className, onClick }: { className: 'link-btn' | 'primary'; onClick: () => void }) {
  return (
    <button type="button" className={className} onClick={onClick}>
      Recarregar
    </button>
  )
}
