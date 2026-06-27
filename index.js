const https = require("https");

// ============================================================
//  CONFIGURACIÓN — edita solo esto
// ============================================================
const API_TOKEN = process.env.EXAROTON_TOKEN || "TU_TOKEN_AQUI";
const START_HOUR = 13; // 1 PM (hora local del sistema)
const STOP_HOUR  = 0;  // 12 AM (medianoche)
// ============================================================

function apiRequest(path) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: "api.exaroton.com",
      path: `/v1${path}`,
      method: "GET",
      headers: {
        Authorization: `Bearer ${API_TOKEN}`,
        "Content-Type": "application/json",
      },
    };
    const req = https.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => resolve(JSON.parse(data)));
    });
    req.on("error", reject);
    req.end();
  });
}

async function getServerId() {
  const res = await apiRequest("/servers/");
  if (!res.success || !res.data.length) {
    throw new Error("No se encontraron servidores.");
  }
  const server = res.data[0];
  console.log(`[INFO] Servidor encontrado: ${server.name} (${server.address}) — ID: ${server.id}`);
  return server.id;
}

async function getStatus(serverId) {
  const res = await apiRequest(`/servers/${serverId}/`);
  return res.data.status;
  // 0=OFFLINE, 1=ONLINE, 2=STARTING, 3=STOPPING
}

async function startServer(serverId) {
  const status = await getStatus(serverId);
  if (status === 1 || status === 2) {
    console.log(`[${timestamp()}] Servidor ya está encendido/iniciando, nada que hacer.`);
    return;
  }
  const res = await apiRequest(`/servers/${serverId}/start/`);
  if (res.success) {
    console.log(`[${timestamp()}] ✅ Servidor ENCENDIDO correctamente.`);
  } else {
    console.error(`[${timestamp()}] ❌ Error al encender: ${res.error}`);
  }
}

async function stopServer(serverId) {
  const status = await getStatus(serverId);
  if (status === 0 || status === 3) {
    console.log(`[${timestamp()}] Servidor ya está apagado/apagándose, nada que hacer.`);
    return;
  }
  const res = await apiRequest(`/servers/${serverId}/stop/`);
  if (res.success) {
    console.log(`[${timestamp()}] ✅ Servidor APAGADO correctamente.`);
  } else {
    console.error(`[${timestamp()}] ❌ Error al apagar: ${res.error}`);
  }
}

function timestamp() {
  return new Date().toLocaleTimeString("es-CO", { hour12: false });
}

async function main() {
  console.log("=== Exaroton Scheduler — HaxCOLand ===");
  console.log(`Horario: Enciende a las ${START_HOUR}:00 | Apaga a las ${STOP_HOUR}:00`);

  const serverId = await getServerId();
  let lastAction = null;

  setInterval(async () => {
    const now = new Date();
    const hour = now.getHours();
    const minute = now.getMinutes();

    // Solo actuar en punto (minuto 0)
    if (minute !== 0) return;

    if (hour === START_HOUR && lastAction !== "start") {
      console.log(`[${timestamp()}] 🟢 Es hora de ENCENDER el servidor...`);
      await startServer(serverId);
      lastAction = "start";
    } else if (hour === STOP_HOUR && lastAction !== "stop") {
      console.log(`[${timestamp()}] 🔴 Es hora de APAGAR el servidor...`);
      await stopServer(serverId);
      lastAction = "stop";
    }
  }, 60 * 1000); // Revisar cada minuto

  console.log("[INFO] Scheduler corriendo... (Ctrl+C para detener)");
}

main().catch(console.error);
