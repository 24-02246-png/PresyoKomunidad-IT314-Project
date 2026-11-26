import { createContext, useContext, useState } from 'react';
const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => { try { return JSON.parse(localStorage.getItem('pk_user')); } catch { return null; } });
  const login = (token, u) => { localStorage.setItem('pk_token', token); localStorage.setItem('pk_user', JSON.stringify(u)); setUser(u); };
  const logout = () => { localStorage.removeItem('pk_token'); localStorage.removeItem('pk_user'); setUser(null); };
  return <Ctx.Provider value={{ user, login, logout }}>{children}</Ctx.Provider>;
}
