import { Routes, Route, Navigate, Link } from 'react-router'
import BrowsePage from './pages/BrowsePage.jsx'

// "/" sends you back to the last browse view you had open (filters and page included).
function Home() {
  const last = localStorage.getItem('lastBrowse') ?? ''
  return <Navigate to={{ pathname: '/browse', search: last }} replace />
}

export default function App() {
  return (
    <>
      <header className="topbar"><Link to="/">Anime Browser</Link></header>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/browse" element={<BrowsePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}
