"use client";
export function LogoutButton() {
  return (
    <button
      type="button"
      className="btn-ghost btn-sm text-barra-texto hover:bg-barra-hover"
      onClick={async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        location.href = "/";
      }}
    >
      Sair
    </button>
  );
}
