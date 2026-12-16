"use client";

import { createContext, useContext, useState, ReactNode } from "react";

interface AdminSecretContextValue {
  adminSecret: string;
  setAdminSecret: (secret: string) => void;
}

const AdminSecretContext = createContext<AdminSecretContextValue>({
  adminSecret: "",
  setAdminSecret: () => {},
});

export function AdminSecretProvider({ children }: { children: ReactNode }) {
  const [adminSecret, setAdminSecret] = useState("");
  return (
    <AdminSecretContext.Provider value={{ adminSecret, setAdminSecret }}>
      {children}
    </AdminSecretContext.Provider>
  );
}

export function useAdminSecret() {
  return useContext(AdminSecretContext);
}

export function AdminSecretInput() {
  const { adminSecret, setAdminSecret } = useAdminSecret();
  return (
    <div className="flex items-center gap-2">
      <label htmlFor="admin-secret" className="sr-only">
        Admin secret
      </label>
      <input
        id="admin-secret"
        type="password"
        value={adminSecret}
        onChange={(e) => setAdminSecret(e.target.value)}
        placeholder="Admin secret"
        className="
          w-32 sm:w-40 bg-background-card border border-border rounded-lg px-3 py-1.5
          text-xs focus:outline-none focus:border-accent transition-colors
          placeholder:text-foreground-subtle
        "
      />
    </div>
  );
}
