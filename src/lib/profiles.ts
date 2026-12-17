// Perfiles de progcomp.joliva.cl, para enlazar a quienes aparecen en las experiencias.
//
// Se cargan al compilar desde GET {API}/api/users/rankings, que trae a todos los usuarios con su
// nickname y nombre completo. A cada integrante se le busca el perfil primero por nombre completo
// ("Vicente Villarroel (vivivi)" -> vi) y, si no calza, por su handle, sin importar mayúsculas
// ("m1tu" -> M1tu). Quien no tenga perfil aparece sin enlace.
//
// Si la API falla, la compilación se detiene, igual que con los equipos.
import type { Member } from './content';
import { API_URL } from './teams';

const PROFILE_URL = 'https://progcomp.joliva.cl/profile/';

interface ApiUser { nickname: string; fullName: string }

// "Martín Ruiz-Tagle" -> "martin ruiz-tagle"
const normalize = (text: string) =>
  text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

let users: Promise<ApiUser[]> | undefined;

async function fetchUsers(): Promise<ApiUser[]> {
  const url = `${API_URL}/api/users/rankings`;
  let lastError: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as ApiUser[];
    } catch (err) {
      lastError = err;
    }
  }
  throw new Error(`No se pudieron cargar los perfiles desde ${url}: ${lastError}`);
}

/** Devuelve una función que da la dirección del perfil de un integrante, o null si no tiene. */
export async function loadProfiles(): Promise<(m: Member) => string | null> {
  const list = await (users ??= fetchUsers());
  const byNick = new Map(list.map((u) => [u.nickname.toLowerCase(), u.nickname]));
  const byName = new Map<string, string | null>();
  for (const u of list) {
    const key = normalize(u.fullName);
    // Dos usuarios con el mismo nombre: no se adivina cuál es.
    byName.set(key, byName.has(key) ? null : u.nickname);
  }
  return (m) => {
    const nick = byName.get(normalize(m.name)) || (m.handle && byNick.get(m.handle.toLowerCase()));
    return nick ? PROFILE_URL + encodeURIComponent(nick) : null;
  };
}
