import { randomUUID } from 'node:crypto';

const channelId = /^CH-[1-9]\d{0,3}$/;
const positive = n => Number.isSafeInteger(n) && n > 0;
const validSlot = n => Number.isInteger(n) && n >= 1 && n <= 3;
const validAccount = s => typeof s === 'string' && s.length > 0 && s.length <= 512 && s.trim() === s;
const clone = binding => binding ? { ...binding } : null;
const fail = reason => ({ ok: false, reason });
const defaultChannels = Array.from({length: 5}, (_, i) => ({ id: 'CH-' + (i + 1), enabled: i < 3 }));

export function createChannelRegistry({
  capacity, channels = defaultChannels, reservationMs = 30_000, activeMs = 90_000, now = Date.now,
} = {}) {
  if (!positive(reservationMs) || !positive(activeMs) || typeof now !== 'function') throw new TypeError('Invalid lease clock or lifespan');
  if (!Array.isArray(channels) || channels.length === 0) throw new TypeError('Missing channel catalog');
  const catalog = new Map(), bindings = new Map(), expired = [];
  let guarding = false;
  let previousTime = -Infinity;
  for (const spec of channels) {
    const { id, enabled, maintenance = false, capacity: limit = typeof capacity === 'number' ? capacity : capacity && Object.hasOwn(capacity, spec?.id) ? capacity[spec.id] : undefined } = spec ?? {};
    if (typeof id !== 'string' || !channelId.test(id) || catalog.has(id) || typeof enabled !== 'boolean' || typeof maintenance !== 'boolean' || !positive(limit)) throw new TypeError('Invalid channel configuration: ' + id);
    catalog.set(id, { id, enabled, maintenance, capacity: limit, online: 0, reserved: 0, draining: false });
  }
  function time() {
    const t = now();
    if (!Number.isSafeInteger(t) || t < 0 || !Number.isSafeInteger(t + Math.max(activeMs, reservationMs))) throw new TypeError('Invalid lease clock sample');
    previousTime = Math.max(t, previousTime);
    return previousTime;
  }
  function unlink(binding) {
    const entry = catalog.get(binding.channel);
    entry[binding.active ? 'online' : 'reserved']--;
    bindings.delete(binding.accountKey);
  }
  function current(accountKey, t) {
    const binding = bindings.get(accountKey);
    if (!binding || t < binding.expiresAt) return binding;
    if (!guarding) {
      expired.push(clone(binding));
      unlink(binding);
    }
    return undefined;
  }
  const matches = (binding, slot, token) => binding && validSlot(slot) && typeof token === 'string' && token === binding.token && slot === binding.slot;
  function verify(accountKey, slot, token, t) {
    const b = validAccount(accountKey) ? current(accountKey, t) : undefined;
    return matches(b, slot, token) ? b : null;
  }
  function sweep(t) {
    for (const key of bindings.keys()) current(key, t);
  }
  function select(accountKey, slot, id, options = {}) {
    if (guarding) return fail('busy');
    if (!validAccount(accountKey) || !validSlot(slot) || typeof id !== 'string' || !options || typeof options !== 'object') return fail('invalidRequest');
    const { expectedToken, beforeSwitch } = options;
    const t = time();
    sweep(t);
    const old = bindings.get(accountKey);
    if (old && expectedToken == null) return fail('alreadyBound');
    if ((!old && expectedToken != null) || (old && expectedToken !== old.token)) return fail('staleBinding');
    const destination = catalog.get(id);
    if (!destination) return fail('unknownChannel');
    if (old?.channel === id && old.slot === slot) return { ok: true, binding: clone(old) };
    if (!destination.enabled) return fail('disabled');
    if (destination.maintenance) return fail('maintenance');
    if (old?.channel !== id && destination.reserved + destination.online >= destination.capacity) return fail('full');
    if (old) {
      if (typeof beforeSwitch !== 'function') return fail('switchBlocked');
      guarding = true;
      try {
        const permitted = beforeSwitch(clone(old), { channel: id, slot });
        if (permitted !== true) {
          if (permitted instanceof Promise) permitted.catch(() => {});
          return fail('switchBlocked');
        }
      } catch {
        return fail('switchBlocked');
      } finally {
        guarding = false;
      }
    }
    const binding = { accountKey, slot, channel: id, token: randomUUID(), active: false, expiresAt: t + reservationMs };
    if (old) unlink(old);
    bindings.set(accountKey, binding);
    destination.reserved++;
    return { ok: true, binding: clone(binding) };
  }
  function validate(accountKey, slot, token) {
    return clone(verify(accountKey, slot, token, time()));
  }
  function touch(accountKey, slot, token) {
    if (guarding) return null;
    const t = time();
    const b = verify(accountKey, slot, token, t);
    if (!b) return null;
    if (!b.active) {
      const entry = catalog.get(b.channel);
      entry.reserved--;
      entry.online++;
      b.active = true;
    }
    b.expiresAt = t + activeMs;
    return clone(b);
  }
  function leave(accountKey, slot, token) {
    if (guarding) return false;
    const b = verify(accountKey, slot, token, time());
    if (!b) return false;
    unlink(b);
    return true;
  }
  function lookup(accountKey) {
    return validAccount(accountKey) ? clone(current(accountKey, time())) : null;
  }
  function status() {
    sweep(time());
    let online = 0;
    const list = [...catalog.values()].map(entry => {
      online += entry.online;
      const occupancy = entry.online + entry.reserved;
      const percent = Math.floor(100 * entry.online / entry.capacity);
      const full = occupancy >= entry.capacity;
      return { ...entry, occupancy, full, percent, status: !entry.enabled ? 'disabled' : entry.maintenance ? 'maintenance' : full ? 'full' : percent >= 80 ? 'high' : percent >= 50 ? 'medium' : 'free' };
    });
    return { online, channels: list };
  }
  function tick() {
    if (guarding) return [];
    sweep(time());
    return expired.splice(0, expired.length);
  }
  function setChannel(id, changes) {
    if (guarding) return fail('busy');
    if (typeof id !== 'string' || !changes || typeof changes !== 'object' || Array.isArray(changes)) return fail('invalidRequest');
    const entry = catalog.get(id);
    if (!entry) return fail('unknownChannel');
    const { enabled = entry.enabled, maintenance = entry.maintenance, capacity = entry.capacity } = changes;
    if (typeof enabled !== 'boolean' || typeof maintenance !== 'boolean' || !positive(capacity)) return fail('invalidRequest');
    sweep(time());
    const occupancy = entry.reserved + entry.online;
    if (entry.draining) return fail('draining');
    if (occupancy && (!enabled || maintenance || capacity < occupancy)) return fail('occupied');
    Object.assign(entry, { enabled, maintenance, capacity });
    return { ok: true };
  }
  // Keep the worker alive until the owning coordinator verifies that old
  // accepted operations have all reached their durable completion boundary.
  function beginDrain(id) {
    if (guarding) return fail('busy');
    const entry = catalog.get(id);
    if (!entry || !entry.enabled) return fail('disabled');
    entry.draining = true;
    entry.maintenance = true;
    return { ok: true };
  }
  function finishDrain(id, hasPendingWrites) {
    if (guarding) return fail('busy');
    const entry = catalog.get(id);
    if (!entry?.draining || typeof hasPendingWrites !== 'function') return fail('invalidRequest');
    sweep(time());
    if (entry.reserved + entry.online > 0) return fail('occupied');
    guarding = true;
    try {
      if (hasPendingWrites(id) !== false) return fail('busy');
      Object.assign(entry, { enabled:false, maintenance:false, draining:false });
      return { ok:true };
    } finally { guarding = false; }
  }
  return Object.freeze({ select, validate, touch, leave, lookup, status, tick, setChannel, beginDrain, finishDrain });
}
