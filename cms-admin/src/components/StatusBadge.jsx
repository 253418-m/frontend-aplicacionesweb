const STATUS_LABELS = {
  BORRADOR: 'Borrador',
  EN_REVISION: 'En revisión',
  PUBLICADO: 'Publicado',
  ARCHIVADO: 'Archivado',
}

export function StatusBadge({ status }) {
  return <span className={`status-badge status-${status?.toLowerCase() || 'unknown'}`}>
    {STATUS_LABELS[status] || status}
  </span>
}
