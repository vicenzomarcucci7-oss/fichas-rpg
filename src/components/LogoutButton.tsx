"use client";
export function LogoutButton() {
  return (
    <button
      type="button"
      className="btn-ghost btn-sm text-marfim-100 hover:bg-verde-700"
      onClick={async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        location.href = "/";
      }}
    >
      Sair
    </button>
  );
}
