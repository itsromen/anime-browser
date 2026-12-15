import { Routes, Route, Navigate, NavLink, useLocation } from 'react-router'
import BrowsePage from './pages/BrowsePage.jsx'
import { KINDS } from './filters.js'

// Each browser reopens exactly where you left it (filters and page included).
const lastView = (kind) => ({ pathname: kind.path, search: localStorage.getItem(`lastBrowse-${kind.key}`) ?? '' })

function TopBar() {
  useLocation() // re-render on every navigation so the links point at the latest saved view
  return (
    <header className="topbar">
      <span className="brand">Browser</span>
      {Object.values(KINDS).map((k) => (
        <NavLink key={k.key} to={lastView(k)} className={({ isActive }) => `navlink${isActive ? ' active' : ''}`}>
          {k.label}
        </NavLink>
      ))}
    </header>
  )
}

export default function App() {
  return (
    <>
      <TopBar />
      <Routes>
        <Route path="/" element={<Navigate to={lastView(KINDS.anime)} replace />} />
        <Route path="/browse" element={<BrowsePage key="anime" kind={KINDS.anime} />} />
        <Route path="/manga" element={<BrowsePage key="manga" kind={KINDS.manga} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}
