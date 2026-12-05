import { MediaLibrary } from '../components/MediaLibrary'
import { useProject } from '../utils/projects'

export function MediaPage() {
  const project = useProject()
  return <>
    <div className="page-heading"><h1>Multimedia</h1><p>Sube imágenes y reutilízalas en artículos y páginas.</p></div>
    <MediaLibrary key={project} project={project} />
  </>
}
