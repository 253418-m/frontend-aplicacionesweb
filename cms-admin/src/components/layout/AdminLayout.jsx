import { useState } from 'react'
import { NavLink, Outlet, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { getProjects } from '../../api/editorial'
import { useApiData } from '../../hooks/useApiData'
import { inProject } from '../../utils/projects'
import { AdminIcon } from '../AdminIcon'

const NAVIGATION = [
  { to: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
  { to: '/proyectos', label: 'Sitios', icon: 'projects' },
  { to: '/contenido', label: 'Contenido', icon: 'content' },
  { to: '/multimedia', label: 'Multimedia', icon: 'image' },
  { to: '/plantillas', label: 'Plantillas', icon: 'templates' },
  { to: '/revisiones', label: 'Revisiones', icon: 'review' },
  { to: '/publicaciones', label: 'Publicaciones', icon: 'publish' },
]

export function AdminLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [collapsed, setCollapsed] = useState(() => window.matchMedia?.('(max-width: 760px)')?.matches || false)
  const [params, setParams] = useSearchParams()
  const project = params.get('project') || ''
  const { data: projects } = useApiData(getProjects)

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className={collapsed ? 'admin-shell sidebar-collapsed' : 'admin-shell'}>
      <a className="skip-link" href="#admin-content">Saltar al contenido</a>
      <aside className="sidebar">
        <div className="sidebar-brand">
          <span className="brand-mark">CMS</span>
          <span>Panel editorial</span>
        </div>
        <button type="button" className="secondary-button sidebar-toggle" aria-controls="admin-nav"
          aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}>
          <AdminIcon name="menu" /> {collapsed ? 'Mostrar menú' : 'Ocultar menú'}
        </button>
        <nav id="admin-nav" hidden={collapsed} className="sidebar-nav" aria-label="Navegación administrativa">
          {NAVIGATION.map(({ to, label, icon }) => (
            <NavLink key={to} to={inProject(to, project)} className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
              <AdminIcon name={icon} /> {label}
            </NavLink>
          ))}
        </nav>
        <p className="sidebar-footnote">Administración privada</p>
      </aside>
      <div className="admin-workspace">
        <header className="topbar">
          <div>
            <label className="project-selector">Sitio administrado
              <select value={project} disabled={!projects} onChange={(event) => {
                const next = new URLSearchParams(params)
                if (event.target.value) next.set('project', event.target.value)
                else next.delete('project')
                setParams(next)
              }}>
                <option value="">Todos los sitios</option>
                {projects?.map((item) => <option value={item.site_key} key={item.site_key}>{item.name}</option>)}
              </select>
            </label>
          </div>
          <div className="account-actions">
            <span className="account-name">{user?.username}</span>
            <button type="button" className="secondary-button" onClick={handleLogout}>Cerrar sesión</button>
          </div>
        </header>
        <main id="admin-content" className="admin-main"><Outlet /></main>
      </div>
    </div>
  )
}
