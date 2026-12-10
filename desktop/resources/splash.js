const $ = (id) => document.getElementById(id);
const api = window.fichasDesktop;
if (api) {
  api.onStatus((s) => {
    if (s.error) {
      $("loading").hidden = true;
      $("error").hidden = false;
      $("error-message").textContent = s.error;
      $("error-detail").textContent = s.detail || "";
      $("retry").disabled = false;
      $("retry").focus();
    } else {
      $("error").hidden = true;
      $("loading").hidden = false;
      $("status").textContent = s.message;
    }
  });
  $("retry").addEventListener("click", () => { $("retry").disabled = true; api.retry(); });
  $("logs").addEventListener("click", () => api.openLogs());
  $("quit").addEventListener("click", () => api.quit());
}
