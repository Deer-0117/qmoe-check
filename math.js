/* Pure, offline decoder for the QMoE report. A shared fragment is readable by
   its recipients. The checksum detects transcription errors, not authorship. */
(function (root) {
  "use strict";
  const schema = {
    co: "seed n singleQ moeQ singleC moeC fix harm unchanged certified expectedtrials saved allocated",
    wt: "seed seq base oldpairfree fixedratio anypairfree onechange firstrescue firstfailure gridfree basepos fullpos higher weightonly paironly bothneeded neither",
    gr: "seed bestpct train orig constant corrected broken nonreverse100 free100 q2 q4 q8 q16 q32 q64 q128 q256",
    temp: "seed t1 t0.5 t2 t0.25 t4 tequal best dev0 devbest gain harm devequal",
    dyck: "seed nseq ntok first_tok top2_tok first_seq top2_seq rescue harm oracle start_err expected_eos_err first_repair one_repair_gain all_repair_gain uniform_oracle uniform_train_choice uniform_orig_pair",
    classic: "task n seed singleC equalC moeC singleQ moeQ",
    projection: "seed bases ideal_pair ideal_seq sample_pair sample_seq adjusted_pair adjusted_seq"
  };
  const scales = {
    expectedtrials: 1e5, saved: 1e5, allocated: 1e5, best: 1e2,
    sample_pair: 1e4, sample_seq: 1e4, adjusted_pair: 1e4, adjusted_seq: 1e4
  };
  const tasks = ["Dyck", "SCAN", "PCFG"];
  function requireValid(ok) {
    if (!ok) throw new Error("数据片段缺失、版本错误或内容不一致，请检查报告中的完整链接。");
  }
  function check(rows, keys, limit) {
    requireValid(keys.split(" ").every(k => Number.isFinite(rows[k]) && rows[k] <= limit));
  }
  function verify(data) {
    const count = data.dyck.length;
    for (const key of ["co", "wt", "gr", "temp"]) requireValid(data[key].length === count);
    const seen = new Map();
    data.dyck.forEach((d,i) => {
      const c = data.co[i], w = data.wt[i], g = data.gr[i], t = data.temp[i];
      const n = d.nseq;
      requireValid(n > 0 && d.ntok >= n && !seen.has(d.seed));
      seen.set(d.seed, d);
      requireValid([c,w,g,t].every(r => r.seed === d.seed));
      requireValid(w.seq === n && c.n > 0 && c.expectedtrials > 0);
      check(c, "singleQ moeQ singleC moeC fix harm", c.n);
      requireValid(c.moeQ === c.singleQ + c.fix - c.harm && c.fix + c.harm <= c.n);
      requireValid(c.certified <= c.unchanged && c.unchanged <= d.ntok);
      check(c, "allocated saved", c.expectedtrials);
      check(d, "first_tok top2_tok", d.ntok);
      check(d, "first_seq top2_seq rescue harm oracle start_err expected_eos_err first_repair one_repair_gain all_repair_gain uniform_oracle uniform_train_choice uniform_orig_pair", n);
      requireValid(d.first_seq+d.rescue-d.harm === d.top2_seq);
      requireValid(d.first_repair <= n - d.top2_seq && d.one_repair_gain <= d.first_repair);
      requireValid(d.top2_seq + d.all_repair_gain === d.oracle);
      requireValid(w.base === d.top2_seq && w.fixedratio === d.oracle && w.basepos === d.top2_tok);
      requireValid(w.firstfailure === n - w.base && w.firstrescue <= w.firstfailure);
      requireValid(w.base + w.higher + w.weightonly === w.oldpairfree);
      requireValid(w.base + w.higher + w.paironly === w.fixedratio);
      requireValid(w.oldpairfree + w.paironly + w.bothneeded === w.anypairfree);
      requireValid(w.anypairfree + w.neither === n && w.onechange <= w.firstrescue);
      requireValid(w.gridfree <= w.anypairfree && w.fullpos >= w.basepos && w.fullpos <= d.ntok);
      requireValid(g.orig === w.base && g.orig+g.corrected-g.broken === g.constant);
      requireValid(g.constant <= g.free100 && g.nonreverse100 <= g.free100 && g.free100 <= w.oldpairfree);
      requireValid(g.bestpct > 0 && g.bestpct < 100 && g.q2 === d.uniform_oracle);
      let last = 0;
      for (const k of "q2 q4 q8 q16 q32 q64 q128 q256".split(" ")) {
        requireValid(g[k] >= last && g[k] <= w.anypairfree);
        last = g[k];
      }
      requireValid(t.dev0 === w.base && t.devbest === t.dev0+t.gain-t.harm);
      requireValid(t.devequal === d.uniform_orig_pair && t.devbest <= n);
    });
    const crosses = new Set();
    for (const c of data.classic) {
      const key = c.task + "/" + c.seed;
      requireValid(c.n > 0 && !crosses.has(key));
      crosses.add(key);
      check(c, "singleC equalC moeC singleQ moeQ", c.n);
    }
    const projected = new Set();
    for (const p of data.projection) {
      const d = seen.get(p.seed), key = p.seed + "/" + p.bases;
      requireValid(d && p.bases > 0 && !projected.has(key));
      projected.add(key);
      check(p, "ideal_pair sample_pair adjusted_pair", d.ntok);
      check(p, "ideal_seq sample_seq adjusted_seq", d.nseq);
    }
  }
  function decode(hash) {
    if (hash == null || hash === "" || hash === "#") return null;
    requireValid(typeof hash === "string" && hash.length <= 8192 && /^#v1\.[A-Za-z0-9_-]+$/.test(hash));
    const part = hash.slice(4).replace(/-/g, "+").replace(/_/g, "/");
    requireValid(part.length % 4 !== 1);
    const raw = atob(part);
    requireValid(raw.length > 4 && btoa(raw).replace(/=+$/, "") === part);
    const stop = raw.length - 4;
    let a = 1, b = 0;
    for (let i = 0; i < stop; i++) {
      a = (a + raw.charCodeAt(i)) % 65521;
      b = (b + a) % 65521;
    }
    let checkValue = 0;
    for (let i = stop; i < raw.length; i++) checkValue = checkValue * 256 + raw.charCodeAt(i);
    requireValid(checkValue === b * 65536 + a);
    let at = 0;
    function read() {
      let value = 0;
      for (let scale = 1; scale <= 0x10000000; scale *= 128) {
        requireValid(at < stop);
        const byte = raw.charCodeAt(at++);
        value += (byte & 127) * scale;
        if (byte < 128) {
          requireValid(value <= 0xffffffff && (scale === 1 || byte !== 0));
          return value;
        }
      }
      requireValid(false);
    }
    const data = {};
    for (const [name, fields] of Object.entries(schema)) {
      const keys = fields.split(" ");
      const count = read();
      requireValid(count > 0 && count <= 256 && count * keys.length <= stop - at);
      data[name] = Array.from({length: count}, () => {
        const row = {};
        for (const key of keys) {
          const v = read();
          if (key === "task") requireValid(v < tasks.length);
          row[key] = key === "task" ? tasks[v] : v / (scales[key] || 1);
        }
        return row;
      });
    }
    requireValid(at === stop);
    verify(data);
    return data;
  }
  function sum(rows, key) {
    return rows.reduce((n,r) => {
      if (!Number.isFinite(r[key])) throw new TypeError("该列不是有限数值");
      return n + r[key];
    }, 0);
  }
  function mean(rows, key) {
    return rows.length ? sum(rows,key) / rows.length : null;
  }
  function sd(rows, key) {
    if (rows.length < 2) return null;
    const m = mean(rows,key);
    return Math.sqrt(rows.reduce((n,r) => n + (r[key]-m)**2,0) / (rows.length-1));
  }
  root.QM = Object.freeze({decode,sum,mean,sd});
})(typeof window !== "undefined" ? window : globalThis);
