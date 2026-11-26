import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { useAuth } from './context/Auth.jsx';
import Home from './pages/public/Home.jsx';
import Catalog from './pages/public/Catalog.jsx';
import Compare from './pages/public/Compare.jsx';
import History from './pages/public/History.jsx';
import Analytics from './pages/public/Analytics.jsx';
import Budget from './pages/public/Budget.jsx';
import Stores from './pages/public/Stores.jsx';
import { Login, Register } from './pages/public/Auth.jsx';
import Store from './pages/store/Store.jsx';
import Admin from './pages/admin/Admin.jsx';

function Guard({ roles, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <div className="wrap section"><div className="err">You do not have access to this page.</div></div>;
  return children;
}
export default function App() {
  return (<Routes><Route element={<Layout />}>
    <Route path="/" element={<Home />} /><Route path="/catalog" element={<Catalog />} /><Route path="/compare" element={<Compare />} />
    <Route path="/history" element={<History />} /><Route path="/analytics" element={<div className="wrap section"><Analytics /></div>} />
    <Route path="/budget" element={<Budget />} /><Route path="/stores" element={<Stores />} />
    <Route path="/login" element={<Login />} /><Route path="/register" element={<Register />} />
    <Route path="/store" element={<Guard roles={['store_rep']}><Store /></Guard>} />
    <Route path="/admin" element={<Guard roles={['admin']}><Admin /></Guard>} />
    <Route path="*" element={<div className="wrap section"><Empty404 /></div>} />
  </Route></Routes>);
}
const Empty404 = () => <div className="empty">Page not found.</div>;
