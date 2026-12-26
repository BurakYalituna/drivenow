// Keeps the logged-in user and token, shared by all pages.
import { createContext, useContext, useState } from 'react';
import api from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('dn_user')); } catch { return null; }
  });

  const save = ({ token, user: u }) => {
    localStorage.setItem('dn_token', token);
    localStorage.setItem('dn_user', JSON.stringify(u));
    setUser(u);
    return u;
  };

  const login = async (email, password) => save((await api.post('/auth/login', { email, password })).data);
  const register = async (data) => save((await api.post('/auth/register', data)).data);
  const logout = () => {
    localStorage.removeItem('dn_token');
    localStorage.removeItem('dn_user');
    setUser(null);
  };

  return <AuthContext.Provider value={{ user, login, register, logout }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
