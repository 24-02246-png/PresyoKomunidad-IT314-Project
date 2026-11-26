import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/Auth.jsx';
import { useFetch } from './ui.jsx';

export default function Layout() {
  const { user, logout } = useAuth(); const nav = useNavigate(); const [open, setOpen] = useState(false);
  const { data } = useFetch('/settings'); const s = (data && data.settings) || {};
  const close = () => setOpen(false);
  return (<>
    {data && data.hasDemo && <div className="banner" role="note">Demonstration mode: stores and prices shown are DEMO DATA, not verified real-world prices.</div>}
    <header className="nav"><div className="wrap">
      <Link to="/" className="brand" onClick={close}><span className="logo">₱</span>PresyoKomunidad</Link>
      <button className="burger" aria-label="Toggle menu" aria-expanded={open} onClick={() => setOpen(!open)}>Menu</button>
      <nav className={'nav-links' + (open ? ' open' : '')} onClick={close} aria-label="Main">
        <NavLink to="/" end>Home</NavLink><NavLink to="/catalog">Catalog</NavLink><NavLink to="/compare">Compare</NavLink>
        <NavLink to="/history">Trends</NavLink><NavLink to="/analytics">Analytics</NavLink><NavLink to="/budget">Budget</NavLink><NavLink to="/stores">Stores</NavLink>
        <span style={{ flex: 1 }} />
        {user && user.role === 'store_rep' && <NavLink to="/store">Store portal</NavLink>}
        {user && user.role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
        {user ? <button className="link" onClick={() => { logout(); nav('/'); }}>Log out ({user.fullName.split(' ')[0]})</button>
          : <><NavLink to="/login">Log in</NavLink><NavLink to="/register">Register</NavLink></>}
      </nav></div></header>
    <main><Outlet /></main>
    <footer className="footer"><div className="wrap grid g3">
      <div><h3>PresyoKomunidad</h3><p>{s.tagline || 'Community commodity price monitoring for Batangas City'}</p></div>
      <div><h3>Coverage</h3><p>Batangas City, Batangas only.</p><p>{s.coverage_notice}</p></div>
      <div><h3>Contact</h3><p>{s.contact_address}<br />{s.contact_email}<br />{s.contact_phone}</p></div>
    </div></footer></>);
}
