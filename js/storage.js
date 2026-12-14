// Everything is stored on the device (localStorage). No accounts, no server.
// Keys use the "vc." prefix so this game never collides with other games on the same site.
const get = (k, d) => { try { const v = localStorage.getItem('vc.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const set = (k, v) => { try { localStorage.setItem('vc.' + k, JSON.stringify(v)); } catch (e) {} };
export const store = {
  nick: () => get('nick', ''), setNick: (n) => set('nick', String(n || '').slice(0, 20)),
  hero: () => get('hero', 'valka'), setHero: (id) => set('hero', String(id || '').slice(0, 20)),
  mine: () => get('mine', []), setMine: (a) => set('mine', a),
  stats: () => get('stats', {}), setStats: (s) => set('stats', s),
  onboarded: () => get('onb', false), setOnboarded: () => set('onb', true),
  sparks() {
    const day = new Date().toDateString(); let s = get('sparks', null);
    if (!s || s.day !== day) { s = { day, n: Math.max(s ? s.n : 0, 10) }; set('sparks', s); }
    return s.n;
  },
  addSparks(d) { const n = Math.max(0, this.sparks() + d); set('sparks', { day: new Date().toDateString(), n }); return n; },
  rounds: () => get('rounds', 0), bumpRounds() { const n = get('rounds', 0) + 1; set('rounds', n); return n; }
};
