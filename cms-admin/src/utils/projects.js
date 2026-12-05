import { useSearchParams } from 'react-router-dom'

export const projectLayouts = {
  'personal-landing': { layout: 'professional-v1', slug: 'inicio' },
  'cms-product': { layout: 'product-v1', slug: 'producto' },
}

export function useProject() {
  const [params] = useSearchParams()
  return params.get('project') || ''
}

export function inProject(path, project) {
  return path + (project ? `?project=${encodeURIComponent(project)}` : '')
}
