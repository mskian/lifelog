const retry = document.querySelector("button");
const line = document.querySelector("[role=status]");
let running = false,
  pending = false,
  timer,
  message,
  attempts = 0;
function schedule() {
  clearTimeout(timer);
  if (attempts < 4 && document.visibilityState === "visible") {
    const delay = [1000, 2500, 5000, 10000][attempts++];
    timer = setTimeout(check, delay);
  }
}
async function check() {
  if (running) {
    pending = true;
    return;
  }
  clearTimeout(timer);
  clearTimeout(message);
  running = true;
  retry.disabled = true;
  line.textContent = "Checking connection…";
  const controller = new AbortController();
  const deadline = setTimeout(() => controller.abort(), 4500);
  try {
    const r = await fetch("/api/reachable", {
      method: "HEAD",
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      signal: controller.signal,
    });
    if (r.status !== 204 || r.headers.get("X-LifeLog-Ready") !== "1")
      throw Error();
    if (location.pathname === "/offline.html") location.replace("/");
    else location.reload();
  } catch {
    running = false;
    retry.disabled = false;
    line.textContent = "Still offline. Check your connection and try again.";
    message = setTimeout(() => (line.textContent = ""), 2500);
    if (pending) {
      pending = false;
      timer = setTimeout(check, 200);
    } else schedule();
  } finally {
    clearTimeout(deadline);
  }
}
function resume() {
  attempts = 0;
  void check();
}
retry.addEventListener("click", resume);
window.addEventListener("online", resume);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") resume();
});
window.addEventListener("pageshow", (e) => {
  if (e.persisted) {
    running = false;
    resume();
  }
});
schedule();
